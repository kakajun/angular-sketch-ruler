import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core'
import { SketchRuleComponent, type LineType, type PaletteType } from 'angular-sketch-ruler'
import { ThemeService } from '../app/theme.service'

@Component({
  selector: 'demo-eight-k-sketch-ruler',
  standalone: true,
  imports: [SketchRuleComponent],
  template: `
    <div class="eight-k-sketch-ruler" #wrapper>
      <div
        class="wrapper"
        [class.whitewrapper]="!theme.isDark()"
        [class.blackwrapper]="theme.isDark()"
      >
        <div class="description" [style.color]="theme.isDark() ? '#fff' : '#000'">
          说明: 该案例展示了大分辨率8K大屏(8800*5097)上使用angular-sketch-ruler插件,
          依然能做到上下左右居中正确
        </div>
        @if (rectWidth() > 0 && rectHeight() > 0) {
          <sketch-rule
            #ruler
            [thick]="20"
            [scale]="scale()"
            [width]="rectWidth()"
            [height]="rectHeight()"
            [canvasWidth]="canvasWidth"
            [canvasHeight]="canvasHeight"
            [lines]="lines"
            [autoCenter]="true"
            [paddingRatio]="0.1"
            [showRuler]="true"
            [palette]="palette()"
            (scaleChange)="scale.set($event)"
          >
            <div style="width: 100%; height: 100%; transform: translateZ(0)">
              <img
                style="width: 100%; height: 100%; transform: translateZ(0)"
                src="assets/8k.jpg"
                alt="8K Screen"
              />
            </div>
            <div slot="toolbar" class="btns">
              <button type="button" (click)="$event.stopPropagation(); reset()">还原</button>
              <button type="button" (click)="$event.stopPropagation(); zoomIn()">放大</button>
              <button type="button" (click)="$event.stopPropagation(); zoomOut()">缩小</button>
            </div>
          </sketch-rule>
        }
      </div>
    </div>
  `,
  styleUrl: './eight-k-sketch-ruler.component.css'
})
export class EightKSketchRulerComponent implements AfterViewInit, OnDestroy {
  readonly theme = inject(ThemeService)

  readonly canvasWidth = 8800
  readonly canvasHeight = 5097
  readonly lines: LineType = { h: [0, 2400], v: [0, 800] }

  readonly rectWidth = signal(0)
  readonly rectHeight = signal(0)
  readonly scale = signal(1)

  readonly palette = computed<PaletteType>(() =>
    this.theme.isDark()
      ? {
          bgColor: 'transparent',
          hoverBg: 'transparent',
          hoverColor: '#fff',
          tickColor: '#BABBBC',
          labelColor: '#DEDEDE',
          shadowColor: '#525252',
          guideLineColor: '#51d6a9',
          borderColor: '#B5B5B5'
        }
      : {
          bgColor: 'transparent',
          hoverColor: '#000',
          guideLineColor: '#51d6a9'
        }
  )

  private readonly wrapperRef = viewChild<ElementRef<HTMLDivElement>>('wrapper')
  private readonly rulerRef = viewChild<SketchRuleComponent>('ruler')
  private resizeListener: (() => void) | null = null

  ngAfterViewInit(): void {
    this.updateDimensions()
    this.resizeListener = () => this.updateDimensions()
    window.addEventListener('resize', this.resizeListener)
  }

  ngOnDestroy(): void {
    if (this.resizeListener) {
      window.removeEventListener('resize', this.resizeListener)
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
