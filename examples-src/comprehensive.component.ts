import { Component, computed, inject, signal, viewChild } from '@angular/core'
import {
  MinimapComponent,
  SketchRuleComponent,
  definePlugin,
  fitRect,
  type LineType,
  type PaletteType,
  type ShadowType,
  type ZoomChangeDetail,
  type ZoomMode
} from 'angular-sketch-ruler'
import { ThemeService } from '../app/theme.service'

type AnimationMode = 'direct' | 'ease-out' | 'damped' | 'exponential'

const logPlugin = definePlugin(() => ({
  name: 'log-plugin',
  priority: 5,
  beforeZoom(ctx) {
    console.log('[beforeZoom] 即将缩放', ctx.from, '->', ctx.to)
  },
  afterZoom(ctx) {
    console.log('[afterZoom] 缩放完成', ctx.from, '->', ctx.to)
  },
  beforePan(ctx) {
    console.log('[beforePan] 即将平移', 'delta:', ctx.delta)
  },
  afterPan(ctx) {
    console.log('[afterPan] 平移完成', 'offset:', ctx.offset)
  }
}))

const lineEventPlugin = definePlugin(() => ({
  name: 'line-event-plugin',
  priority: 3,
  onLineCreate(ctx) {
    console.log('[onLineCreate] 创建参考线', ctx.line.orientation, ctx.line.position)
  },
  onLineMove(ctx) {
    console.log('[onLineMove] 移动参考线', ctx.line.id, ctx.from, '->', ctx.to)
  },
  onLineDelete(ctx) {
    console.log('[onLineDelete] 删除参考线', ctx.line.id)
  }
}))

const zoomLimitPlugin = definePlugin(() => ({
  name: 'zoom-limit-plugin',
  priority: 10,
  beforeZoom(ctx) {
    if (ctx.to > 2.5) {
      console.warn('[zoomLimit] 超过 2.5 上限，取消缩放')
      ctx.cancel()
    }
  }
}))

const stateWatcherPlugin = definePlugin(() => ({
  name: 'state-watcher-plugin',
  priority: 1,
  afterZoom(ctx) {
    const { scale, offset, lines } = ctx.api.getState()
    console.log('[stateWatcher] afterZoom 状态快照:', { scale, offset, linesCount: lines.length })
  },
  afterPan(ctx) {
    const { scale, offset } = ctx.api.getState()
    console.log('[stateWatcher] afterPan 状态快照:', { scale, offset })
  }
}))

const plugins = [logPlugin(), lineEventPlugin(), zoomLimitPlugin(), stateWatcherPlugin()]

const WIDTH = 1470
const HEIGHT = 750
const CANVAS_WIDTH = 1920
const CANVAS_HEIGHT = 1080
const PADDING_RATIO = 0.1
const initialFit = fitRect(
  { x: 0, y: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT },
  { x: 0, y: 0, width: WIDTH, height: HEIGHT },
  'contain',
  PADDING_RATIO
)

@Component({
  selector: 'demo-comprehensive',
  standalone: true,
  imports: [SketchRuleComponent, MinimapComponent],
  template: `
    <div class="demo">
      <div class="top font16">
        <div class="mr10">Ctrl+鼠标滚轮缩放画布</div>
        <div class="mr10">空白键+鼠标左键移动画布</div>
        <div class="scale mr10">缩放比:{{ cpuScale() }}</div>
        <div class="scale mr10">参考线:{{ linesJson() }}</div>
      </div>

      <div class="top font16">
        <button type="button" class="mr10 font16" (click)="showRuler.update((v) => !v)">
          {{ (showRuler() ? '隐藏' : '显示') + '规尺' }}
        </button>
        <button type="button" class="mr10 font16" (click)="showReferLine.update((v) => !v)">
          {{ (showReferLine() ? '隐藏' : '显示') + '参考线' }}
        </button>
        <button type="button" class="mr10 font16" (click)="showMinorTicks.update((v) => !v)">
          {{ (showMinorTicks() ? '隐藏' : '显示') + '次刻度' }}
        </button>
        <button type="button" class="mr10 font16" (click)="lockLine.update((v) => !v)">
          {{ lockLine() ? '解锁' : '锁定' }}参考线
        </button>
        <button type="button" class="mr10 font16" (click)="cycleZoomMode()">
          {{ zoomModeLabel() }}
        </button>
        <button type="button" class="mr10 font16" (click)="changeShadow()"> 模拟阴影切换 </button>
        <select
          class="mr10 font16"
          aria-label="动画模式"
          [value]="animationMode()"
          (change)="onAnimationModeChange($any($event.target).value)"
        >
          <option value="ease-out">ease-out</option>
          <option value="damped">damped</option>
          <option value="exponential">exponential</option>
          <option value="direct">direct</option>
        </select>
        <button type="button" class="mr10 font16" (click)="reset()">还原</button>
        <button type="button" class="mr10 font16" (click)="zoomOut()">缩小</button>
        <span class="mr10 font16">步长:{{ zoomStep() }}</span>
        <input
          class="mr10 font16"
          type="range"
          min="0.1"
          max="1"
          step="0.05"
          [value]="zoomStep()"
          (input)="zoomStep.set(toNumber($any($event.target).value))"
          style="width: 80px"
        />
        <span class="mr10 font16">范围:{{ minZoom }}~{{ maxZoom }}</span>
        <span class="mr10 font16">吸附:{{ snapThreshold() }}px</span>
        <input
          class="mr10 font16"
          type="range"
          min="0"
          max="20"
          step="1"
          [value]="snapThreshold()"
          (input)="snapThreshold.set(toNumber($any($event.target).value))"
          style="width: 80px"
        />
        <span class="mr10 font16">边距比:{{ paddingRatio() }}</span>
        <input
          class="mr10 font16"
          type="range"
          min="0"
          max="0.5"
          step="0.05"
          [value]="paddingRatio()"
          (input)="paddingRatio.set(toNumber($any($event.target).value))"
          style="width: 80px"
        />
        <span class="mr10 font16">缩放:</span>
        <input
          class="mr10 font16"
          type="range"
          min="0.3"
          max="3"
          step="0.1"
          [value]="scale()"
          (input)="scale.set(toNumber($any($event.target).value))"
        />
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
          [lockLine]="lockLine()"
          [width]="width"
          [height]="height"
          [canvasWidth]="canvasWidth"
          [canvasHeight]="canvasHeight"
          [thick]="20"
          [palette]="palette()"
          [showRuler]="showRuler()"
          [showMinorTicks]="showMinorTicks()"
          [isShowReferLine]="showReferLine()"
          [lines]="lines()"
          [shadow]="shadow()"
          [enableAnimation]="true"
          [animationMode]="animationMode()"
          [zoomMode]="zoomMode()"
          [zoomStep]="zoomStep()"
          [minZoom]="minZoom"
          [maxZoom]="maxZoom"
          [snapThreshold]="snapThreshold()"
          [paddingRatio]="paddingRatio()"
          [plugins]="plugins"
          (zoomChange)="onZoomChange($event)"
          (linesChange)="lines.set($event)"
          (cornerClick)="onCornerClick($event)"
          (isShowReferLineChange)="showReferLine.set($event)"
        >
          <div
            data-type="page"
            class="page-content"
            [style.width.px]="canvasWidth"
            [style.height.px]="canvasHeight"
          >
            <img class="img-style" src="assets/bg.png" alt="" />
          </div>
          <div slot="toolbar" class="cbtns">
            <button type="button" (click)="$event.stopPropagation(); reset()">还原</button>
            <button type="button" (click)="$event.stopPropagation(); zoomIn()">放大</button>
            <button type="button" (click)="$event.stopPropagation(); zoomOut()">缩小</button>
          </div>
        </sketch-rule>

        <div class="demo-minimap">
          <sr-minimap
            [contentWidth]="canvasWidth"
            [contentHeight]="canvasHeight"
            [viewportX]="offset().x"
            [viewportY]="offset().y"
            [viewportWidth]="width"
            [viewportHeight]="height"
            [scale]="scale()"
            [width]="200"
            [height]="150"
            (navigate)="onMinimapNavigate($event)"
            (dragStart)="onMinimapDragStart()"
            (dragEnd)="onMinimapDragEnd()"
          />
        </div>
      </div>
    </div>
  `
})
export class ComprehensiveComponent {
  readonly theme = inject(ThemeService)

  readonly width = WIDTH
  readonly height = HEIGHT
  readonly canvasWidth = CANVAS_WIDTH
  readonly canvasHeight = CANVAS_HEIGHT
  readonly minZoom = 0.1
  readonly maxZoom = 3

  private readonly rulerRef = viewChild<SketchRuleComponent>('ruler')

  readonly scale = signal(initialFit.scale)
  readonly offset = signal({ x: initialFit.x, y: initialFit.y })
  readonly lines = signal<LineType>({ h: [0, 250], v: [0, 500] })
  readonly showRuler = signal(true)
  readonly showReferLine = signal(true)
  readonly showMinorTicks = signal(false)
  readonly lockLine = signal(false)
  readonly zoomMode = signal<ZoomMode>('pointer')
  readonly animationMode = signal<AnimationMode>('ease-out')
  readonly zoomStep = signal(0.25)
  readonly snapThreshold = signal(5)
  readonly paddingRatio = signal(PADDING_RATIO)
  readonly shadow = signal<ShadowType>({ x: 0, y: 0, width: 300, height: 300 })

  readonly plugins = plugins

  readonly palette = computed<PaletteType>(() =>
    this.theme.isDark()
      ? {
          bgColor: 'transparent',
          tickColor: '#BABBBC',
          labelColor: '#DEDEDE',
          guideLineColor: '#51d6a9',
          guideLineLockedColor: '#d4d7dc',
          hoverBg: 'transparent',
          hoverColor: '#fff',
          borderColor: '#B5B5B5',
          shadowColor: '#525252'
        }
      : {
          bgColor: 'transparent',
          hoverColor: '#000',
          guideLineColor: '#51d6a9'
        }
  )

  readonly cpuScale = computed(() => this.scale().toFixed(1))
  readonly linesJson = computed(() => JSON.stringify(this.lines()))
  readonly zoomModeLabel = computed(() => {
    const mode = this.zoomMode()
    return mode === 'pointer' ? '鼠标' : mode === 'viewport-center' ? '视口' : '内容'
  })

  toNumber(value: string): number {
    return Number(value)
  }

  onZoomChange(detail: ZoomChangeDetail): void {
    this.scale.set(detail.scale)
    this.offset.set({ x: detail.x, y: detail.y })
  }

  onAnimationModeChange(value: string): void {
    this.animationMode.set(value as AnimationMode)
  }

  onCornerClick(show: boolean): void {
    console.log('handleCornerClick', show)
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

  cycleZoomMode(): void {
    const modes: ZoomMode[] = ['pointer', 'viewport-center', 'content-center']
    const next = modes[(modes.indexOf(this.zoomMode()) + 1) % modes.length]
    this.zoomMode.set(next)
    this.rulerRef()?.setZoomMode(next)
  }

  changeShadow(): void {
    this.shadow.update((shadow) => ({
      ...shadow,
      x: Math.random() * this.canvasWidth,
      y: Math.random() * this.canvasHeight
    }))
  }

  onMinimapNavigate(position: { x: number; y: number }): void {
    this.rulerRef()?.setTransform({ x: position.x, y: position.y })
  }

  onMinimapDragStart(): void {
    console.log('[minimap] dragStart')
    const engine = this.rulerRef()?.engine
    if (engine) {
      ;(engine as unknown as { enableAnimation: boolean }).enableAnimation = false
    }
  }

  onMinimapDragEnd(): void {
    console.log('[minimap] dragEnd')
    const engine = this.rulerRef()?.engine
    if (engine) {
      ;(engine as unknown as { enableAnimation: boolean }).enableAnimation = true
    }
  }
}
