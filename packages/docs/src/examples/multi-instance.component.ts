import { Component, DestroyRef, computed, inject, signal } from '@angular/core'
import {
  SketchRuleComponent,
  fitRect,
  type LineType,
  type PaletteType,
  type StyleMap,
  type ZoomChangeDetail
} from 'angular-sketch-ruler'
import {
  BUILTIN_TEMPLATES,
  CanvasManager,
  exportLines,
  importLines,
  type CanvasState
} from '@sketch-ruler/core'

@Component({
  selector: 'demo-multi-instance',
  standalone: true,
  imports: [SketchRuleComponent],
  template: `
    <div class="demo">
      <div class="top font16">
        <div class="mr10">
          多画布管理器演示：通过 CanvasManager 管理多个画布，各自独立保存缩放、偏移与参考线
        </div>
      </div>

      <div class="main-layout">
        <div class="sidebar">
          <div class="sidebar-header">
            <span class="sidebar-title">画布列表</span>
            <select class="template-select" (change)="onTemplateSelect($event)">
              <option value="">+ 添加画布</option>
              @for (name of templateNames; track name) {
                <option [value]="name">{{ templates[name].name || name }}</option>
              }
            </select>
          </div>

          <div class="canvas-list">
            @for (canvas of canvases(); track canvas.id) {
              <div
                class="canvas-card"
                [class.active]="canvas.id === activeId()"
                (click)="switchCanvas(canvas.id)"
              >
                <div class="canvas-preview" [style]="previewStyle(canvas)">
                  <span class="canvas-label">{{ canvas.name }}</span>
                </div>
                <div class="canvas-info">
                  <span class="canvas-size">{{ canvas.width }} × {{ canvas.height }}</span>
                  <span class="canvas-scale">{{ (canvas.scale * 100).toFixed(0) }}%</span>
                </div>
                @if (canvases().length > 1) {
                  <button
                    class="canvas-delete"
                    type="button"
                    (click)="$event.stopPropagation(); removeCanvas(canvas.id)"
                  >
                    ×
                  </button>
                }
              </div>
            }
          </div>
        </div>

        <div class="editor-area">
          <div class="editor-header">
            <span class="editor-title">{{ activeCanvas()?.name || '未选择' }}</span>
            <span class="editor-meta">
              {{ activeCanvas()?.width }} × {{ activeCanvas()?.height }} | 参考线:
              {{ activeLines().h.length }}h / {{ activeLines().v.length }}v
            </span>
          </div>

          <div
            class="wrapper whitewrapper"
            [style.width.px]="rectWidth"
            [style.height.px]="rectHeight"
          >
            @for (canvas of activeView(); track canvas.id) {
              <sketch-rule
                #ruler
                [width]="rectWidth"
                [height]="rectHeight"
                [canvasWidth]="canvas.width"
                [canvasHeight]="canvas.height"
                [thick]="20"
                [lines]="activeLines()"
                [autoCenter]="true"
                [palette]="palette"
                [isShowReferLine]="true"
                (zoomChange)="onZoomChange(canvas.id, $event)"
                (linesChange)="onLinesChange(canvas.id, $event)"
              >
                <div
                  data-type="page"
                  class="canvas-content"
                  [style.width.px]="canvas.width"
                  [style.height.px]="canvas.height"
                  [style.background]="canvasBg(canvas)"
                >
                  <span class="content-label">{{ canvas.name }}</span>
                  <span class="content-size">{{ canvas.width }} × {{ canvas.height }}</span>
                </div>
                <div slot="toolbar" class="btns">
                  <button type="button" (click)="$event.stopPropagation(); ruler.reset()">
                    还原
                  </button>
                  <button type="button" (click)="$event.stopPropagation(); ruler.zoomIn()">
                    放大
                  </button>
                  <button type="button" (click)="$event.stopPropagation(); ruler.zoomOut()">
                    缩小
                  </button>
                  <button type="button" (click)="$event.stopPropagation(); ruler.zoomToPreset(1)">
                    100%
                  </button>
                </div>
              </sketch-rule>
            }
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrl: './multi-instance.component.css'
})
export class MultiInstanceComponent {
  private readonly destroyRef = inject(DestroyRef)

  readonly rectWidth = 900
  readonly rectHeight = 560
  readonly palette: PaletteType = { bgColor: 'transparent' }
  readonly templates = BUILTIN_TEMPLATES
  readonly templateNames = Object.keys(BUILTIN_TEMPLATES)

  private readonly manager = new CanvasManager([
    {
      name: 'Web 1920',
      width: 1920,
      height: 1080,
      scale: 0.4,
      offsetX: 0,
      offsetY: 0,
      lines: { h: [100, 540], v: [200, 960] }
    },
    {
      name: 'A4 纵向',
      width: 794,
      height: 1123,
      scale: 0.45,
      offsetX: 0,
      offsetY: 0,
      lines: { h: [300], v: [400] }
    },
    {
      name: 'Mobile 375',
      width: 375,
      height: 812,
      scale: 0.6,
      offsetX: 0,
      offsetY: 0,
      lines: { h: [200, 400], v: [100, 200] }
    }
  ])

  readonly canvases = signal<CanvasState[]>([])
  readonly activeId = signal('')

  readonly activeCanvas = computed(
    () => this.canvases().find((c) => c.id === this.activeId()) ?? null
  )

  readonly activeView = computed<CanvasState[]>(() => {
    const active = this.activeCanvas()
    return active ? [active] : []
  })

  readonly activeLines = computed<LineType>(() => {
    const active = this.activeCanvas()
    return active ? exportLines(active.lines) : { h: [], v: [] }
  })

  constructor() {
    const unsubscribe = this.manager.onUpdate((state) => {
      this.canvases.set(state.canvases)
      this.activeId.set(state.activeId)
    })
    const initial = this.manager.getState()
    this.canvases.set(initial.canvases)
    this.activeId.set(initial.activeId)
    this.syncFittedScale(initial.activeId)
    this.destroyRef.onDestroy(unsubscribe)
  }

  /** 组件以 autoCenter 挂载时不会触发 zoomChange，这里按适配比例同步当前画布 scale */
  private syncFittedScale(id: string): void {
    const canvas = this.manager.getState().canvases.find((c) => c.id === id)
    if (!canvas) return
    const fit = fitRect(
      { x: 0, y: 0, width: canvas.width, height: canvas.height },
      { x: 0, y: 0, width: this.rectWidth, height: this.rectHeight },
      'contain',
      0.2
    )
    this.manager.updateCanvasState(id, { scale: fit.scale })
  }

  canvasBg(canvas: CanvasState): string {
    const hue = canvas.name.charCodeAt(0) % 360
    return `linear-gradient(135deg, hsl(${hue}, 60%, 90%), hsl(${hue}, 60%, 80%))`
  }

  previewStyle(canvas: CanvasState): StyleMap {
    const ratio = canvas.width / canvas.height
    const w = ratio > 1 ? 64 : 64 / ratio
    const h = ratio > 1 ? 64 / ratio : 64
    const hue = canvas.name.charCodeAt(0) % 360
    return {
      width: `${w}px`,
      height: `${h}px`,
      background: `hsl(${hue}, 60%, 85%)`,
      margin: '0 auto 8px',
      borderRadius: '4px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }

  switchCanvas(id: string): void {
    this.manager.switchCanvas(id)
    this.syncFittedScale(id)
  }

  removeCanvas(id: string): void {
    this.manager.removeCanvas(id)
  }

  onTemplateSelect(event: Event): void {
    const select = event.target as HTMLSelectElement
    const name = select.value
    select.value = ''
    if (!name) return
    const id = this.manager.applyTemplate(name)
    if (id) {
      this.manager.switchCanvas(id)
      this.syncFittedScale(id)
    }
  }

  onZoomChange(canvasId: string, detail: ZoomChangeDetail): void {
    this.manager.updateCanvasState(canvasId, {
      scale: detail.scale
    })
  }

  onLinesChange(canvasId: string, lines: LineType): void {
    this.manager.updateCanvasLines(canvasId, importLines(lines))
  }
}
