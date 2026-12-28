# angular-sketch-ruler

> 是一个基于 Angular + TypeScript 的标尺组件库，由 [vue3-sketch-ruler](https://github.com/kakajun/vue3-sketch-ruler) 翻译而来，与 Vue / React 版本共用 `@sketch-ruler/core` 与 `@sketch-ruler/canvas` 底层引擎。适用于低代码平台、大屏可视化、做图工具等场景，提供类似 Photoshop 的缩放、平移与标尺辅助线体验。

[![](https://img.shields.io/npm/v/angular-sketch-ruler.svg)](https://www.npmjs.com/package/angular-sketch-ruler) [![build status](https://github.com/kakajun/angular-sketch-ruler/actions/workflows/gh-pages.yml/badge.svg?branch=main)](https://github.com/kakajun/angular-sketch-ruler/actions/workflows/gh-pages.yml)

<div align=center>
<img src="https://raw.githubusercontent.com/kakajun/angular-sketch-ruler/main/packages/docs/public/logo.png" width="392" height="300">
</div>

## 🚀 Features

- 🅰️ Angular 19+（Signal Inputs / Outputs、Standalone Components），完全基于 TypeScript
- 🎯 内置 TransformEngine 变换引擎，零外部 panzoom 依赖
- 🖱️ 多种缩放模式：鼠标中心、视口中心、内容中心
- 📐 可配置参考线（拖拽创建、刻度吸附、锁定、可视切换）
- 🗺️ 内置 Minimap 缩略图导航（支持拖拽视口、点击跳转）
- 🔌 插件系统（缩放、平移与参考线生命周期钩子）
- 🎨 动画支持：`ease-out` / `damped` / `exponential` / `direct`
- 📦 标尺 / 画布 / 参考线解耦，通过内容投影与 `slot="toolbar"` 插槽专注业务
- 🧩 提供与 Vue / React 版本对齐的组合式函数（返回 Angular signals）与 `RULER_CONTEXT` 注入令牌

## 🦄 Demo

案例浏览: [https://kakajun.github.io/angular-sketch-ruler](https://kakajun.github.io/angular-sketch-ruler)

示例站内置 4 个示例：

- 基础示例：标尺、参考线、阴影区域、工具栏插槽
- 综合示例：缩放模式 / 动画模式 / 插件 / Minimap / 步长与滑杆
- 自定义交互（`selfHandle`）：自行监听滚轮缩放与拖拽平移
- 多实例 / 多画布：`CanvasManager` 管理多画布状态

## 安装

```bash
npm install --save angular-sketch-ruler

# 或
yarn add angular-sketch-ruler

# 或
pnpm add angular-sketch-ruler
```

`@sketch-ruler/core` 与 `@sketch-ruler/canvas` 已作为依赖自动安装；Angular 侧对 peerDependencies 的要求为 `@angular/core >= 19.0.0`、`@angular/common >= 19.0.0`。

## 引入方式

组件为 standalone 组件，直接 `imports` 即可；组件样式以内联方式随库打包（`ViewEncapsulation.None`），无需单独引入 CSS 文件。

```ts
import { SketchRuleComponent, MinimapComponent } from 'angular-sketch-ruler'
import type { SketchRulerProps, SketchRulerMethods, PaletteType } from 'angular-sketch-ruler'

@Component({
  standalone: true,
  imports: [SketchRuleComponent, MinimapComponent],
  template: `...`
})
export class DemoComponent {}
```

也提供别名导出 `SketchRule`（等价于 `SketchRuleComponent`）与 `Minimap`（等价于 `MinimapComponent`）。

## 使用

### 基础用法

```ts
import { Component, signal, viewChild } from '@angular/core'
import { SketchRuleComponent, type LineType, type ZoomChangeDetail } from 'angular-sketch-ruler'

@Component({
  selector: 'app-basic',
  standalone: true,
  imports: [SketchRuleComponent],
  template: `
    <div [style.width.px]="width" [style.height.px]="height">
      <sketch-rule
        #ruler
        [width]="width"
        [height]="height"
        [canvasWidth]="canvasWidth"
        [canvasHeight]="canvasHeight"
        [thick]="20"
        [scale]="scale()"
        [lines]="lines()"
        [isShowReferLine]="true"
        [enableAnimation]="true"
        [animationMode]="'ease-out'"
        (scaleChange)="scale.set($event)"
        (zoomChange)="onZoomChange($event)"
        (linesChange)="lines.set($event)"
      >
        <div class="page" [style.width.px]="canvasWidth" [style.height.px]="canvasHeight">
          <!-- 业务画布内容 -->
        </div>

        <div slot="toolbar" class="btns">
          <button type="button" (click)="ruler.reset()">还原</button>
          <button type="button" (click)="ruler.zoomIn()">放大</button>
          <button type="button" (click)="ruler.zoomOut()">缩小</button>
          <button type="button" (click)="ruler.zoomToPreset(1)">100%</button>
          <span>{{ (scale() * 100).toFixed(0) }}%</span>
        </div>
      </sketch-rule>
    </div>
  `
})
export class BasicComponent {
  readonly width = 1120
  readonly height = 600
  readonly canvasWidth = 1000
  readonly canvasHeight = 500

  readonly scale = signal(1)
  readonly lines = signal<LineType>({ h: [0, 250], v: [0, 500] })

  private readonly ruler = viewChild<SketchRuleComponent>('ruler')

  onZoomChange(detail: ZoomChangeDetail): void {
    this.scale.set(detail.scale)
    console.log('offset', detail.x, detail.y)
  }
}
```

> 模板引用也可以通过 `exportAs` 使用：`<sketch-rule #ruler="sketchRule">`。 `scale`、`offset`、`zoomMode` 等状态以 signals 形式暴露在组件实例上，业务组件也可直接读取 `ruler()?.scale()`。

### 配合 Minimap

```ts
import { Component, signal } from '@angular/core'
import { MinimapComponent, SketchRuleComponent, type ZoomChangeDetail } from 'angular-sketch-ruler'

@Component({
  standalone: true,
  imports: [SketchRuleComponent, MinimapComponent],
  template: `
    <sketch-rule
      #ruler
      [width]="width"
      [height]="height"
      [canvasWidth]="canvasWidth"
      [canvasHeight]="canvasHeight"
      [scale]="scale()"
      (zoomChange)="onZoomChange($event)"
    >
      <div data-type="page">...</div>
    </sketch-rule>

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
      (navigate)="onNavigate($event)"
      (dragStart)="onDragStart()"
      (dragEnd)="onDragEnd()"
    />
  `
})
export class DemoComponent {
  readonly width = 1120
  readonly height = 600
  readonly canvasWidth = 1000
  readonly canvasHeight = 500

  readonly scale = signal(1)
  readonly offset = signal({ x: 0, y: 0 })

  onZoomChange(detail: ZoomChangeDetail): void {
    this.scale.set(detail.scale)
    this.offset.set({ x: detail.x, y: detail.y })
  }

  onNavigate(pos: { x: number; y: number }): void {
    // 通过 viewChild 获取组件实例后：ruler.setTransform({ x: pos.x, y: pos.y })
  }
}
```

### 插件系统

```ts
import { Component } from '@angular/core'
import { SketchRuleComponent, definePlugin, type SketchRulerPlugin } from 'angular-sketch-ruler'

const myPlugin = definePlugin(() => ({
  name: 'demo-logger',
  priority: 10,
  beforeZoom(ctx) {
    if (ctx.to > 3) ctx.cancel()
  },
  afterZoom(ctx) {
    console.log('zoom', ctx.from, '→', ctx.to)
  },
  beforePan(ctx) {
    if (ctx.offset.x > 500) ctx.cancel()
  },
  onLineCreate: (ctx) => console.log('line created', ctx.line.id),
  onLineMove: (ctx) => console.log('line moved', ctx.from, '→', ctx.to),
  onLineDelete: (ctx) => console.log('line deleted', ctx.line.id)
}))

@Component({
  standalone: true,
  imports: [SketchRuleComponent],
  template: `<sketch-rule [plugins]="plugins" ... />`
})
export class AppComponent {
  // 插件数组保持引用稳定，避免在模板/变更检测中反复创建
  readonly plugins: SketchRulerPlugin[] = [myPlugin()]
}
```

组件层支持以下插件钩子：

- `beforeZoom` / `afterZoom`：命令式缩放 API（`zoomIn` / `zoomOut` / `zoomToPreset`）与滚轮缩放（`InputManager` 的 `zoomInterceptor` 已桥接）都会触发。
- `beforePan` / `afterPan`：空格 + 拖拽平移（`InputManager` 的 `panInterceptor` 已桥接）会触发。
- `onLineCreate` / `onLineDelete` / `onLineMove`：参考线创建、删除、移动时触发。
- `onSnap`：组件层尚未接入，不会触发。
- `registerRenderer`：底层 `PluginManager` 会登记渲染器，但组件目前固定使用 `Canvas2DRenderer`，注册的自定义渲染器不会生效。

> 说明：外部直接修改 `[scale]`（或调用 `setTransform` / `panBy`）不会触发 `beforeZoom` / `beforePan`。详见 `packages/sketch-ruler/AGENTS.md`。

#### 插件 AI+ 工具能力

插件除生命周期钩子外，还可以声明 `description`、`ai` 与 `tools`，把能力以带 JSON Schema 的工具形式暴露给 AI Agent / MCP 桥接层。组件实例提供 `getPluginManifests()` / `getAITools()` / `invokeTool(name, args?)` / `getAIContext()`。

```ts
import {
  SketchRuleComponent,
  createCoreToolsPlugin,
  defineTool
} from 'angular-sketch-ruler'
import type { SketchRulerPlugin } from 'angular-sketch-ruler'

const plugins: SketchRulerPlugin[] = [
  // 内置标尺控制工具：ruler.get_state / zoom_by / zoom_to / pan_by /
  // set_transform / add_guide_line / update_guide_line / remove_guide_line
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

// 通过 viewChild(SketchRuleComponent) 或模板引用获取组件实例
const context = ruler.getAIContext() // { plugins, tools, state }
const tools = ruler.getAITools() // AIToolDescriptor[]，可映射到 function calling / MCP
const result = await ruler.invokeTool('demo-tools.pin_guide', {
  orientation: 'v',
  position: 200
})
// => { ok: true, tool: 'demo-tools.pin_guide', plugin: 'demo-tools', data: ... }
```

失败结果形如 `{ ok: false, error: { code, message, issues? } }`，`code` 取值：`TOOL_NOT_FOUND` / `AMBIGUOUS_TOOL` / `INVALID_ARGUMENTS` / `API_NOT_READY` / `HANDLER_ERROR`。

### 组合式函数（Signals）

如果你需要更底层的控制能力，可以直接使用提供的组合式函数：

```ts
import {
  useSketchRuler,
  useCanvasTransform,
  useGuideLines,
  useInputManager,
  useRulerScale,
  useSnapDetection,
  useRulerSnap,
  lineTypeToGuideLines,
  guideLinesToLineType
} from 'angular-sketch-ruler'
```

这些函数返回 Angular signals（如 `useCanvasTransform` 返回 `{ scale, offset, engine, setTransform, panBy, zoomBy, zoomTo, reset, destroy }`），需在注入上下文中调用以支持自动清理；`useInputManager` / `useCanvasTransform` 在非注入上下文中也可降级手动管理。

> `useSnapDetection` 是独立的吸附组合函数（基于 `SnapEngine`，默认阈值 `5`），`<sketch-rule>` 组件内部并未使用它；组件内参考线创建/拖动时吸附到主刻度，阈值为屏幕 `10px`（`10 / scale`），不可配置。

### 内容投影与 RULER_CONTEXT

- 投影到 `<sketch-rule>` 的默认内容会渲染在 `.canvasedit` 画布内，随 `scale` / `offset` 一起变换。
- 带 `slot="toolbar"` 属性的元素会被投影到顶部工具栏（`.sketch-ruler-toolbar`）。
- 组件通过 `providers` 提供注入令牌 `RULER_CONTEXT`（`InjectionToken<SketchRulerContext>`），投影进来的业务子组件可直接 `inject(RULER_CONTEXT)` 读取 `scale` / `offset` / `lines` / `palette` / `engine` / `showReferLine` 等响应式状态：

```ts
import { Component, inject } from '@angular/core'
import { RULER_CONTEXT } from 'angular-sketch-ruler'

@Component({
  selector: 'app-canvas-overlay',
  standalone: true,
  template: `<div>当前缩放：{{ ctx.scale() }}</div>`
})
export class CanvasOverlayComponent {
  readonly ctx = inject(RULER_CONTEXT)
}
```

## API

### Inputs

所有输入均为 Angular Signal Inputs，属性名通过 alias 与 Vue / React 版本的 props 保持一致。

| 属性 | 描述 | 类型 | 默认值 |
| --- | --- | --- | --- |
| width | 容器宽度 | `number` | `1400` |
| height | 容器高度 | `number` | `800` |
| canvasWidth | 画布宽度 | `number` | `700` |
| canvasHeight | 画布高度 | `number` | `700` |
| thick | 标尺厚度 | `number` | `16` |
| scale | 缩放值（受控属性）；`autoCenter=true` 时初始值会被适配计算覆盖 | `number` | `1` |
| showRuler | 是否显示标尺 | `boolean` | `true` |
| isShowReferLine | 是否显示参考线（支持 `[(isShowReferLine)]`） | `boolean` | `true` |
| lines | 初始化参考线 | `{ h: number[]; v: number[] }` | `{ h: [], v: [] }` |
| palette | 标尺样式配置 | `PaletteType` | `{}` |
| shadow | 阴影高亮区域 | `{ x, y, width, height }` | `{ x:0, y:0, width:0, height:0 }` |
| zoomMode | 缩放原点模式 | `'pointer' \| 'viewport-center' \| 'content-center'` | `'pointer'` |
| zoomStep | 缩放步长 | `number` | `0.25` |
| minZoom | 最小缩放 | `number` | `0.1` |
| maxZoom | 最大缩放 | `number` | `10` |
| enableAnimation | 是否启用动画 | `boolean` | `false` |
| animationMode | 动画模式 | `'direct' \| 'ease-out' \| 'damped' \| 'exponential'` | `'ease-out'` |
| autoCenter | 初始化自动居中（按 `paddingRatio` 适配画布） | `boolean` | `true` |
| paddingRatio | 自动居中边距比（建议范围 `0~0.5`，代码不做范围限制） | `number` | `0.2` |
| initialOffset | 初始偏移（autoCenter=false 时生效） | `{ x: number; y: number }` | `{ x:0, y:0 }` |
| lockLine | 是否锁定参考线 | `boolean` | `false` |
| selfHandle | 自行处理输入事件 | `boolean` | `false` |
| plugins | 插件列表 | `SketchRulerPlugin[]` | `[]` |
| snapThreshold | 吸附阈值（通过 `RULER_CONTEXT.snapConfig` 暴露给子组件） | `number` | `5` |
| showMinorTicks | 是否显示次刻度 | `boolean` | `false` |
| eyeIcon | 左上角睁眼图标 Base64 | `string` | — |
| closeEyeIcon | 左上角闭眼图标 Base64 | `string` | — |
| deleteLabel | 删除参考线提示文字 | `string` | `'放开删除'` |

### Outputs

| 回调 | 描述 | 参数 |
| --- | --- | --- |
| `scaleChange` | 缩放或偏移变化时上报当前 scale（可配合 `[(scale)]`） | `number` |
| `offsetChange` | 偏移变化时上报 | `{ x: number; y: number }` |
| `zoomChange` | 缩放/平移变化时上报 `{ scale, x, y }` | `ZoomChangeDetail` |
| `linesChange` | 参考线变化（支持 `[lines]` + `(linesChange)` 双向同步） | `{ h: number[]; v: number[] }` |
| `cornerClick` | 左上角眼睛按钮点击 | `boolean`（切换后的 `showReferLine`） |
| `isShowReferLineChange` | 参考线显隐变化（支持 `[(isShowReferLine)]`） | `boolean` |

### 组件实例成员

通过 `viewChild(SketchRuleComponent)` 或模板引用获取组件实例，可访问：

| 成员 | 描述 |
| --- | --- |
| `engine`（getter） | TransformEngine 实例 |
| `scale()` / `offset()` / `zoomMode()` / `palette()` / `lines()` / `showReferLine()` | 当前响应式状态（signals） |
| `setTransform({ x?, y?, scale? })` | 设置变换状态 |
| `zoomIn()` | 放大（返回 Promise，应用 `beforeZoom` 拦截） |
| `zoomOut()` | 缩小（同上） |
| `reset()` | 重置到初始状态 |
| `zoomToPreset(scale)` | 缩放到预设比例（返回 Promise，应用 `beforeZoom` 拦截） |
| `setZoomMode(mode)` | 设置缩放模式（同步到 InputManager） |
| `panBy(dx, dy)` | 相对平移 |
| `toggleReferLine()` | 切换参考线显隐 |
| `handleAddLine(line)` / `handleUpdateLine(id, pos)` / `handleDeleteLine(id)` | 参考线 CRUD（会触发插件钩子并发射 `linesChange`） |
| `getPluginManifests()` | 获取插件清单（含 AI 元信息、钩子、工具与渲染器） |
| `getAITools()` | 获取带 JSON Schema 的 AI 工具描述列表 |
| `invokeTool(name, args?)` | 调用插件工具，返回 `PluginToolResult` |
| `getAIContext()` | 获取 AI 上下文 `{ plugins, tools, state }` |
| `getPalette()` | 读取合并默认值后的调色板 |

### Palette

| 属性                 | 描述           | 默认值        |
| -------------------- | -------------- | ------------- |
| bgColor              | 画布背景       | `#f6f7f9`     |
| tickColor            | 刻度颜色       | `#BABBBC`     |
| labelColor           | 刻度标签颜色   | `#7D8694`     |
| guideLineColor       | 参考线颜色     | `#51d6a9`     |
| guideLineLockedColor | 锁定参考线颜色 | `#d4d7dc`     |
| hoverBg              | 标签背景色     | `transparent` |
| hoverColor           | 标签文字色     | `#000`        |
| borderColor          | 尺子边框颜色   | `#eeeeef`     |
| shadowColor          | 阴影背景色     | `#e9f7fe`     |
| fontShadowColor      | 阴影字体颜色   | `#106ebe`     |
| guideLineStyle       | 参考线样式     | `'dashed'`    |

## Minimap API

组件选择器为 `sr-minimap`（导出 `MinimapComponent` / 别名 `Minimap`）。

| 属性           | 描述                | 类型     | 默认值 |
| -------------- | ------------------- | -------- | ------ |
| contentWidth   | 内容宽度（必填）    | `number` | —      |
| contentHeight  | 内容高度（必填）    | `number` | —      |
| viewportX      | 视口 X 偏移（必填） | `number` | —      |
| viewportY      | 视口 Y 偏移（必填） | `number` | —      |
| viewportWidth  | 视口宽度（必填）    | `number` | —      |
| viewportHeight | 视口高度（必填）    | `number` | —      |
| scale          | 缩放比例（必填）    | `number` | —      |
| width          | 缩略图宽度          | `number` | `200`  |
| height         | 缩略图高度          | `number` | `150`  |
| bgColor        | 缩略图背景色        | `string` | `#fff` |

| 事件        | 描述           | 参数                       |
| ----------- | -------------- | -------------------------- |
| `navigate`  | 导航到指定位置 | `{ x: number; y: number }` |
| `dragStart` | 开始拖拽       | —                          |
| `dragEnd`   | 结束拖拽       | —                          |

## 与 Vue / React 版本的差异

- 组件以 Angular **standalone 组件 + signal inputs/outputs** 实现，事件命名改为 Angular 风格：`scaleChange`、`offsetChange`、`zoomChange`、`linesChange`、`cornerClick`、`isShowReferLineChange`；Minimap 事件为 `navigate`、`dragStart`、`dragEnd`。
- 插槽改用 Angular 内容投影：默认内容进入画布，带 `slot="toolbar"` 的元素进入工具栏；不再有函数式 children。
- Hooks 对应为返回 signals 的组合式函数（`useCanvasTransform`、`useGuideLines` 等），保持 `use*` 命名便于对照。
- 组件通过 `RULER_CONTEXT` 注入令牌向投影子组件共享标尺状态，这是 Angular 版本额外的能力。
- 其余底层能力（TransformEngine、PluginManager、SnapEngine、CanvasManager、MinimapEngine、刻度计算、动画模式等）与 Vue / React 版本共用同一套 `@sketch-ruler/core` / `@sketch-ruler/canvas`。

## 开发

```bash
# 安装依赖
pnpm install

# 开发模式（先构建组件库，再启动文档站点 http://localhost:5274）
pnpm dev

# 构建组件库（输出到 packages/sketch-ruler/lib）
pnpm build

# 构建文档站点（组件库 + docs，输出到 dist/docs）
pnpm build:demo

# 运行测试（Angular unit-test builder + Vitest + jsdom）
pnpm test

# 格式化与检查
pnpm fmt
pnpm fmt:check
pnpm lint:check
```

## 🌈 应用案例

> 如果你正在使用 `angular-sketch-ruler`，欢迎提交 PR 添加你的项目！

### QQ 技术交流群

<a target="_blank" href="https://qm.qq.com/cgi-bin/qm/qr?k=oqnBX-qn7gkWsdfYQdvNCzYbkeNknuOc&jump_from=webapi&authKey=4YXd2jvmWYU0cN8zUky5DoCD6kz+fjUyWv782GLUjDEIHctXYviSXD/pbqxm/ZDD"><img border="0" src="https://raw.githubusercontent.com/kakajun/vue3-sketch-ruler/master/packages/docs/src/assets/group.png" alt="angular-sketch-ruler" title="点击这里加入QQ群640166628"></a>

<div align=center>
<img src="https://raw.githubusercontent.com/kakajun/vue3-sketch-ruler/master/packages/docs/src/assets/qq.png" width="243" height="287">
</div>

## 最后

这是个开源业余做的功能，欢迎加强该插件的小伙伴加入。如果 `angular-sketch-ruler` 对您有帮助，请给个 star，您的鼓励是我最大的动力。

## 引用

- Vue3 版本：[vue3-sketch-ruler](https://github.com/kakajun/vue3-sketch-ruler)
- React 版本：[react-sketch-ruler](https://github.com/kakajun/react-sketch-ruler)
- Vue2 版本：[vue-sketch-ruler](https://github.com/chuxiaoguo/vue-sketch-ruler.git)
