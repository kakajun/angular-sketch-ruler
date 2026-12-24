import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  ViewEncapsulation,
  computed,
  effect,
  forwardRef,
  inject,
  input,
  output,
  runInInjectionContext,
  signal,
  untracked,
  viewChild
} from '@angular/core'
import {
  PluginManager,
  importLines,
  exportLines,
  generateLineId,
  getZoomOrigin,
  fitRect,
  type TransformEngine,
  type TransformState,
  type SketchRulerPlugin,
  type GuideLine,
  type RulerPalette,
  type ZoomMode,
  type SnapConfig,
  type AIToolDescriptor,
  type PluginAIContext,
  type PluginManifest,
  type PluginToolResult
} from '@sketch-ruler/core'
import { InputManager } from '@sketch-ruler/canvas'
import {
  useCanvasTransform,
  type UseCanvasTransformReturn
} from '../../composables/useCanvasTransform'
import { RULER_CONTEXT } from '../../state/ruler-context'
import type {
  FinalPaletteType,
  LineType,
  PaletteType,
  ShadowType,
  SketchRulerContext,
  StyleMap,
  ZoomChangeDetail
} from '../../types'
import { mergeGuideLines, splitGuideLines } from '../../utils'
import { RulerWrapperComponent } from '../ruler-wrapper/ruler-wrapper.component'
import { eye64, closeEye64 } from './cornerImg64'

const DEFAULT_LINES: LineType = { h: [], v: [] }
const DEFAULT_SHADOW: ShadowType = { x: 0, y: 0, width: 0, height: 0 }
const DEFAULT_INITIAL_OFFSET = { x: 0, y: 0 }
const NOOP = (): void => {}

@Component({
  selector: 'sketch-rule',
  standalone: true,
  exportAs: 'sketchRule',
  imports: [RulerWrapperComponent],
  templateUrl: './sketch-rule.component.html',
  styleUrl: './sketch-rule.component.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: RULER_CONTEXT, useExisting: forwardRef(() => SketchRuleComponent) }]
})
export class SketchRuleComponent implements OnInit, SketchRulerContext {
  // === 输入（signal inputs，别名与 Vue / React props 保持一致） ===
  readonly showRulerInput = input(true, { alias: 'showRuler' })
  readonly scaleInput = input(1, { alias: 'scale' })
  readonly thickInput = input(16, { alias: 'thick' })
  readonly widthInput = input(1400, { alias: 'width' })
  readonly heightInput = input(800, { alias: 'height' })
  readonly canvasWidthInput = input(700, { alias: 'canvasWidth' })
  readonly canvasHeightInput = input(700, { alias: 'canvasHeight' })
  readonly paletteInput = input<PaletteType | undefined>(undefined, { alias: 'palette' })
  readonly linesInput = input<LineType>(DEFAULT_LINES, { alias: 'lines' })
  readonly isShowReferLineInput = input(true, { alias: 'isShowReferLine' })
  readonly snapThresholdInput = input(5, { alias: 'snapThreshold' })
  readonly lockLineInput = input(false, { alias: 'lockLine' })
  readonly selfHandleInput = input(false, { alias: 'selfHandle' })
  readonly zoomStepInput = input(0.25, { alias: 'zoomStep' })
  readonly minZoomInput = input(0.1, { alias: 'minZoom' })
  readonly maxZoomInput = input(10, { alias: 'maxZoom' })
  readonly animationModeInput = input<'direct' | 'ease-out' | 'damped' | 'exponential'>(
    'ease-out',
    { alias: 'animationMode' }
  )
  readonly zoomModeInput = input<ZoomMode>('pointer', { alias: 'zoomMode' })
  readonly enableAnimationInput = input(false, { alias: 'enableAnimation' })
  readonly pluginsInput = input<SketchRulerPlugin[]>([], { alias: 'plugins' })
  readonly autoCenterInput = input(true, { alias: 'autoCenter' })
  readonly paddingRatioInput = input(0.2, { alias: 'paddingRatio' })
  readonly shadowInput = input<ShadowType>(DEFAULT_SHADOW, { alias: 'shadow' })
  readonly initialOffsetInput = input<{ x: number; y: number }>(DEFAULT_INITIAL_OFFSET, {
    alias: 'initialOffset'
  })
  readonly showMinorTicksInput = input(false, { alias: 'showMinorTicks' })
  readonly eyeIconInput = input<string | undefined>(undefined, { alias: 'eyeIcon' })
  readonly closeEyeIconInput = input<string | undefined>(undefined, { alias: 'closeEyeIcon' })
  readonly deleteLabelInput = input('放开删除', { alias: 'deleteLabel' })

  // === 输出（Angular 事件命名，支持 [(scale)] / [(isShowReferLine)] 等双向绑定） ===
  readonly scaleChange = output<number>()
  readonly offsetChange = output<{ x: number; y: number }>()
  readonly zoomChange = output<ZoomChangeDetail>()
  readonly linesChange = output<LineType>()
  readonly cornerClick = output<boolean>()
  readonly isShowReferLineChange = output<boolean>()

  private readonly injector = inject(Injector)
  private readonly destroyRef = inject(DestroyRef)
  private readonly canvasRef = viewChild<ElementRef<HTMLDivElement>>('canvasEdit')
  private readonly pluginManager = new PluginManager()
  private readonly transformState = signal<UseCanvasTransformReturn | null>(null)

  // === 公共响应式状态 ===
  readonly scale = computed(() => this.transformState()?.scale() ?? this.scaleInput())
  readonly offset = computed(() => this.transformState()?.offset() ?? { x: 0, y: 0 })
  readonly zoomMode = computed(() => this.zoomModeInput())
  readonly viewportSize = computed(() => ({
    width: this.widthInput(),
    height: this.heightInput()
  }))
  readonly contentSize = computed(() => ({
    width: this.canvasWidthInput(),
    height: this.canvasHeightInput()
  }))
  readonly snapConfig = computed<SnapConfig>(() => ({
    threshold: this.snapThresholdInput(),
    strength: 0.5
  }))
  readonly palette = computed<FinalPaletteType>(() => ({
    bgColor: this.paletteInput()?.bgColor ?? '#f6f7f9',
    tickColor: this.paletteInput()?.tickColor ?? '#BABBBC',
    labelColor: this.paletteInput()?.labelColor ?? '#7D8694',
    guideLineColor: this.paletteInput()?.guideLineColor ?? '#51d6a9',
    guideLineLockedColor: this.paletteInput()?.guideLineLockedColor ?? '#d4d7dc',
    hoverBg: this.paletteInput()?.hoverBg ?? 'transparent',
    hoverColor: this.paletteInput()?.hoverColor ?? '#000',
    borderColor: this.paletteInput()?.borderColor ?? '#eeeeef',
    shadowColor: this.paletteInput()?.shadowColor ?? '#e9f7fe',
    fontShadowColor: this.paletteInput()?.fontShadowColor ?? '#106ebe',
    guideLineStyle: this.paletteInput()?.guideLineStyle ?? 'dashed'
  }))
  readonly showRuler = computed(() => this.showRulerInput())
  readonly guideLines = signal<GuideLine[]>([])
  readonly lines = this.guideLines.asReadonly()
  readonly showReferLine = signal(true)
  readonly cursorClass = signal('default')

  readonly horizontalLines = computed(() => splitGuideLines(this.guideLines()).h)
  readonly verticalLines = computed(() => splitGuideLines(this.guideLines()).v)

  readonly rectStyle = computed<StyleMap>(() => ({
    background: this.palette().bgColor,
    width: `${this.widthInput()}px`,
    height: `${this.heightInput()}px`,
    left: 0,
    top: 0
  }))

  readonly canvasStyle = computed<StyleMap>(() => {
    const s = this.scale()
    const o = this.offset()
    return {
      width: `${this.canvasWidthInput()}px`,
      height: `${this.canvasHeightInput()}px`,
      transform: `matrix(${s}, 0, 0, ${s}, ${o.x}, ${o.y})`,
      transformOrigin: '0 0'
    }
  })

  readonly cornerStyle = computed<StyleMap>(() => ({
    backgroundImage: this.showReferLine()
      ? `url(${this.eyeIconInput() || eye64})`
      : `url(${this.closeEyeIconInput() || closeEye64})`,
    width: `${this.thickInput()}px`,
    height: `${this.thickInput()}px`,
    borderRight: `1px solid ${this.palette().borderColor}`,
    borderBottom: `1px solid ${this.palette().borderColor}`
  }))

  get engine(): TransformEngine {
    return this.transformState()?.engine as TransformEngine
  }

  private inputManager: InputManager | null = null
  private lastLinesKey = ''
  private lastPropScale: number | undefined
  private lastPlugins: SketchRulerPlugin[] | null = null
  private lastEmittedScale = 1
  private lastEmittedOffsetX = 0
  private lastEmittedOffsetY = 0
  private autoCenterInitialized = false
  private reportedScales: number[] = []

  // === 响应式副作用 ===
  private readonly linesEffect = effect(() => {
    const incoming = this.linesInput()
    const key = JSON.stringify(incoming)
    if (key === this.lastLinesKey) return
    this.lastLinesKey = key
    const current = untracked(() => this.guideLines())
    this.guideLines.set(mergeGuideLines(current, incoming))
  })

  private readonly referLineEffect = effect(() => {
    const value = this.isShowReferLineInput()
    this.showReferLine.set(value)
  })

  private readonly pluginsEffect = effect(() => {
    const plugins = this.pluginsInput()
    if (plugins === this.lastPlugins) return
    this.lastPlugins = plugins
    this.pluginManager.clear()
    for (const plugin of plugins ?? []) {
      this.pluginManager.register(plugin)
    }
  })

  private readonly propScaleEffect = effect(() => {
    const propScale = this.scaleInput()
    if (this.lastPropScale === undefined) {
      this.lastPropScale = propScale
      return
    }
    if (Math.abs(propScale - this.lastPropScale) <= 1e-10) return
    this.lastPropScale = propScale

    const tf = untracked(() => this.transformState())
    if (!tf) return
    const state = tf.engine.getState()

    // 外部回传的是本组件上报过的值：属于状态回声，只消费掉，不再驱动引擎
    const reported = this.reportedScales
    const echoIndex = reported.findIndex((v) => Math.abs(v - propScale) <= 1e-6)
    if (echoIndex !== -1) {
      reported.splice(0, echoIndex + 1)
      return
    }

    // 真正的外部受控缩放（如外部滑杆），以最新引擎状态重新计算缩放原点
    if (Math.abs(propScale - state.scale) > 1e-10) {
      reported.length = 0
      const origin = getZoomOrigin({
        mode: untracked(() => this.zoomModeInput()),
        viewportSize: untracked(() => this.viewportSize()),
        contentSize: untracked(() => this.contentSize()),
        offset: { x: state.x, y: state.y },
        scale: state.scale
      })
      tf.zoomTo(propScale, origin.x, origin.y)
    }
  })

  private readonly animationModeEffect = effect(() => {
    const mode = this.animationModeInput()
    const tf = untracked(() => this.transformState())
    if (tf && mode) {
      tf.engine.setAnimationMode(mode)
    }
  })

  private readonly autoCenterEffect = effect(() => {
    const width = this.widthInput()
    const height = this.heightInput()
    const canvasWidth = this.canvasWidthInput()
    const canvasHeight = this.canvasHeightInput()
    const paddingRatio = this.paddingRatioInput()
    const autoCenter = this.autoCenterInput()
    if (!this.autoCenterInitialized) {
      this.autoCenterInitialized = true
      return
    }
    if (!autoCenter) return
    if (width > 0 && height > 0 && canvasWidth > 0 && canvasHeight > 0) {
      const fit = fitRect(
        { x: 0, y: 0, width: canvasWidth, height: canvasHeight },
        { x: 0, y: 0, width, height },
        'contain',
        paddingRatio
      )
      untracked(() => this.transformState())?.setTransform({
        scale: fit.scale,
        x: fit.x,
        y: fit.y
      })
    }
  })

  private readonly emitEffect = effect(() => {
    const scale = this.scale()
    const offset = this.offset()
    let changed = false
    if (scale !== this.lastEmittedScale) {
      this.lastEmittedScale = scale
      this.pushReportedScale(scale)
      this.scaleChange.emit(scale)
      changed = true
    }
    if (offset.x !== this.lastEmittedOffsetX || offset.y !== this.lastEmittedOffsetY) {
      this.lastEmittedOffsetX = offset.x
      this.lastEmittedOffsetY = offset.y
      this.offsetChange.emit({ x: offset.x, y: offset.y })
      changed = true
    }
    if (changed) {
      this.zoomChange.emit({ scale, x: offset.x, y: offset.y })
    }
  })

  private readonly inputEffect = effect((onCleanup) => {
    const tf = this.transformState()
    const el = this.canvasRef()?.nativeElement
    if (!tf || !el || this.selfHandleInput()) return

    const im = new InputManager(tf.engine, {
      zoomStep: this.zoomStepInput(),
      selfHandle: false,
      zoomMode: this.zoomModeInput(),
      viewportSize: this.viewportSize(),
      contentSize: this.contentSize(),
      onCursorChange: (cls) => this.cursorClass.set(cls),
      zoomInterceptor: {
        beforeZoom: async (from, to, originX, originY) => {
          return await this.pluginManager.beforeZoom({
            from,
            to,
            center: { x: originX, y: originY },
            cancel: NOOP
          })
        },
        afterZoom: (from, to, originX, originY) => {
          this.pluginManager.afterZoom({
            from,
            to,
            center: { x: originX, y: originY }
          })
        }
      },
      panInterceptor: {
        beforePan: async (dx, dy) => {
          return await this.pluginManager.beforePan({
            offset: { ...untracked(() => this.offset()) },
            delta: { x: dx, y: dy },
            cancel: NOOP
          })
        },
        afterPan: (dx, dy) => {
          this.pluginManager.afterPan({
            offset: { ...this.offset() },
            delta: { x: dx, y: dy }
          })
        }
      }
    })
    im.bind(el)
    this.inputManager = im
    this.cursorClass.set(im.getCursorClass())

    onCleanup(() => {
      im.destroy()
      if (this.inputManager === im) this.inputManager = null
    })
  })

  ngOnInit(): void {
    const initialLines = importLines(this.linesInput())
    this.guideLines.set(initialLines)
    this.lastLinesKey = JSON.stringify(this.linesInput())
    this.showReferLine.set(this.isShowReferLineInput())
    this.lastPropScale = this.scaleInput()

    const tf = runInInjectionContext(this.injector, () =>
      useCanvasTransform({
        initialScale: this.scaleInput(),
        initialOffset: this.initialOffsetInput(),
        minZoom: this.minZoomInput(),
        maxZoom: this.maxZoomInput(),
        enableAnimation: this.enableAnimationInput(),
        animationMode: this.animationModeInput(),
        autoCenter: this.autoCenterInput(),
        canvasSize: this.contentSize(),
        viewportSize: this.viewportSize(),
        paddingRatio: this.paddingRatioInput()
      })
    )
    this.transformState.set(tf)

    this.pluginManager.setApi({
      getState: () => ({
        scale: this.scale(),
        offset: { ...this.offset() },
        lines: this.guideLines()
      }),
      zoomBy: (dScale, originX, originY) => tf.zoomBy(dScale, originX, originY),
      zoomTo: (scale, originX, originY) => tf.zoomTo(scale, originX, originY),
      panBy: (dx, dy) => tf.panBy(dx, dy),
      setTransform: (t) => tf.setTransform(t),
      addLine: (line) => this.handleAddLine(line),
      updateLine: (id, position) => this.handleUpdateLine(id, position),
      removeLine: (id) => this.handleDeleteLine(id)
    })

    const plugins = this.pluginsInput()
    this.lastPlugins = plugins
    this.pluginManager.clear()
    for (const plugin of plugins ?? []) {
      this.pluginManager.register(plugin)
    }

    const state = tf.engine.getState()
    this.lastEmittedScale = state.scale
    this.lastEmittedOffsetX = state.x
    this.lastEmittedOffsetY = state.y

    this.destroyRef.onDestroy(() => {
      this.inputManager?.destroy()
      this.inputManager = null
    })
  }

  private pushReportedScale(value: number): void {
    const list = this.reportedScales
    const last = list[list.length - 1]
    if (last !== undefined && Math.abs(last - value) <= 1e-9) return
    list.push(value)
    if (list.length > 16) list.splice(0, list.length - 16)
  }

  // === 参考线操作 ===
  handleAddLine(line: Omit<GuideLine, 'id'>): GuideLine {
    const newLine: GuideLine = { ...line, id: generateLineId() }
    const next = [...this.guideLines(), newLine]
    this.guideLines.set(next)
    this.pluginManager.onLineCreate({ line: newLine })
    this.linesChange.emit(exportLines(next))
    return newLine
  }

  handleUpdateLine(id: string, position: number): GuideLine | undefined {
    const line = this.guideLines().find((l) => l.id === id)
    if (!line) return undefined
    const from = line.position
    const updated: GuideLine = { ...line, position }
    const next = this.guideLines().map((l) => (l.id === id ? updated : l))
    this.guideLines.set(next)
    this.pluginManager.onLineMove({ line: updated, from, to: position })
    this.linesChange.emit(exportLines(next))
    return updated
  }

  handleDeleteLine(id: string): GuideLine | undefined {
    const line = this.guideLines().find((l) => l.id === id)
    const next = this.guideLines().filter((l) => l.id !== id)
    this.guideLines.set(next)
    if (line) {
      this.pluginManager.onLineDelete({ line })
    }
    this.linesChange.emit(exportLines(next))
    return line
  }

  handleCornerClick(): void {
    const next = !this.showReferLine()
    this.showReferLine.set(next)
    this.cornerClick.emit(next)
    this.isShowReferLineChange.emit(next)
  }

  /** 与 Vue toolbar 插槽 tools.toggleReferLine 对齐 */
  toggleReferLine(): void {
    this.handleCornerClick()
  }

  handleRootWheel(e: WheelEvent): void {
    if (!this.inputManager) return
    const parent = this.canvasRef()?.nativeElement.parentElement
    if (parent && e.target instanceof Node && parent.contains(e.target)) return
    this.inputManager.handleExternalWheel(e)
  }

  // === 缩放控制 ===
  private getPointerOrigin(): { x: number; y: number } {
    const parent = this.canvasRef()?.nativeElement.parentElement
    const rect = parent ? parent.getBoundingClientRect() : null
    return rect ? { x: rect.width / 2, y: rect.height / 2 } : { x: 0, y: 0 }
  }

  /** 统一缩放流程：beforeZoom 钩子 → 应用缩放 → afterZoom 钩子 */
  private async applyZoom(
    computeTo: (from: number) => number,
    commit: (cx: number, cy: number) => void
  ): Promise<void> {
    const { x: cx, y: cy } = this.getPointerOrigin()
    const from = this.scale()
    const to = computeTo(from)
    const allowed = await this.pluginManager.beforeZoom({
      from,
      to,
      center: { x: cx, y: cy },
      cancel: NOOP
    })
    if (allowed) {
      commit(cx, cy)
      this.pluginManager.afterZoom({ from, to, center: { x: cx, y: cy } })
    }
  }

  zoomIn(): Promise<void> {
    return this.applyZoom(
      (s) => s + this.zoomStepInput(),
      (cx, cy) => this.transformState()?.zoomBy(this.zoomStepInput(), cx, cy)
    )
  }

  zoomOut(): Promise<void> {
    return this.applyZoom(
      (s) => s - this.zoomStepInput(),
      (cx, cy) => this.transformState()?.zoomBy(-this.zoomStepInput(), cx, cy)
    )
  }

  reset(): void {
    this.transformState()?.reset()
  }

  setTransform(t: Partial<TransformState>): void {
    this.transformState()?.setTransform(t)
  }

  panBy(dx: number, dy: number): void {
    this.transformState()?.panBy(dx, dy)
  }

  setZoomMode(mode: ZoomMode): void {
    this.inputManager?.setZoomMode(mode)
  }

  zoomToPreset(preset: number): Promise<void> {
    return this.applyZoom(
      () => preset,
      (cx, cy) => this.transformState()?.zoomTo(preset, cx, cy)
    )
  }

  // === 插件 AI+ 能力：供外部 AI Agent / MCP 桥接层发现与调用插件工具 ===
  getPluginManifests(): PluginManifest[] {
    return this.pluginManager.getPluginManifests()
  }

  getAITools(): AIToolDescriptor[] {
    return this.pluginManager.getAITools()
  }

  invokeTool(name: string, args: Record<string, unknown> = {}): Promise<PluginToolResult> {
    return this.pluginManager.invokeTool(name, args)
  }

  getAIContext(): PluginAIContext {
    return this.pluginManager.getAIContext()
  }

  /** 读取当前调色板（兼容 RulerPalette 类型使用） */
  getPalette(): RulerPalette {
    return this.palette()
  }
}
