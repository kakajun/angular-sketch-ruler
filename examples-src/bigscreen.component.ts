import { AfterViewInit, Component, ElementRef, OnDestroy, signal, viewChild } from '@angular/core'
import { InputManager, TransformEngine } from 'angular-sketch-ruler'

@Component({
  selector: 'demo-bigscreen',
  standalone: true,
  template: `
    <div class="bigscreen_example" #wrapper>
      <div class="description">
        说明: 该案例展示了如何在大屏(3600*1080)上使用 @sketch-ruler/core 的 TransformEngine,
        实现大屏的缩放(Ctrl + 鼠标滚轮)功能, 拖动(空白键+鼠标拖动)功能.方便前端分组件开发
      </div>
      <div
        [class]="'canvasedit-parent ' + cursorClass()"
        [style.width.px]="rectWidth()"
        [style.height.px]="rectHeight()"
        style="background: #f6f7f9; overflow: hidden"
      >
        <div
          #elem
          class="canvasedit big-screen-demo"
          [style.width.px]="canvasWidth"
          [style.height.px]="canvasHeight"
        >
          <div class="screen-item left">
            <img src="assets/left.png" alt="Left Screen" />
          </div>
          <div class="screen-item center">
            <img src="assets/middle.png" alt="Center Screen" />
          </div>
          <div class="screen-item right">
            <img src="assets/right.png" alt="Right Screen" />
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrl: './bigscreen.component.css'
})
export class BigscreenComponent implements AfterViewInit, OnDestroy {
  readonly canvasWidth = 3600
  readonly canvasHeight = 1080
  readonly paddingRatio = 0.1

  readonly rectWidth = signal(window.innerWidth - 280)
  readonly rectHeight = signal(window.innerHeight - 120)
  readonly cursorClass = signal('')

  private readonly wrapperRef = viewChild<ElementRef<HTMLDivElement>>('wrapper')
  private readonly elemRef = viewChild<ElementRef<HTMLDivElement>>('elem')

  private engine: TransformEngine | null = null
  private inputManager: InputManager | null = null
  private unsubscribe: (() => void) | null = null
  private onResizeListener: (() => void) | null = null

  ngAfterViewInit(): void {
    const elemEl = this.elemRef()?.nativeElement
    if (!elemEl) return

    this.updateDimensions()

    const engine = new TransformEngine(
      { x: 0, y: 0, scale: 1 },
      { minZoom: 0.01, maxZoom: 3, enableAnimation: false }
    )
    this.engine = engine

    const { scale, x, y } = this.calculateTransform()
    engine.setTransform({ scale, x, y })

    const inputManager = new InputManager(engine, {
      zoomStep: 0.25,
      zoomMode: 'pointer',
      viewportSize: { width: this.rectWidth(), height: this.rectHeight() },
      contentSize: { width: this.canvasWidth, height: this.canvasHeight },
      onCursorChange: (cls) => this.cursorClass.set(cls)
    })
    inputManager.bind(elemEl)
    this.inputManager = inputManager

    this.unsubscribe = engine.onUpdate((state) => {
      elemEl.style.transform = `matrix(${state.scale}, 0, 0, ${state.scale}, ${state.x}, ${state.y})`
    })

    this.onResizeListener = () => this.onResize()
    window.addEventListener('resize', this.onResizeListener)
  }

  ngOnDestroy(): void {
    if (this.onResizeListener) {
      window.removeEventListener('resize', this.onResizeListener)
    }
    this.unsubscribe?.()
    this.inputManager?.destroy()
    this.engine?.destroy()
  }

  private updateDimensions(): void {
    const wrapper = this.wrapperRef()?.nativeElement
    if (wrapper) {
      this.rectWidth.set(wrapper.clientWidth)
      this.rectHeight.set(wrapper.clientHeight)
    } else {
      this.rectWidth.set(window.innerWidth)
      this.rectHeight.set(window.innerHeight)
    }
  }

  private calculateTransform(): { scale: number; x: number; y: number } {
    const rw = this.rectWidth()
    const rh = this.rectHeight()
    const cw = this.canvasWidth
    const ch = this.canvasHeight

    const scaleX = (rw * (1 - this.paddingRatio)) / cw
    const scaleY = (rh * (1 - this.paddingRatio)) / ch
    const scale = Math.min(scaleX, scaleY)

    const x = (rw - cw * scale) / 2
    const y = (rh - ch * scale) / 2

    return { scale, x, y }
  }

  private onResize(): void {
    this.updateDimensions()
    const { scale, x, y } = this.calculateTransform()
    this.engine?.setTransform({ scale, x, y })
  }
}
