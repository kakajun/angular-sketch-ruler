import { AfterViewInit, Component, ElementRef, OnDestroy, signal, viewChild } from '@angular/core'
import { InputManager, TransformEngine } from 'angular-sketch-ruler'

@Component({
  selector: 'demo-eight-k',
  standalone: true,
  template: `
    <div class="eight-k-page wrapper" #wrapper>
      <div class="description">
        说明: 该案例展示了大分辨率8K大屏(8800*5097)上使用 @sketch-ruler/core 的 TransformEngine,
        依然能做到上下左右居中正确
      </div>
      <div class="control-panel">
        <label style="cursor: pointer">
          <input
            type="checkbox"
            [checked]="isRemember()"
            (change)="onRememberChange($any($event.target).checked)"
          />
          记住位置 (刷新页面后保持位置)
        </label>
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
          <img style="width: 100%; height: 100%" src="assets/8k.jpg" alt="8K Screen" />
        </div>
      </div>
    </div>
  `,
  styleUrl: './eight-k.component.css'
})
export class EightKComponent implements AfterViewInit, OnDestroy {
  readonly canvasWidth = 8800
  readonly canvasHeight = 5097
  readonly paddingRatio = 0.2

  readonly rectWidth = signal(0)
  readonly rectHeight = signal(0)
  readonly cursorClass = signal('')
  readonly isRemember = signal(false)

  private readonly wrapperRef = viewChild<ElementRef<HTMLDivElement>>('wrapper')
  private readonly elemRef = viewChild<ElementRef<HTMLDivElement>>('elem')

  private engine: TransformEngine | null = null
  private inputManager: InputManager | null = null
  private unsubscribe: (() => void) | null = null
  private resizeListener: (() => void) | null = null
  private remember = false

  ngAfterViewInit(): void {
    const elemEl = this.elemRef()?.nativeElement
    if (!elemEl) return

    const engine = new TransformEngine(
      { x: 0, y: 0, scale: 1 },
      { minZoom: 0.01, maxZoom: 3, enableAnimation: false }
    )
    this.engine = engine

    this.unsubscribe = engine.onUpdate((state) => {
      elemEl.style.transform = `matrix(${state.scale}, 0, 0, ${state.scale}, ${state.x}, ${state.y})`
      if (this.remember) {
        localStorage.setItem('sketch-ruler-8k-state', JSON.stringify(state))
      }
    })

    this.init(elemEl)
    this.resizeListener = () => this.updateDimensions()
    window.addEventListener('resize', this.resizeListener)
  }

  ngOnDestroy(): void {
    if (this.resizeListener) {
      window.removeEventListener('resize', this.resizeListener)
    }
    this.unsubscribe?.()
    this.inputManager?.destroy()
    this.engine?.destroy()
  }

  onRememberChange(checked: boolean): void {
    this.isRemember.set(checked)
    this.remember = checked
    localStorage.setItem('sketch-ruler-8k-remember', String(checked))
    if (checked) {
      const state = this.engine?.getState()
      if (state) {
        localStorage.setItem('sketch-ruler-8k-state', JSON.stringify(state))
      }
    } else {
      localStorage.removeItem('sketch-ruler-8k-state')
    }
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
    const rw = this.rectWidth() || window.innerWidth
    const rh = this.rectHeight() || window.innerHeight
    const scaleX = (rw * (1 - this.paddingRatio)) / this.canvasWidth
    const scaleY = (rh * (1 - this.paddingRatio)) / this.canvasHeight
    const scale = Math.min(scaleX, scaleY)
    const x = (rw - this.canvasWidth * scale) / 2
    const y = (rh - this.canvasHeight * scale) / 2
    return { scale, x, y }
  }

  private init(elemEl: HTMLElement): void {
    this.updateDimensions()
    let { scale, x, y } = this.calculateTransform()

    const savedRemember = localStorage.getItem('sketch-ruler-8k-remember')
    if (savedRemember === 'true') {
      this.remember = true
      this.isRemember.set(true)
      const savedState = localStorage.getItem('sketch-ruler-8k-state')
      if (savedState) {
        try {
          const state = JSON.parse(savedState) as { scale: number; x: number; y: number }
          scale = Number(state.scale)
          x = Number(state.x)
          y = Number(state.y)
        } catch (e) {
          console.error('Failed to parse saved state', e)
        }
      }
    }

    this.engine?.setTransform({ scale, x, y })

    if (this.engine) {
      const inputManager = new InputManager(this.engine, {
        zoomStep: 0.25,
        zoomMode: 'pointer',
        viewportSize: {
          width: this.rectWidth() || window.innerWidth,
          height: this.rectHeight() || window.innerHeight
        },
        contentSize: { width: this.canvasWidth, height: this.canvasHeight },
        onCursorChange: (cls) => this.cursorClass.set(cls)
      })
      inputManager.bind(elemEl)
      this.inputManager = inputManager
    }
  }
}
