import type {
  TransformEngine,
  TransformState,
  GuideLine,
  SketchRulerPlugin,
  ZoomMode,
  RulerPalette,
  SnapConfig,
  PluginManifest,
  AIToolDescriptor,
  PluginToolResult,
  PluginAIContext
} from '@sketch-ruler/core'

export type { GuideLine, SketchRulerPlugin, ZoomMode } from '@sketch-ruler/core'

export interface PaletteType {
  bgColor?: string
  tickColor?: string
  labelColor?: string
  guideLineColor?: string
  guideLineLockedColor?: string
  hoverBg?: string
  hoverColor?: string
  borderColor?: string
  shadowColor?: string
  fontShadowColor?: string
  /** 参考线样式（CSS border-style，如 dashed / solid / dotted），默认 dashed */
  guideLineStyle?: string
}

export interface FinalPaletteType extends RulerPalette {
  fontShadowColor: string
  guideLineStyle?: string
}

export interface ShadowType {
  x: number
  y: number
  width: number
  height: number
}

export interface LineType {
  h: number[]
  v: number[]
}

/** 与 Vue / React 版本对齐的组件入参类型定义 */
export interface SketchRulerProps {
  showRuler?: boolean
  scale?: number
  thick?: number
  width?: number
  height?: number
  canvasWidth?: number
  canvasHeight?: number
  palette?: PaletteType
  lines?: LineType
  isShowReferLine?: boolean
  snapThreshold?: number
  lockLine?: boolean
  selfHandle?: boolean
  zoomStep?: number
  minZoom?: number
  maxZoom?: number
  animationMode?: 'direct' | 'ease-out' | 'damped' | 'exponential'
  zoomMode?: ZoomMode
  enableAnimation?: boolean
  plugins?: SketchRulerPlugin[]
  autoCenter?: boolean
  paddingRatio?: number
  shadow?: ShadowType
  initialOffset?: { x: number; y: number }
  showMinorTicks?: boolean
  eyeIcon?: string
  closeEyeIcon?: string
  deleteLabel?: string
}

export interface ZoomChangeDetail {
  scale: number
  x: number
  y: number
}

export interface RulerWrapperProps {
  vertical: boolean
  width: number
  height: number
  thick: number
  scale: number
  offset: { x: number; y: number }
  lines: GuideLine[]
  palette: FinalPaletteType
  showReferLine: boolean
  shadowStart?: number
  shadowLength?: number
  canvasSize?: number
  showMinorTicks?: boolean
  canvasWidth?: number
  canvasHeight?: number
  deleteLabel?: string
  lockLine?: boolean
}

export interface LineProps {
  line: GuideLine
  scale: number
  offset: number
  palette: FinalPaletteType
  vertical: boolean
  canvasWidth: number
  canvasHeight: number
  width?: number
  height?: number
  thick?: number
  lockLine?: boolean
  deleteLabel?: string
  isInScale?: boolean
}

export interface LineUpdateEvent {
  id: string
  position: number
}

export interface SketchRulerMethods {
  engine: TransformEngine
  reset: () => void
  zoomIn: () => Promise<void>
  zoomOut: () => Promise<void>
  setTransform: (t: Partial<TransformState>) => void
  setZoomMode: (mode: ZoomMode) => void
  zoomToPreset: (preset: number) => Promise<void>
  /** AI+：获取插件清单（含 AI 元信息、钩子、工具与渲染器） */
  getPluginManifests: () => PluginManifest[]
  /** AI+：获取带 JSON Schema 的 AI 工具描述列表 */
  getAITools: () => AIToolDescriptor[]
  /** AI+：调用插件工具，返回统一结果对象 */
  invokeTool: (name: string, args?: Record<string, unknown>) => Promise<PluginToolResult>
  /** AI+：获取 AI 上下文 `{ plugins, tools, state }` */
  getAIContext: () => PluginAIContext
}

export interface MinimapProps {
  contentWidth: number
  contentHeight: number
  viewportX: number
  viewportY: number
  viewportWidth: number
  viewportHeight: number
  scale: number
  width?: number
  height?: number
  bgColor?: string
}

/** 风格相关映射类型（用于 Angular [style] 绑定） */
export type StyleMap = Record<string, string | number>

/** 标尺-画布-参考线跨层级状态共享上下文（通过 RULER_CONTEXT 注入） */
export interface SketchRulerContext {
  readonly scale: import('@angular/core').Signal<number>
  readonly offset: import('@angular/core').Signal<{ x: number; y: number }>
  readonly viewportSize: import('@angular/core').Signal<{ width: number; height: number }>
  readonly contentSize: import('@angular/core').Signal<{ width: number; height: number }>
  readonly lines: import('@angular/core').Signal<GuideLine[]>
  readonly snapConfig: import('@angular/core').Signal<SnapConfig>
  readonly palette: import('@angular/core').Signal<FinalPaletteType>
  readonly engine: TransformEngine | null
  readonly showRuler: import('@angular/core').Signal<boolean>
  readonly showReferLine: import('@angular/core').Signal<boolean>
}
