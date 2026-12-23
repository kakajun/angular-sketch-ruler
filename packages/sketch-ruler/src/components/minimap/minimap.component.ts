import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core'
import { MinimapEngine } from '@sketch-ruler/core'
import type { StyleMap } from '../../types'

@Component({
  selector: 'sr-minimap',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="minimap-container" [style]="containerStyle()">
      <canvas
        #minimapCanvas
        class="minimap-canvas"
        [attr.width]="width()"
        [attr.height]="height()"
        style="display: block; width: 100%; height: 100%"
        (pointerdown)="handleCanvasPointerDown($event)"
      ></canvas>
      <div
        class="minimap-viewport"
        [style]="viewportStyle()"
        (pointerdown)="handleViewportPointerDown($event)"
      ></div>
    </div>
  `
})
export class MinimapComponent implements OnInit {
  readonly contentWidth = input.required<number>()
  readonly contentHeight = input.required<number>()
  readonly viewportX = input.required<number>()
  readonly viewportY = input.required<number>()
  readonly viewportWidth = input.required<number>()
  readonly viewportHeight = input.required<number>()
  readonly scale = input.required<number>()
  readonly width = input(200)
  readonly height = input(150)
  readonly bgColor = input('#fff')

  readonly navigate = output<{ x: number; y: number }>()
  readonly dragStart = output<void>()
  readonly dragEnd = output<void>()

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('minimapCanvas')
  private readonly destroyRef = inject(DestroyRef)
  private readonly dragging = signal(false)
  private readonly dragRect = signal({ left: 0, top: 0, width: 0, height: 0 })
  private dragAbort: AbortController | null = null
  private dragEndTimer: ReturnType<typeof setTimeout> | null = null
  private drawRafId: number | null = null
  private drawDirty = false

  private readonly engine = computed(
    () =>
      new MinimapEngine({
        contentWidth: this.contentWidth(),
        contentHeight: this.contentHeight(),
        viewportX: this.viewportX(),
        viewportY: this.viewportY(),
        viewportWidth: this.viewportWidth(),
        viewportHeight: this.viewportHeight(),
        scale: this.scale(),
        width: this.width(),
        height: this.height()
      })
  )

  private readonly state = computed(() => this.engine().getState())

  readonly containerStyle = computed<StyleMap>(() => ({
    width: `${this.width()}px`,
    height: `${this.height()}px`,
    position: 'relative',
    border: '1px solid #e0e0e0',
    borderRadius: '4px',
    overflow: 'hidden',
    background: this.bgColor(),
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)'
  }))

  readonly viewportStyle = computed<StyleMap>(() => {
    const rect = this.dragging() ? this.dragRect() : this.state().viewportRect
    return {
      position: 'absolute',
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      border: '1px solid #1890ff',
      background: 'rgba(24, 144, 255, 0.15)',
      cursor: 'move',
      pointerEvents: 'auto',
      boxSizing: 'border-box',
      willChange: 'left, top, width, height'
    }
  })

  constructor() {
    this.destroyRef.onDestroy(() => this.cleanup())

    effect(() => {
      this.state()
      this.width()
      this.height()
      this.bgColor()
      this.canvasRef()
      this.scheduleDraw()
    })
  }

  ngOnInit(): void {
    // 初始绘制由 effect / rAF 调度
  }

  private cleanup(): void {
    this.endDrag()
    if (this.dragEndTimer) {
      clearTimeout(this.dragEndTimer)
      this.dragEndTimer = null
    }
    if (this.drawRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.drawRafId)
    }
    this.drawRafId = null
  }

  private scheduleDraw(): void {
    this.drawDirty = true
    if (this.drawRafId !== null) return
    if (typeof requestAnimationFrame !== 'function') {
      this.drawDirty = false
      this.drawMinimap()
      return
    }
    this.drawRafId = requestAnimationFrame(() => {
      this.drawRafId = null
      if (!this.drawDirty) return
      this.drawDirty = false
      this.drawMinimap()
    })
  }

  private drawMinimap(): void {
    const canvas = this.canvasRef()?.nativeElement
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = this.width()
    const height = this.height()
    const s = this.state().miniScale
    const cw = this.contentWidth() * s
    const ch = this.contentHeight() * s
    const ox = (width - cw) / 2
    const oy = (height - ch) / 2

    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = this.bgColor()
    ctx.fillRect(0, 0, width, height)

    ctx.strokeStyle = '#e0e0e0'
    ctx.lineWidth = 1
    ctx.strokeRect(ox, oy, cw, ch)
  }

  handleCanvasPointerDown(e: PointerEvent): void {
    // 不能平移时仍跟踪拖拽，pointerup 再判断是否为 click
    this.startDrag(e, 'canvas', this.engine().canPan())
  }

  handleViewportPointerDown(e: PointerEvent): void {
    e.stopPropagation()
    if (this.engine().canPan()) this.startDrag(e, 'viewport', true)
  }

  private endDrag(): void {
    this.dragAbort?.abort()
    this.dragAbort = null
  }

  private startDrag(e: PointerEvent, source: 'canvas' | 'viewport', canMove: boolean): void {
    const target = e.currentTarget as HTMLElement
    try {
      target.setPointerCapture?.(e.pointerId)
    } catch {
      // jsdom 等环境无活动指针，忽略
    }

    const rect = this.canvasRef()?.nativeElement.getBoundingClientRect() ?? {
      left: 0,
      top: 0
    }
    const engine = this.engine()
    const startState = engine.getState()
    const startViewportX = this.viewportX()
    const startViewportY = this.viewportY()

    let accDx = 0
    let accDy = 0
    let skipClick = false

    let pendingTargetX = startViewportX
    let pendingTargetY = startViewportY
    let emitRafId: number | null = null

    const session = engine.startDrag(
      startViewportX,
      startViewportY,
      startState.viewportRect.left,
      startState.viewportRect.top
    )

    const scheduleEmit = (): void => {
      if (typeof requestAnimationFrame !== 'function') {
        this.navigate.emit({ x: pendingTargetX, y: pendingTargetY })
        return
      }
      if (emitRafId !== null) return
      emitRafId = requestAnimationFrame(() => {
        emitRafId = null
        this.navigate.emit({ x: pendingTargetX, y: pendingTargetY })
      })
    }

    if (canMove) {
      this.dragRect.set({ ...startState.viewportRect })
      this.dragging.set(true)
      this.dragStart.emit()
    }

    const onMove = (ev: PointerEvent): void => {
      accDx += ev.movementX
      accDy += ev.movementY

      if (Math.abs(accDx) > 3 || Math.abs(accDy) > 3) {
        skipClick = true
      }

      if (canMove) {
        const result = session.move(accDx, accDy)
        this.dragRect.set(result.dragRect)
        pendingTargetX = result.targetX
        pendingTargetY = result.targetY
        scheduleEmit()
      }
    }

    const onUp = (ev: PointerEvent): void => {
      try {
        target.releasePointerCapture?.(ev.pointerId)
      } catch {
        // 忽略无效 pointerId
      }
      this.endDrag()

      if (emitRafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(emitRafId)
        emitRafId = null
      }

      if (canMove) {
        const endResult = session.end(accDx, accDy)
        this.navigate.emit({ x: endResult.x, y: endResult.y })
        if (this.dragEndTimer) clearTimeout(this.dragEndTimer)
        this.dragEndTimer = setTimeout(() => {
          this.dragging.set(false)
          this.dragEnd.emit()
          this.dragEndTimer = null
        }, 50)
      } else if (!skipClick && source === 'canvas') {
        const nav = engine.clickAt(ev.clientX, ev.clientY, rect.left, rect.top)
        this.navigate.emit(nav)
      }
    }

    this.endDrag()
    const abort = new AbortController()
    this.dragAbort = abort
    target.addEventListener('pointermove', onMove, { signal: abort.signal })
    target.addEventListener('pointerup', onUp, { signal: abort.signal })
    target.addEventListener('pointercancel', onUp, { signal: abort.signal })
  }
}
