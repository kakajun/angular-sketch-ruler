import { Component, HostListener, computed, inject, signal, viewChild } from '@angular/core'
import {
  SketchRuleComponent,
  fitRect,
  type LineType,
  type PaletteType,
  type ShadowType,
  type ZoomChangeDetail
} from 'angular-sketch-ruler'
import { ThemeService } from '../app/theme.service'

interface MoveTarget {
  id: string
  className: string
  left: number
  top: number
  background: string
  width: number
  height: number
  zIndex: number
}

const WIDTH = 1470
const HEIGHT = 800
const CANVAS_WIDTH = 1242
const CANVAS_HEIGHT = 1660
const PADDING_RATIO = 0.2
const initialFit = fitRect(
  { x: 0, y: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT },
  { x: 0, y: 0, width: WIDTH, height: HEIGHT },
  'contain',
  PADDING_RATIO
)

@Component({
  selector: 'demo-moveble',
  standalone: true,
  imports: [SketchRuleComponent],
  template: `
    <div class="demo">
      <div class="top font16">
        <div class="mr10">鼠标中键移动画布</div>
        <div class="scale mr10">缩放比:{{ cpuScale() }}</div>
      </div>

      <div
        class="wrapper"
        [class.whitewrapper]="!theme.isDark()"
        [class.blackwrapper]="theme.isDark()"
        [style.width.px]="width"
        [style.height.px]="height"
      >
        <sketch-rule
          #ruler
          [scale]="scale()"
          [lockLine]="false"
          [selfHandle]="true"
          [thick]="thick"
          [width]="width"
          [height]="height"
          [canvasWidth]="canvasWidth"
          [canvasHeight]="canvasHeight"
          [showRuler]="true"
          [palette]="palette()"
          [shadow]="shadow()"
          [isShowReferLine]="true"
          [lines]="lines()"
          (cornerClick)="onCornerClick($event)"
          (linesChange)="lines.set($event)"
          (zoomChange)="onZoomChange($event)"
        >
          <div
            class="moveble-container"
            [style.width.px]="canvasWidth"
            [style.height.px]="canvasHeight"
          >
            <div class="container">
              @for (item of targets(); track item.id) {
                <div
                  [class]="
                    'moveble-target ' +
                    item.className +
                    (selectedId() === item.id ? ' selected' : '')
                  "
                  [attr.data-id]="item.id"
                  [attr.data-left]="item.left"
                  [attr.data-top]="item.top"
                  [id]="item.id"
                  [style]="targetStyle(item)"
                  (mousedown)="onTargetMouseDown($event, item)"
                >
                  {{ item.className }}
                </div>
              }
            </div>
          </div>
          <div slot="toolbar" class="btns">
            <button type="button" (click)="$event.stopPropagation(); reset()">还原</button>
            <button type="button" (click)="$event.stopPropagation(); zoomIn()">放大</button>
            <button type="button" (click)="$event.stopPropagation(); zoomOut()">缩小</button>
          </div>
        </sketch-rule>
      </div>
    </div>
  `,
  styleUrl: './moveble.component.css'
})
export class MovebleComponent {
  readonly theme = inject(ThemeService)

  readonly thick = 20
  readonly width = WIDTH
  readonly height = HEIGHT
  readonly canvasWidth = CANVAS_WIDTH
  readonly canvasHeight = CANVAS_HEIGHT

  readonly scale = signal(initialFit.scale)
  readonly lines = signal<LineType>({ h: [0, 250], v: [0, 500] })
  readonly shadow = signal<ShadowType>({ x: 0, y: 0, width: 0, height: 0 })
  readonly selectedId = signal<string | null>(null)

  readonly targets = signal<MoveTarget[]>([
    {
      id: 'target0',
      className: 'element0',
      left: 200,
      top: 150,
      background: '#ee8',
      width: 600,
      height: 600,
      zIndex: 1
    },
    {
      id: 'target1',
      className: 'element1',
      left: 600,
      top: 150,
      background: 'rgb(52, 55, 221)',
      width: 400,
      height: 300,
      zIndex: 1
    },
    {
      id: 'target2',
      className: 'element2',
      left: 100,
      top: 600,
      background: 'rgb(212, 67, 152)',
      width: 400,
      height: 400,
      zIndex: 1
    }
  ])

  readonly palette = computed<PaletteType>(() =>
    this.theme.isDark()
      ? {
          bgColor: 'transparent',
          hoverBg: '#fff',
          hoverColor: '#000',
          tickColor: '#BABBBC',
          labelColor: '#DEDEDE',
          shadowColor: '#525252',
          guideLineColor: '#51d6a9',
          borderColor: '#B5B5B5'
        }
      : {
          bgColor: 'transparent',
          guideLineColor: '#51d6a9'
        }
  )

  readonly cpuScale = computed(() => this.scale().toFixed(2))

  private readonly ruler = viewChild<SketchRuleComponent>('ruler')
  private dragState: {
    id: string
    startClientX: number
    startClientY: number
    startLeft: number
    startTop: number
  } | null = null
  private dragSnapshot: MoveTarget[] = []

  targetStyle(item: MoveTarget): Record<string, string | number> {
    return {
      left: `${item.left}px`,
      top: `${item.top}px`,
      lineHeight: `${item.height}px`,
      width: `${item.width}px`,
      height: `${item.height}px`,
      zIndex: item.zIndex,
      transform: 'rotate(0deg)',
      background: item.background
    }
  }

  onTargetMouseDown(event: MouseEvent, item: MoveTarget): void {
    if (event.button !== 0) return
    event.preventDefault()
    this.targets.update((list) => list.map((o) => ({ ...o, zIndex: o.id === item.id ? 2 : 1 })))
    this.selectedId.set(item.id)
    this.dragSnapshot = this.targets().map((o) => ({ ...o }))
    this.dragState = {
      id: item.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startLeft: item.left,
      startTop: item.top
    }
  }

  @HostListener('document:mousemove', ['$event'])
  onDocumentMouseMove(event: MouseEvent): void {
    const drag = this.dragState
    if (!drag) return
    const original = this.dragSnapshot.find((o) => o.id === drag.id)
    if (!original) return

    const scale = this.scale() || 1
    const newLeft = drag.startLeft + (event.clientX - drag.startClientX) / scale
    const newTop = drag.startTop + (event.clientY - drag.startClientY) / scale

    this.targets.update((list) =>
      list.map((o) => (o.id === drag.id ? { ...o, left: newLeft, top: newTop } : o))
    )
    this.shadow.set({ x: newLeft, y: newTop, width: original.width, height: original.height })
    this.logSnaps()
  }

  @HostListener('document:mouseup')
  onDocumentMouseUp(): void {
    this.dragState = null
  }

  private logSnaps(): void {
    const list = this.targets()
    console.log('snapsObj', {
      h: list.map((item) => item.top),
      v: list.map((item) => item.left)
    })
  }

  onZoomChange(detail: ZoomChangeDetail): void {
    this.scale.set(detail.scale)
  }

  onCornerClick(show: boolean): void {
    console.log('handleCornerClick', show)
  }

  reset(): void {
    this.ruler()?.reset()
  }

  zoomIn(): void {
    void this.ruler()?.zoomIn()
  }

  zoomOut(): void {
    void this.ruler()?.zoomOut()
  }
}
