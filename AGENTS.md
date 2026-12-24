# AGENTS.md

> 本文件面向 AI 编程助手。如果你正在阅读此文件，说明你需要在不了解项目背景的情况下快速上手 `angular-sketch-ruler`。以下内容全部基于项目实际代码与配置，请勿凭假设推断。

---

## 项目概述

`angular-sketch-ruler` 是一个基于 **Angular + TypeScript** 的标尺组件库，由 `vue3-sketch-ruler` 迁移而来，与 Vue / React 版本共用底层包 `@sketch-ruler/core` 和 `@sketch-ruler/canvas`。适用于低代码平台、大屏可视化、做图工具等场景，提供类似 Photoshop 的缩放、平移与标尺辅助线体验。

- **版本**：`3.3.1`
- **协议**：MIT
- **仓库地址**：https://github.com/kakajun/angular-sketch-ruler
- **线上 Demo**：https://kakajun.github.io/angular-sketch-ruler

项目采用 **pnpm workspace** 管理的单体仓库（monorepo）：

| 包路径                            | 说明                                                  |
| --------------------------------- | ----------------------------------------------------- |
| `packages/sketch-ruler`           | 组件库本体，发布到 npm（包名 `angular-sketch-ruler`） |
| `packages/sketch-ruler/AGENTS.md` | 插件系统详细指南（面向 AI 助手）                      |
| `packages/docs`                   | 文档与示例站点，部署到 GitHub Pages                   |

---

## 技术栈与运行时架构

### 核心依赖

- **Angular**：Peer dependency，`@angular/core` / `@angular/common` >= 19（工作区使用 Angular 22.3.x，standalone 组件、signal inputs/outputs）
- **底层引擎**：`@sketch-ruler/core`（TransformEngine、PluginManager、MinimapEngine、CanvasManager、SnapEngine 等）、`@sketch-ruler/canvas`（InputManager、Canvas2DRenderer）
- **构建工具**：Angular CLI + `@angular/build:library`（库）与 `@angular/build:application`（docs）
- **测试**：`@angular/build:unit-test` + Vitest + jsdom
- **格式化**：`oxfmt`
- **静态检查**：`oxlint`
- **包管理**：pnpm（`pnpm-workspace.yaml` 定义 `packages/*`）

### 构建产物（`packages/sketch-ruler/lib`）

由 `@angular/build:library` 生成（`packages/sketch-ruler/lib/package.json` 为 ng-packagr 生成的发布用清单）：

- `lib/fesm2022/angular-sketch-ruler.mjs` — ESM 产物（含组件样式）
- `lib/types/angular-sketch-ruler.d.ts` — 类型声明
- `lib/package.json` — 发布入口与依赖声明
- `lib/LICENSE`

> `packages/sketch-ruler/package.json` 中的 `exports` 指向 `./src/public-api.ts`，这是 Angular library builder 的要求；真正发布的是 `lib/` 目录，`pnpm release` 会从 `lib/` 执行 `npm publish`。

### 运行时架构要点

- **TransformEngine**：内置变换引擎，负责缩放/平移状态管理，零外部 panzoom 依赖。
- **InputManager**：来自 `@sketch-ruler/canvas`，封装鼠标/触摸/滚轮事件；组件在 `inputEffect` 中创建并绑定到 `.canvasedit`，`onCleanup` 时销毁。
- **PluginManager**：来自 `@sketch-ruler/core`，组件内部创建，`plugins` 输入变化时 `clear()` 后重新注册；通过 `setApi` 注入 `getState / zoomBy / zoomTo / panBy / setTransform`。
- **插件桥接**：`InputManager` 的 `zoomInterceptor` / `panInterceptor` 已接入 `PluginManager` 的 `beforeZoom` / `afterZoom` / `beforePan` / `afterPan`；`zoomIn / zoomOut / zoomToPreset` 也走 `beforeZoom` → 执行 → `afterZoom`。
- **缩放原点计算**：`zoomMode`（`pointer` / `viewport-center` / `content-center`）统一由 `@sketch-ruler/core` 的 `getZoomOrigin()` 计算。
- **缩放回声抑制**：组件上报 `scaleChange` 时记录 `reportedScales` 滑动窗口；外部把上报值回传给 `[scale]` 时会被识别为回声并忽略，避免循环。
- **插槽机制**：`<ng-content select="[slot=toolbar]" />` 投影到工具栏 `.sketch-ruler-toolbar`；默认 `<ng-content />` 投影到 `.canvasedit` 画布。
- **RULER_CONTEXT**：`SketchRuleComponent` 通过 `providers` 提供 `RULER_CONTEXT`（`InjectionToken<SketchRulerContext>`），投影子组件可 `inject(RULER_CONTEXT)` 读取响应式状态。
- **参考线合并**：外部 `[lines]` 通过 `mergeGuideLines` 按 position 合并，复用旧线 id / locked / visible，保持身份稳定。
- **多实例**：每个 `SketchRuleComponent` 实例拥有独立的 `TransformEngine`、`PluginManager` 与 `InputManager`。
- **绘制合批**：`RulerWrapperComponent` 使用 rAF 合并重绘；环境无 rAF 时同步绘制。

---

## 仓库结构与模块划分

```
angular-sketch-ruler
├── packages/
│   ├── sketch-ruler/                  # 组件库
│   │   ├── src/
│   │   │   ├── public-api.ts          # 入口：导出组件、类型、core API、composables、插件工具、RULER_CONTEXT
│   │   │   ├── types.ts               # Angular 层 Props / Methods / Palette / Context 类型
│   │   │   ├── utils.ts               # snapToTick、isOutOfCanvas、splitGuideLines、mergeGuideLines 等
│   │   │   ├── components/
│   │   │   │   ├── sketch-rule/       # SketchRuleComponent（selector: sketch-rule，exportAs: sketchRule）
│   │   │   │   ├── ruler-wrapper/     # RulerWrapperComponent（横/纵标尺 Canvas + 拖拽创建预览线）
│   │   │   │   ├── ruler-line/        # RulerLineComponent（单条参考线渲染与交互）
│   │   │   │   └── minimap/           # MinimapComponent（selector: sr-minimap）
│   │   │   ├── composables/           # Angular signals 组合式函数
│   │   │   │   ├── reactive.ts        # MaybeSignal / resolveValue / toReadSignal
│   │   │   │   ├── useCanvasTransform.ts
│   │   │   │   ├── useGuideLines.ts
│   │   │   │   ├── useInputManager.ts
│   │   │   │   ├── useSketchRuler.ts
│   │   │   │   ├── useRulerScale.ts
│   │   │   │   ├── useSnapDetection.ts
│   │   │   │   └── index.ts
│   │   │   ├── state/ruler-context.ts # RULER_CONTEXT InjectionToken
│   │   │   └── plugins/index.ts       # definePlugin + 核心插件类型重导出
│   │   ├── test/                      # 测试（10 个 spec 文件）
│   │   ├── assets/                    # 构建时复制到 lib 的静态资源（当前为空）
│   │   ├── tsconfig.lib.json
│   │   ├── tsconfig.spec.json
│   │   ├── AGENTS.md                  # 插件系统详细指南
│   │   └── package.json               # 包名 angular-sketch-ruler
│   └── docs/                          # 文档示例站点（Angular application）
│       ├── src/
│       │   ├── main.ts
│       │   ├── styles.css             # 全局样式
│       │   ├── app/                   # app.component / routes / theme.service
│       │   └── examples/              # basic / comprehensive / self-handle / multi-instance
│       ├── public/                    # favicon、logo、assets 图片
│       └── tsconfig.app.json
├── scripts/
│   └── release.js                     # 交互式发版脚本（semver + enquirer）
├── .github/workflows/
│   └── gh-pages.yml                   # CI：测试 → 构建 Demo → 部署 GitHub Pages
├── angular.json                       # Angular 工作区配置（sketch-ruler + docs）
├── tsconfig.json                      # 根 TS 配置（strict、ES2022、strictTemplates）
├── .oxfmtrc.json
├── .oxlintrc.json
├── .node-version
├── pnpm-workspace.yaml
└── package.json                       # root（private）
```

---

## 常用命令

所有命令均在仓库根目录执行：

| 命令 | 说明 |
| --- | --- |
| `pnpm install` | 安装依赖 |
| `pnpm dev` | 先构建组件库，再启动文档站点开发服务器（`0.0.0.0:5274`） |
| `pnpm d` | 仅启动文档站点开发服务器（需先构建过组件库） |
| `pnpm build` | 构建组件库（输出到 `packages/sketch-ruler/lib`） |
| `pnpm build:demo` | 构建组件库 + 构建文档站点（输出到 `dist/docs`） |
| `pnpm test` | 运行测试（`ng test sketch-ruler --watch=false`，Vitest + jsdom） |
| `pnpm fmt` | 运行 `oxfmt` 格式化代码 |
| `pnpm fmt:check` | 检查格式化是否合规 |
| `pnpm lint` | 运行 `oxlint --fix` 自动修复问题 |
| `pnpm lint:check` | 运行 `oxlint` 检查问题 |
| `pnpm changelog` | 为组件库生成 `CHANGELOG.md`（Angular preset） |
| `pnpm release` | 交互式发版：更新版本号 → 构建 → `npm publish`（发布 `packages/sketch-ruler/lib`） |

> 本机 Node 由 fnm 管理；若 `node / pnpm` 不在 PATH，先在 PowerShell 中注入对应版本路径或使用 fnm。

---

## 代码风格规范

项目使用 `oxfmt` 与 `oxlint` 做统一约束，配置不可随意更改。

### 格式化（`.oxfmtrc.json`）

- 缩进：**2 个空格**，不使用 Tab
- 分号：**不加**（`semi: false`）
- 引号：字符串使用 **单引号**
- 尾随逗号：**不保留**（`trailingComma: "none"`）
- 箭头函数参数：始终加括号（`arrowParens: "always"`）
- 对象大括号两侧保留空格（`bracketSpacing: true`）

### Lint（`.oxlintrc.json`）

- 环境：`browser`、`node`、`es2022`
- 忽略目录：`node_modules`、`lib`、`dist`、`.angular`
- 强制规则（error 级别）：`no-var`、`prefer-const`、`prefer-rest-params`、`prefer-spread`
- `scripts/*.js` 中关闭 `typescript/no-require-imports`

### TypeScript / Angular

- 根 `tsconfig.json` 开启 `strict`、`noImplicitReturns`、`strictTemplates`、`strictInjectionParameters`。
- 库与示例均使用 standalone 组件与 signals（`input()` / `output()` / `computed()` / `effect()` / `viewChild()`）。
- 组件使用 `ChangeDetectionStrategy.OnPush`；`SketchRuleComponent` 使用 `ViewEncapsulation.None` 打包全局样式。
- 输入输出别名与 Vue / React props 对齐（如 `input(1400, { alias: 'width' })`、`(scaleChange)`）。
- 注释与文档以中文为主。
- 组件模板中调用 getter 不要加 `()`（例如 `{{ scaleText }}`），调用 signal / 方法才加 `()`。

### 组件约定

- 主组件 `SketchRuleComponent`（别名导出 `SketchRule`，selector `sketch-rule`，`exportAs: 'sketchRule'`）在 `ngOnInit` 中用 `runInInjectionContext` 创建 `useCanvasTransform`，状态存入 `transformState` signal。
- 每次修改对外输入/输出/方法时同步更新 `src/types.ts`（`SketchRulerProps`、`SketchRulerMethods` 等）与 README 的 API 表格。
- 新增 composable 需在 `src/composables/index.ts` 与 `src/public-api.ts` 导出。
- 测试放在 `packages/sketch-ruler/test/`，使用 `test-utils.ts` 的 `installCanvasMock` / `renderComponent` / `pointerEvent` / `flushMicrotasks`。

---

## 测试说明

- **框架**：Vitest 5（由 `@angular/build:unit-test` 调度），DOM 环境 jsdom 31。
- **配置**：`angular.json` 的 `sketch-ruler.architect.test`，`buildTarget: sketch-ruler:build`，`include: ["../test/**/*.spec.ts"]`。
- **测试文件**：`packages/sketch-ruler/test/` 共 10 个 spec 文件：
  - `sketch-ruler.spec.ts`：主组件、模板投影、RULER_CONTEXT、缩放/reset/preset、事件、受控 scale、参考线显隐/合并/拖拽、插件钩子、多实例、autoCenter
  - `ruler-wrapper.spec.ts`、`ruler-line.spec.ts`：标尺与参考线交互
  - `minimap.spec.ts`：Minimap 渲染与导航
  - `useCanvasTransform.spec.ts`、`useGuideLines.spec.ts`、`useInputManager.spec.ts`、`useRulerScale.spec.ts`、`useSnapDetection.spec.ts`、`useSketchRuler.spec.ts`：组合式函数
- **运行**：`pnpm test`。

---

## 发版与部署流程

### GitHub Pages 自动化部署

- 触发条件：`push` 或 `pull_request` 到 `main` 分支
- 工作流（`.github/workflows/gh-pages.yml`）：
  1. 安装 pnpm + Node.js（矩阵 `24.x`）
  2. `pnpm i --no-frozen-lockfile`
  3. `pnpm test`
  4. `pnpm build:demo`
  5. 使用 `peaceiris/actions-gh-pages@v4` 将 `dist/docs` 部署到 GitHub Pages

### npm 手动发版

- 执行 `pnpm release`，交互流程：
  1. 选择版本升级类型（patch / minor / major / custom）
  2. 确认版本号
  3. 脚本自动更新根 `package.json` 与 `packages/sketch-ruler/package.json` 的 `version`
  4. 执行 `pnpm build` 生成 `packages/sketch-ruler/lib`（其中的 `lib/package.json` 版本随之更新）
  5. 将根目录 `README.md` 拷贝到 `packages/sketch-ruler/lib/README.md`
  6. 在 `packages/sketch-ruler/lib` 目录执行 `npm publish`
  7. 发布结束后自动删除拷贝的 `README.md`
- 注意：脚本中注释掉了 `git add / commit / tag` 操作，目前不会自动打 tag。

---

## 安全与敏感信息

- 仓库中**不存在** `.env` 或包含密钥的配置文件。
- CI 仅使用 GitHub 自动提供的 `secrets.GITHUB_TOKEN` 进行 Pages 部署。
- npm 发布依赖本地已登录的 npm 账号凭证，**不在**仓库内保存 token。
- `pnpm-workspace.yaml` 中设置了 `allowBuilds`（esbuild、@parcel/watcher、lmdb、msgpackr-extract），允许对应构建脚本执行。

---

## AI 助手注意事项

1. **不要假设外部 panzoom 依赖**：v3.x 已内置 `TransformEngine`，项目中不应再引入 `simple-panzoom`。
2. **修改组件 API 时同步更新 `src/types.ts` 与 README**：对外类型集中在 `types.ts`，`SketchRulerProps` 需与组件 `input(alias)` 保持一致。
3. **新增 composable 后需在 `src/composables/index.ts` 与 `src/public-api.ts` 导出**。
4. **库构建入口是 `src/public-api.ts`**：`packages/sketch-ruler/package.json` 的 `exports` 必须保留 `"."`。
5. **样式在 `sketch-rule.component.css`**，通过 `styleUrl` + `ViewEncapsulation.None` 内联进库产物，没有独立 CSS 文件。
6. **测试文件请放在 `packages/sketch-ruler/test/`**，并使用 `test-utils.ts` 中的 mock 工具。
7. **发布前务必执行 `pnpm build`**：确保 `lib/` 产物与源码一致；`pnpm release` 已包含此步骤。
8. **插件开发请参考 `packages/sketch-ruler/AGENTS.md`**：该文件详细说明了插件生命周期、`definePlugin` 用法及注意事项。
9. **不要随意修改 `angular.json` 中的 builder 配置**：Angular 22 的库构建使用 `@angular/build:library`，不是 `ng-packagr` builder。
10. **所有插件必须方便 AI 调用**：插件需声明 `description`，并尽可能提供 `ai` 与 `tools`（`defineTool` + JSON Schema）；新增宿主能力时同步通过 `PluginApi` 暴露，并保证组件实例的 `getPluginManifests()` / `getAITools()` / `invokeTool()` / `getAIContext()` 输出完整。
