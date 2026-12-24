// 组件
export {
  SketchRuleComponent,
  SketchRuleComponent as SketchRule
} from './components/sketch-rule/sketch-rule.component'
export {
  MinimapComponent,
  MinimapComponent as Minimap
} from './components/minimap/minimap.component'

// Angular 层类型
export type {
  PaletteType,
  FinalPaletteType,
  ShadowType,
  LineType,
  SketchRulerProps,
  ZoomChangeDetail,
  RulerWrapperProps,
  LineProps,
  LineUpdateEvent,
  SketchRulerMethods,
  MinimapProps,
  StyleMap,
  SketchRulerContext
} from './types'

// 核心类型重新导出
export type {
  GuideLine,
  ZoomMode,
  SketchRulerPlugin,
  RulerRenderer,
  TransformState,
  TransformEngineOptions,
  ScaleMark,
  TickConfig,
  RulerPalette,
  SnapConfig,
  RulerState,
  RulerAction,
  CanvasConfig,
  CanvasState,
  CanvasTemplate,
  Point,
  Rect,
  SnapResult,
  SnapRule,
  SnapTarget,
  SnapContext,
  PluginApi,
  PluginContext,
  BeforeZoomContext,
  AfterZoomContext,
  BeforePanContext,
  AfterPanContext,
  OnSnapContext,
  OnLineContext,
  OnLineMoveContext,
  TickInfo,
  LabelInfo,
  RenderConfig,
  PluginStateSnapshot,
  JSONSchemaType,
  JSONSchema,
  PluginToolExample,
  PluginToolContext,
  PluginToolDefinition,
  PluginAIMetadata,
  AIToolDescriptor,
  PluginManifest,
  PluginToolErrorCode,
  PluginToolValidationIssue,
  PluginToolError,
  PluginToolResult,
  PluginAIContext
} from '@sketch-ruler/core'

// 核心 API 重新导出（保持与 Vue / React 版本对齐）
export {
  TransformEngine,
  produceState,
  createDefaultState,
  PluginManager,
  CanvasManager,
  BUILTIN_TEMPLATES,
  getTickConfig,
  applyHysteresis,
  SnapEngine,
  MinimapEngine,
  computeScaleMarks,
  fitRect,
  getZoomOrigin,
  importLines,
  exportLines,
  generateLineId
} from '@sketch-ruler/core'
export { InputManager, Canvas2DRenderer } from '@sketch-ruler/canvas'

// 组合式函数（Angular 信号版本）
export {
  useCanvasTransform,
  useInputManager,
  useRulerScale,
  useGuideLines,
  lineTypeToGuideLines,
  guideLinesToLineType,
  useSketchRuler,
  useSnapDetection,
  useRulerSnap
} from './composables'
export type {
  CanvasTransformOptions,
  UseCanvasTransformReturn,
  RulerScaleResult,
  GuideLineCallbacks,
  UseGuideLinesReturn,
  UseInputManagerReturn,
  SnapOptions,
  UseSnapDetectionReturn,
  RulerSnapOptions,
  UseSketchRulerOptions,
  MaybeSignal
} from './composables'

// 插件
export {
  definePlugin,
  defineTool,
  createCoreToolsPlugin,
  CORE_TOOLS_PLUGIN_NAME
} from './plugins'

// 上下文注入令牌
export { RULER_CONTEXT } from './state/ruler-context'
