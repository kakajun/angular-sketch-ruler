import { Component, HostListener, computed, signal, viewChild } from '@angular/core'
import {
  SketchRuleComponent,
  type LineType,
  type PaletteType,
  type ShadowType,
  type ZoomChangeDetail
} from 'angular-sketch-ruler'

@Component({
  selector: 'demo-self-handle',
  standalone: true,
  imports: [SketchRuleComponent],
  template: `
    <div class="demo">
      <div class="top font16">
        <div class="mr10">鼠标中键移动画布</div>
        <div class="scale mr10">{{ cpuScale() }}</div>
        <button type="button" class="mr10 font16" (click)="showRuler.update((v) => !v)">
          {{ (showRuler() ? '隐藏' : '显示') + '标尺' }}
        </button>
        <button type="button" class="mr10 font16" (click)="showReferLine.update((v) => !v)">
          {{ (showReferLine() ? '隐藏' : '显示') + '参考线' }}
        </button>
        <button type="button" class="mr10 font16" (click)="lockLine.update((v) => !v)">
          {{ lockLine() ? '解锁' : '锁定' }}参考线
        </button>
        <button type="button" class="mr10 font16" (click)="changeShadow()">模拟阴影切换</button>
        <button type="button" class="mr10 font16" (click)="changeTheme()">主题切换</button>
        <button type="button" class="mr10 font16" (click)="reset()">还原</button>
        <button type="button" class="mr10 font16" (click)="zoomOut()">缩小</button>
        <input
          class="mr10 font16"
          type="range"
          min="0.3"
          max="3"
          step="0.1"
          [value]="scale()"
          (input)="onScaleInput($any($event.target).value)"
        />
      </div>

      <div
        class="wrapper"
        [class.whitewrapper]="!isBlack()"
        [class.blackwrapper]="isBlack()"
        [style.width.px]="width"
        [style.height.px]="height"
        (wheel)="onWheel($event)"
      >
        <sketch-rule
          #ruler
          [thick]="20"
          [width]="width"
          [height]="height"
          [canvasWidth]="canvasWidth"
          [canvasHeight]="canvasHeight"
          [scale]="scale()"
          [palette]="palette()"
          [showRuler]="showRuler()"
          [isShowReferLine]="showReferLine()"
          [lockLine]="lockLine()"
          [lines]="lines()"
          [shadow]="shadow()"
          [selfHandle]="true"
          (scaleChange)="scale.set($event)"
          (zoomChange)="onZoomChange($event)"
          (linesChange)="lines.set($event)"
        >
          <div
            data-type="page"
            class="page-content"
            [style.width.px]="canvasWidth"
            [style.height.px]="canvasHeight"
          >
            <img class="img-style" src="assets/bg.png" alt="" />
          </div>
          <div slot="toolbar" class="btns">
            <button type="button" (click)="$event.stopPropagation(); reset()">还原</button>
            <button type="button" (click)="$event.stopPropagation(); zoomIn()">放大</button>
            <button type="button" (click)="$event.stopPropagation(); zoomOut()">缩小</button>
          </div>
        </sketch-rule>
      </div>
    </div>
  `
})
export class SelfHandleComponent {
  readonly width = 1470
  readonly height = 800
  readonly canvasWidth = 1000
  readonly canvasHeight = 500
  readonly zoomStep = 0.25

  readonly scale = signal(1)
  readonly showRuler = signal(true)
  readonly showReferLine = signal(true)
  readonly lockLine = signal(false)
  readonly isBlack = signal(false)
  readonly lines = signal<LineType>({ h: [0, 250], v: [0, 500] })
  readonly shadow = signal<ShadowType>({ x: 0, y: 0, width: 300, height: 300 })

  readonly palette = computed<PaletteType>(() =>
    this.isBlack()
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

  readonly cpuScale = computed(() => this.scale().toFixed(1))

  private readonly rulerRef = viewChild<SketchRuleComponent>('ruler')
  private isMiddleDragging = false
  private lastMouse = { x: 0, y: 0 }

  onZoomChange(detail: ZoomChangeDetail): void {
    this.scale.set(detail.scale)
  }

  onScaleInput(value: string): void {
    const val = Number(value)
    this.scale.set(val)
    this.rulerRef()?.setTransform({ scale: val })
  }

  changeTheme(): void {
    this.isBlack.update((v) => !v)
  }

  changeShadow(): void {
    this.shadow.update((shadow) => ({
      ...shadow,
      x: Math.random() * this.canvasWidth,
      y: Math.random() * this.canvasHeight
    }))
  }

  /* ========== 自定义输入事件（selfHandle=true 时需自行绑定） ========== */
  onWheel(e: WheelEvent): void {
    if (!(e.ctrlKey || e.metaKey)) return
    e.preventDefault()
    const engine = this.rulerRef()?.engine
    if (!engine) return
    const target = e.currentTarget as HTMLElement | null
    const rect = target?.getBoundingClientRect()
    const originX = rect ? e.clientX - rect.left : e.clientX
    const originY = rect ? e.clientY - rect.top : e.clientY
    const delta = e.deltaY < 0 ? 1 : -1
    const currentScale = engine.getState().scale
    const toScale = currentScale * Math.exp((delta * this.zoomStep) / 3)
    engine.zoomTo(toScale, originX, originY)
  }

  @HostListener('document:pointerdown', ['$event'])
  onDocumentPointerDown(e: PointerEvent): void {
    if (e.button !== 1) return
    this.isMiddleDragging = true
    this.lastMouse = { x: e.clientX, y: e.clientY }
    e.preventDefault()
  }

  @HostListener('document:pointermove', ['$event'])
  onDocumentPointerMove(e: PointerEvent): void {
    if (!this.isMiddleDragging) return
    const engine = this.rulerRef()?.engine
    if (!engine) return
    const dx = e.clientX - this.lastMouse.x
    const dy = e.clientY - this.lastMouse.y
    engine.panBy(dx, dy)
    this.lastMouse = { x: e.clientX, y: e.clientY }
  }

  @HostListener('document:pointerup', ['$event'])
  onDocumentPointerUp(e: PointerEvent): void {
    if (e.button !== 1 || !this.isMiddleDragging) return
    this.isMiddleDragging = false
  }

  reset(): void {
    this.rulerRef()?.reset()
  }

  zoomIn(): void {
    void this.rulerRef()?.zoomIn()
  }

  zoomOut(): void {
    void this.rulerRef()?.zoomOut()
  }
}
