# angular-sketch-ruler 插件系统指南

> 本文件面向 AI Coding Agent，说明 `angular-sketch-ruler` 的插件系统架构、开发约定与使用方式。
>
> 本包仅发布构建产物与文档，源码未随包提供；需要查看源码请前往 https://github.com/kakajun/angular-sketch-ruler

---

## 包概述

`angular-sketch-ruler` 是 `@sketch-ruler/core` 的 **Angular 封装层**，负责：

- 将核心引擎（TransformEngine、PluginManager 等）接入 Angular 生命周期与 signals
- 提供独立组件 `<sketch-rule>`（`SketchRuleComponent`）与 `<sr-minimap>`（`MinimapComponent`）
- 封装返回 signals 的组合式函数（`useCanvasTransform`、`useInputManager` 等）
- 管理参考线渲染与交互
- **透传插件系统**：`[plugins]` 输入直接对接底层 `PluginManager`

### SketchRuler 关键 Inputs

| 属性 | 说明 | 默认值 |
| --- | --- | --- |
| `autoCenter` | 初始化时自动将画布居中 | `true` |
| `paddingRatio` | 自动居中时的边距比例（`0 ~ 0.5`），控制画布四周留白 | `0.2` |
| `initialOffset` | `autoCenter=false` 时使用的初始偏移 | `{ x:0, y:0 }` |
| `selfHandle` | 为 `true` 时组件不创建内置 `InputManager`，输入交互由业务自行处理 | `false` |

### Palette 默认值

| 属性                   | 默认值        |
| ---------------------- | ------------- |
| `bgColor`              | `#f6f7f9`     |
| `tickColor`            | `#BABBBC`     |
| `labelColor`           | `#7D8694`     |
| `guideLineColor`       | `#51d6a9`     |
| `guideLineLockedColor` | `#d4d7dc`     |
| `hoverBg`              | `transparent` |
| `hoverColor`           | `#000`        |
| `borderColor`          | `#eeeeef`     |
| `shadowColor`          | `#e9f7fe`     |
| `fontShadowColor`      | `#106ebe`     |
| `guideLineStyle`       | `'dashed'`    |

> `paddingRatio` 变更后会实时触发重新 fit 并更新画布位置（仅 `autoCenter=true` 时生效）。

---

## 插件系统架构

```
用户插件 (SketchRulerPlugin[])
       │
       ▼
<sketch-rule [plugins]="plugins" />
       │
       ▼
PluginManager (@sketch-ruler/core)
       │
       ├── 生命周期钩子分发
       ├── 渲染器注册 (registerRenderer，组件层尚未消费)
       └── API 注入 (getState / zoomBy / zoomTo / panBy / setTransform)
```

Angular 层在 `SketchRuleComponent` 内做三件事：

1. **`plugins` 输入变化时重新注册**（`pluginsEffect`）：

   ```ts
   effect(() => {
     const plugins = this.pluginsInput()
     if (plugins === this.lastPlugins) return
     this.lastPlugins = plugins
     this.pluginManager.clear()
     for (const plugin of plugins ?? []) {
       this.pluginManager.register(plugin)
     }
   })
   ```

2. **在核心操作前后调用 PluginManager 钩子**：
   - `zoomIn` / `zoomOut` / `zoomToPreset` → `beforeZoom` → 执行缩放 → `afterZoom`（`applyZoom`）
   - 内置 `InputManager`（`selfHandle=false`）通过 `zoomInterceptor` / `panInterceptor` 桥接：
     - 滚轮缩放 → `beforeZoom` → 缩放 → `afterZoom`
     - 空格 + 拖拽平移 → `beforePan` → 平移 → `afterPan`
   - 参考线创建/删除/移动 → `onLineCreate` / `onLineDelete` / `onLineMove`
   - `selfHandle=true` 时组件不创建 `InputManager`，业务若直接调用 `engine.zoomBy/panBy` 不会触发插件钩子（可用 `PluginManager` 或组件命令式 API）。

3. **注入 `PluginApi`**：
   ```ts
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
   ```

> 注意：外部直接修改 `[scale]` 输入（受控缩放）或直接调用组件 `setTransform` / `panBy` 目前不会触发 `beforeZoom` / `beforePan`。滚轮缩放和拖拽平移在 `selfHandle=false` 时已接入。

---

## 插件类型定义

全部来自 `@sketch-ruler/core`，Angular 层负责重导出：

```ts
// 从 angular-sketch-ruler 导入（推荐）
import type {
  SketchRulerPlugin,
  BeforeZoomContext,
  AfterZoomContext,
  BeforePanContext,
  AfterPanContext,
  OnSnapContext,
  OnLineContext,
  OnLineMoveContext,
  PluginApi,
  PluginContext,
  RulerRenderer,
  TickInfo,
  LabelInfo,
  RenderConfig,
  Point,
  SnapTarget
} from 'angular-sketch-ruler'
```

### SketchRulerPlugin 接口

```ts
interface SketchRulerPlugin {
  name: string
  version?: string
  /** 优先级，数字越大越先执行。默认 0 */
  priority?: number

  /** 缩放前拦截。调用 ctx.cancel() 可阻止缩放 */
  beforeZoom?: (ctx: BeforeZoomContext & PluginContext) => void | Promise<void>
  /** 缩放后通知 */
  afterZoom?: (ctx: AfterZoomContext & PluginContext) => void
  /** 平移前拦截。调用 ctx.cancel() 可阻止平移 */
  beforePan?: (ctx: BeforePanContext & PluginContext) => void | Promise<void>
  /** 平移后通知 */
  afterPan?: (ctx: AfterPanContext & PluginContext) => void

  /** 吸附发生时通知 */
  onSnap?: (ctx: OnSnapContext & PluginContext) => void

  /** 参考线事件 */
  onLineCreate?: (ctx: OnLineContext & PluginContext) => void
  onLineDelete?: (ctx: OnLineContext & PluginContext) => void
  onLineMove?: (ctx: OnLineMoveContext & PluginContext) => void

  /** 注册自定义渲染器 */
  registerRenderer?: () => { name: string; renderer: RulerRenderer }
}
```

### 上下文类型速查

| 上下文 | 字段 |
| --- | --- |
| `BeforeZoomContext` | `from: number`（旧缩放比）, `to: number`（新缩放比）, `center: Point`, `cancel: () => void` |
| `AfterZoomContext` | `from: number`, `to: number`, `center: Point` |
| `BeforePanContext` | `offset: Point`（当前偏移）, `delta: Point`（增量）, `cancel: () => void` |
| `AfterPanContext` | `offset: Point`, `delta: Point` |
| `OnSnapContext` | `line: GuideLine`, `targets: SnapTarget[]`, `applied: SnapTarget \| null` |
| `OnLineContext` | `line: GuideLine` |
| `OnLineMoveContext` | `line: GuideLine`, `from: number`, `to: number` |

### PluginApi（插件可操作的核心 API）

```ts
interface PluginApi {
  /** 获取当前状态（scale / offset / lines） */
  getState: () => { scale: number; offset: Point; lines: GuideLine[] }
  /** 相对缩放 */
  zoomBy: (dScale: number, originX: number, originY: number) => void
  /** 绝对缩放 */
  zoomTo: (scale: number, originX: number, originY: number) => void
  /** 相对平移 */
  panBy: (dx: number, dy: number) => void
  /** 直接设置变换 */
  setTransform: (t: { scale?: number; x?: number; y?: number }) => void
  /** 可选：新增参考线（Angular 层已桥接 handleAddLine） */
  addLine?: (line: Omit<GuideLine, 'id'>) => GuideLine | void
  /** 可选：移动参考线（Angular 层已桥接 handleUpdateLine） */
  updateLine?: (id: string, position: number) => GuideLine | void
  /** 可选：删除参考线（Angular 层已桥接 handleDeleteLine） */
  removeLine?: (id: string) => GuideLine | void
}
```

> 注意：`PluginApi` 的方法直接操作底层 `TransformEngine`。由于 `useCanvasTransform` 订阅了 `engine.onUpdate`，变换状态变化会同步到 Angular signals，进而触发界面更新与 `scaleChange` / `zoomChange` 输出；但这些操作不再经过 `beforeZoom` / `beforePan`，也不会触发对应钩子。`addLine` / `updateLine` / `removeLine` 会更新 Angular signals 并触发 `onLineCreate` / `onLineMove` / `onLineDelete` 与 `linesChange`。

---

## 插件 AI+ 工具协议

> 约定：所有插件（内置或业务自定义）都应声明 `description`，并尽可能提供 `ai` 元信息与 `tools`，使能力可被 AI 发现与调用。

插件可声明 `description`、`ai`、`tools`，工具通过 `defineTool` 定义并带参数 JSON Schema；对外以 `插件名.工具名` 限定名调用（唯一的不限定名也可解析）。调用前做参数校验，失败/异常统一返回 `PluginToolResult`，不向调用方抛错。

### 组件实例 AI 方法

| 方法 | 说明 |
| --- | --- |
| `getPluginManifests()` | 获取插件清单（`description` / `ai` / `hooks` / `renderer` / `tools`） |
| `getAITools()` | 获取带 JSON Schema 的 `AIToolDescriptor[]`，可映射到 function calling / MCP |
| `invokeTool(name, args?)` | 调用插件工具，返回 `{ ok: true, data }` 或 `{ ok: false, error: { code, message, issues? } }` |
| `getAIContext()` | 获取 `{ plugins, tools, state }` 完整 AI 上下文 |

```ts
import {
  SketchRuleComponent,
  createCoreToolsPlugin,
  defineTool,
  type SketchRulerPlugin
} from 'angular-sketch-ruler'

const plugins: SketchRulerPlugin[] = [
  // 内置 ruler.* 工具：get_state / zoom_by / zoom_to / pan_by / set_transform /
  // add_guide_line / update_guide_line / remove_guide_line
  createCoreToolsPlugin(),
  {
    name: 'demo-tools',
    description: '演示自定义 AI 工具',
    ai: { whenToUse: '当用户需要在指定位置创建参考线时' },
    tools: [
      defineTool<{ orientation: 'h' | 'v'; position: number }>({
        name: 'pin_guide',
        description: '在指定位置创建一条参考线',
        parameters: {
          type: 'object',
          properties: {
            orientation: { type: 'string', enum: ['h', 'v'] },
            position: { type: 'number' }
          },
          required: ['orientation', 'position'],
          additionalProperties: false
        },
        handler: (args, ctx) => ctx.api.addLine?.({ ...args, visible: true, locked: false })
      })
    ]
  }
]

const context = comp.getAIContext()
const tools = comp.getAITools()
const result = await comp.invokeTool('demo-tools.pin_guide', {
  orientation: 'v',
  position: 200
})
```

错误码：`TOOL_NOT_FOUND` / `AMBIGUOUS_TOOL` / `INVALID_ARGUMENTS` / `API_NOT_READY` / `HANDLER_ERROR`。

---

## definePlugin 辅助函数

Angular 层提供带类型推断的工厂函数包装器：

```ts
export function definePlugin<TOptions = void>(
  factory: (options: TOptions) => SketchRulerPlugin
): (options: TOptions) => SketchRulerPlugin
```

### 使用示例

```ts
import { Component } from '@angular/core'
import { SketchRuleComponent, definePlugin, type SketchRulerPlugin } from 'angular-sketch-ruler'

export const myPlugin = definePlugin((options: { threshold: number }) => {
  return {
    name: 'my-plugin',
    version: '1.0.0',
    priority: 10,

    beforeZoom(ctx) {
      if (ctx.to > options.threshold) {
        console.log('禁止放大超过阈值')
        ctx.cancel()
      }
    },

    afterZoom(ctx) {
      console.log(`缩放完成：${ctx.from} → ${ctx.to}`)
      const state = ctx.api.getState()
      console.log('当前偏移：', state.offset)
    },

    onLineCreate(ctx) {
      console.log('创建参考线：', ctx.line)
    }
  }
})

@Component({
  selector: 'app-demo',
  standalone: true,
  imports: [SketchRuleComponent],
  template: `<sketch-rule [width]="800" [height]="500" [plugins]="plugins" />`
})
export class DemoComponent {
  // 保持数组引用稳定；不要把 myPlugin() 写在模板或 getter 里导致每次变更检测重新创建
  readonly plugins: SketchRulerPlugin[] = [myPlugin({ threshold: 3 })]
}
```

---

## 自定义渲染器（RulerRenderer）

> ⚠️ 当前 `<sketch-rule>` 组件尚未消费 `PluginManager` 的渲染器：`RulerWrapper` 固定使用 `Canvas2DRenderer`，通过 `registerRenderer` 注册的渲染器**不会生效**。以下内容仅描述 `@sketch-ruler/core` 的能力，接入渲染器前需先在 Angular 层实现消费逻辑。

```ts
import type { RulerRenderer } from 'angular-sketch-ruler'

const customRenderer: RulerRenderer = {
  renderTicks(ctx, ticks, config) {
    for (const tick of ticks) {
      ctx.beginPath()
      ctx.moveTo(tick.position, 0)
      ctx.lineTo(tick.position, tick.isMajor ? config.thick : config.thick / 2)
      ctx.strokeStyle = config.palette.tickColor
      ctx.stroke()
    }
  },
  renderLabels(ctx, labels, config) {
    ctx.fillStyle = config.palette.labelColor
    ctx.font = '10px sans-serif'
    for (const label of labels) {
      ctx.fillText(label.text, label.x, label.y)
    }
  }
}

export const rendererPlugin = definePlugin(() => ({
  name: 'custom-renderer',
  registerRenderer: () => ({ name: 'custom', renderer: customRenderer })
}))
```

---

## 生命周期触发时机

| 钩子 | 触发时机 | 是否可拦截 |
| --- | --- | --- |
| `beforeZoom` | `zoomIn` / `zoomOut` / `zoomToPreset`，以及内置滚轮缩放（`selfHandle=false`） | ✅ 调用 `cancel()` |
| `afterZoom` | 缩放完成后（同上） | ❌ |
| `beforePan` | 内置空格 + 拖拽平移（`selfHandle=false`） | ✅ 调用 `cancel()` |
| `afterPan` | 平移完成后（同上） | ❌ |
| `onSnap` | 组件层未接入，不会触发 | ❌ |
| `onLineCreate` | 用户从标尺拖拽创建参考线后（或调用 `handleAddLine`） | ❌ |
| `onLineDelete` | 用户删除参考线（拖出画布/拖回标尺释放）后（或调用 `handleDeleteLine`） | ❌ |
| `onLineMove` | 用户拖拽移动参考线后（或调用 `handleUpdateLine`） | ❌ |

---

## 注意事项

1. **plugins 引用稳定性**：`pluginsEffect` 通过引用比较 `plugins` 数组，引用不变时不会重复注册。请将插件数组定义为组件字段或 `computed` 缓存，不要在模板表达式 / getter 中每次创建新数组。

2. **异步钩子**：`beforeZoom` 和 `beforePan` 支持 `async`，`PluginManager` 会按优先级顺序 `await` 每个插件。一旦有插件调用 `cancel()`，后续插件不再执行，操作被拦截。

3. **错误隔离**：所有钩子调用均被 `try/catch` 包裹，单个插件抛错不会影响其他插件或核心流程。

4. **优先级**：`priority` 数字越大越先执行。多个插件拦截同一操作时，高优先级插件先获得 `cancel()` 权限。

5. **PluginApi 的局限性**：`PluginApi` 提供底层引擎的直接操作接口，会同步 Angular signals 并触发 `zoomChange` 等输出，但不会触发 `beforeZoom` / `beforePan`，也不会改变外部受控的 `[scale]` 输入值（受控场景由业务根据输出事件自行同步）。

6. **不要直接操作 DOM**：插件应通过 `PluginApi` 与引擎交互，不要直接修改标尺或画布的 DOM 元素。

---

## 相关外部文档

- `@sketch-ruler/core` 的插件系统实现与类型定义不在 npm 包内提供源码（其包仅发布 `lib` 与 `AGENTS.md`）；需要查看源码请前往 https://github.com/kakajun/vue3-sketch-ruler
