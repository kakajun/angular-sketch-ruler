import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal
} from '@angular/core'
import type { GuideLine } from '@sketch-ruler/core'
import type { FinalPaletteType, LineUpdateEvent } from '../../types'
import { axisLineStyle, isDeletePosition, snapToTick } from '../../utils'

@Component({
  selector: 'sr-ruler-line',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="line" [style]="style()" (mousedown)="handleMouseDown($event)">
      @if (!line().locked) {
        <span class="line-label" [style.color]="palette().hoverColor">{{ labelText() }}</span>
      }
    </div>
  `
})
export class RulerLineComponent {
  readonly line = input.required<GuideLine>()
  readonly scale = input.required<number>()
  readonly offset = input.required<number>()
  readonly palette = input.required<FinalPaletteType>()
  readonly vertical = input.required<boolean>()
  readonly canvasWidth = input(1000)
  readonly canvasHeight = input(1000)
  readonly width = input(0)
  readonly height = input(0)
  readonly thick = input(16)
  readonly lockLine = input(false)
  readonly deleteLabel = input('放开删除')
  readonly isInScale = input(false)

  readonly update = output<LineUpdateEvent>()
  readonly delete = output<string>()

  private readonly draggingPos = signal<number | null>(null)
  private dragAbort: AbortController | null = null
  private readonly destroyRef = inject(DestroyRef)

  constructor() {
    this.destroyRef.onDestroy(() => this.endDrag())
  }

  private readonly pos = computed(() => this.line().position * this.scale() + this.offset())

  readonly style = computed(() => {
    const locked = this.line().locked || this.lockLine()
    const vertical = this.vertical()
    const cursor = locked ? 'default' : vertical ? 'ew-resize' : 'ns-resize'
    const pointerEvents: 'auto' | 'none' = locked || this.isInScale() ? 'none' : 'auto'
    const border = `1px ${this.palette().guideLineStyle ?? 'dashed'} ${this.palette().guideLineColor}`
    return axisLineStyle(
      this.pos(),
      vertical,
      vertical ? `${this.height()}px` : `${this.width()}px`,
      border,
      { cursor, pointerEvents }
    )
  })

  readonly labelText = computed(() => {
    const dragging = this.draggingPos()
    if (dragging !== null) {
      const limit = this.vertical() ? this.canvasWidth() : this.canvasHeight()
      if (isDeletePosition(dragging, this.scale(), this.offset(), limit, this.thick())) {
        return this.deleteLabel()
      }
    }
    return String(Math.round(this.line().position))
  })

  private endDrag(): void {
    this.dragAbort?.abort()
    this.dragAbort = null
  }

  handleMouseDown(e: MouseEvent): void {
    const line = this.line()
    if (line.locked || this.lockLine()) return
    e.preventDefault()
    e.stopPropagation()
    this.draggingPos.set(line.position)

    const vertical = this.vertical()
    const scale = this.scale()
    const offset = this.offset()
    const limit = vertical ? this.canvasWidth() : this.canvasHeight()
    const thick = this.thick()
    const startMouse = vertical ? e.clientX : e.clientY
    const startPos = line.position
    let shouldDelete = false

    this.endDrag()
    const abort = new AbortController()
    this.dragAbort = abort

    const onMove = (moveEvent: MouseEvent): void => {
      const currentMouse = vertical ? moveEvent.clientX : moveEvent.clientY
      const newPos = snapToTick(startPos + (currentMouse - startMouse) / scale, scale)

      this.draggingPos.set(newPos)

      // 越界或拖回标尺区域时，等鼠标放开时再删除；位置始终更新，让线可以跟随鼠标移出画布
      shouldDelete = isDeletePosition(newPos, scale, offset, limit, thick)

      this.update.emit({ id: line.id, position: Math.round(newPos) })
    }

    const onUp = (): void => {
      if (shouldDelete) {
        this.delete.emit(line.id)
      }
      this.endDrag()
      this.draggingPos.set(null)
    }

    document.addEventListener('mousemove', onMove, { signal: abort.signal })
    document.addEventListener('mouseup', onUp, { signal: abort.signal })
  }
}
