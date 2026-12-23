import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core'
import type { GuideLine } from '@sketch-ruler/core'
import { Canvas2DRenderer } from '@sketch-ruler/canvas'
import { useRulerScale } from '../../composables/useRulerScale'
import type { FinalPaletteType, LineUpdateEvent, StyleMap } from '../../types'
import { axisLineStyle, isDeletePosition, snapToTick } from '../../utils'
import { RulerLineComponent } from '../ruler-line/ruler-line.component'

@Component({
  selector: 'sr-ruler-wrapper',
  standalone: true,
  imports: [RulerLineComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ruler-wrapper.component.html'
})
export class RulerWrapperComponent implements OnInit, OnDestroy {
  readonly vertical = input.required<boolean>()
  readonly width = input.required<number>()
  readonly height = input.required<number>()
  readonly thick = input.required<number>()
  readonly scale = input.required<number>()
  readonly offset = input.required<{ x: number; y: number }>()
  readonly lines = input.required<GuideLine[]>()
  readonly palette = input.required<FinalPaletteType>()
  readonly showReferLine = input.required<boolean>()
  readonly shadowStart = input<number | undefined>(undefined)
  readonly shadowLength = input<number | undefined>(undefined)
  readonly canvasSize = input<number | undefined>(undefined)
  readonly showMinorTicks = input<boolean | undefined>(undefined)
  readonly canvasWidth = input(1000)
  readonly canvasHeight = input(1000)
  readonly deleteLabel = input('放开删除')
  readonly lockLine = input(false)

  readonly addLine = output<Omit<GuideLine, 'id'>>()
  readonly updateLine = output<LineUpdateEvent>()
  readonly deleteLine = output<string>()

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('rulerCanvas')
  private readonly renderer = new Canvas2DRenderer()
  private readonly ratio = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  private readonly destroyRef = inject(DestroyRef)

  readonly containerClass = computed(() => (this.vertical() ? 'v-container' : 'h-container'))

  readonly rulerStyle = computed<StyleMap>(() => {
    const vertical = this.vertical()
    const locked = this.lockLine()
    const style: StyleMap = {
      width: `${this.width()}px`,
      height: `${this.height()}px`,
      cursor: locked ? 'default' : vertical ? 'ew-resize' : 'ns-resize'
    }
    style[vertical ? 'borderRight' : 'borderBottom'] = `1px solid ${this.palette().borderColor}`
    return style
  })

  // === 刻度计算 ===
  private readonly canvasOffset = computed(() =>
    this.vertical() ? this.offset().y : this.offset().x
  )
  private readonly viewportLength = computed(() => (this.vertical() ? this.height() : this.width()))
  private readonly marksResult = useRulerScale(
    this.scale,
    this.canvasOffset,
    this.viewportLength,
    this.thick,
    computed(() => this.canvasSize()),
    computed(() => this.showMinorTicks())
  )

  // === 缩放期间临时禁用参考线交互 ===
  readonly isInScale = signal(false)
  private scaleTimer: ReturnType<typeof setTimeout> | null = null
  private firstScaleEffect = true

  // === 吸附预览线 ===
  readonly isCreatingLine = signal(false)
  readonly previewScreenPos = signal(0)
  readonly previewWorldPos = signal(0)
  private dragAbort: AbortController | null = null
  private drawRafId: number | null = null
  private isDirty = false

  readonly previewStyle = computed(() => {
    const border = `1px ${this.palette().guideLineStyle ?? 'dashed'} ${this.palette().guideLineColor}`
    return axisLineStyle(this.previewScreenPos(), this.vertical(), '100%', border)
  })

  readonly previewLabel = computed(() => Math.round(this.previewWorldPos()))

  constructor() {
    this.destroyRef.onDestroy(() => this.cleanup())

    // 缩放变化后短时间内禁用参考线交互，防止滚轮事件被参考线拦截
    effect(() => {
      this.scale()
      if (this.firstScaleEffect) {
        this.firstScaleEffect = false
        return
      }
      this.isInScale.set(true)
      if (this.scaleTimer) clearTimeout(this.scaleTimer)
      this.scaleTimer = setTimeout(() => {
        this.isInScale.set(false)
        this.scaleTimer = null
      }, 150)
    })

    // 渲染调度：依赖变化时 rAF 合批重绘
    effect(() => {
      this.marksResult.marks()
      this.vertical()
      this.width()
      this.height()
      this.thick()
      this.palette()
      this.shadowStart()
      this.shadowLength()
      this.canvasSize()
      this.showMinorTicks()
      this.canvasRef()
      this.scheduleDraw()
    })
  }

  ngOnInit(): void {
    // 初始绘制由 rAF 调度，这里无需额外操作（兼容无 rAF 环境时 scheduleDraw 会同步绘制）
  }

  ngOnDestroy(): void {
    this.cleanup()
    this.renderer.destroy()
  }

  private cleanup(): void {
    if (this.drawRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.drawRafId)
    }
    this.drawRafId = null
    if (this.scaleTimer) {
      clearTimeout(this.scaleTimer)
      this.scaleTimer = null
    }
    this.endDrag()
  }

  private scheduleDraw(): void {
    this.isDirty = true
    if (this.drawRafId !== null) return
    if (typeof requestAnimationFrame !== 'function') {
      this.isDirty = false
      this.drawRuler()
      return
    }
    this.drawRafId = requestAnimationFrame(() => {
      this.drawRafId = null
      if (!this.isDirty) return
      this.isDirty = false
      this.drawRuler()
    })
  }

  private drawRuler(): void {
    const canvas = this.canvasRef()?.nativeElement
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const vertical = this.vertical()
    const width = this.width()
    const height = this.height()
    const thick = this.thick()
    const dpr = this.ratio
    const targetWidth = Math.round(width * dpr)
    const targetHeight = Math.round(height * dpr)
    // 尺寸未变时不重设 canvas.width/height，避免重分配后备存储并清空画布
    if (canvas.width !== targetWidth) canvas.width = targetWidth
    if (canvas.height !== targetHeight) canvas.height = targetHeight

    this.renderer.render(
      ctx,
      [
        {
          type: 'ruler',
          marks: this.marksResult.marks(),
          vertical,
          thick,
          width,
          height,
          ratio: dpr,
          palette: this.palette(),
          shadowStart: this.shadowStart(),
          shadowLength: this.shadowLength(),
          showShadowText: true,
          canvasSize: this.canvasSize()
        }
      ],
      { x: 0, y: 0, width, height }
    )
  }

  private endDrag(): void {
    this.dragAbort?.abort()
    this.dragAbort = null
  }

  private startDocDrag(onMove: (e: MouseEvent) => void, onUp: () => void): void {
    this.endDrag()
    const abort = new AbortController()
    this.dragAbort = abort
    document.addEventListener('mousemove', onMove, { signal: abort.signal })
    document.addEventListener('mouseup', onUp, { signal: abort.signal })
  }

  private updatePreview(e: MouseEvent): void {
    const rect = this.canvasRef()?.nativeElement.getBoundingClientRect()
    if (!rect) return
    const vertical = this.vertical()
    const scale = this.scale()
    const offsetVal = vertical ? this.offset().x : this.offset().y
    const screenPos = vertical ? e.clientX - rect.left : e.clientY - rect.top
    const worldPos = snapToTick((screenPos - offsetVal) / scale, scale)

    // 同步更新位置，供 document 事件处理器读取
    this.previewScreenPos.set(worldPos * scale + offsetVal)
    this.previewWorldPos.set(worldPos)
  }

  handlePointerDown(e: MouseEvent): void {
    if (this.lockLine()) return
    e.stopPropagation()
    this.isCreatingLine.set(true)
    this.updatePreview(e)

    const onMove = (moveEvent: MouseEvent): void => {
      this.updatePreview(moveEvent)
    }

    const onUp = (): void => {
      this.endDrag()

      const vertical = this.vertical()
      const scale = this.scale()
      const worldPos = this.previewWorldPos()
      const limit = vertical ? this.canvasWidth() : this.canvasHeight()
      const offsetVal = vertical ? this.offset().x : this.offset().y
      if (!isDeletePosition(worldPos, scale, offsetVal, limit, this.thick())) {
        this.addLine.emit({
          orientation: vertical ? 'v' : 'h',
          position: Math.round(worldPos),
          visible: true,
          locked: false
        })
      }

      this.isCreatingLine.set(false)
    }

    this.startDocDrag(onMove, onUp)
  }
}
