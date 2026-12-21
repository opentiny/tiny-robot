# TinyRobot 跨框架组件测试规范

## 1. 目的与适用范围

本规范用于指导 TinyRobot 多技术栈架构（**Vue 3 / React 18+ / Angular 20+**）下的组件测试设计、编写、评审与演进，核心目标是在全量组件重构与新组件开发过程中，建立**可跨框架复用的黑盒行为安全网**与**可落地的发布门禁**，重点解决三类结构性风险：

1. **覆盖盲区风险**：避免零专测或浅覆盖组件在剥离 `@opentiny/vue`、`@vueuse/core`、`@tiptap/vue-3` 或 Vue 自定义指令时发生静默回归。
2. **测试与单一框架源码深度耦合风险**：彻底消除测试通过相对路径直连 `packages/*/src/` 内部实现文件，以及断言高度绑定 `.tr-*` 私有类名和 `@playwright/experimental-ct-vue` 的问题，使同一套行为契约能够复用到 Vue、React、Angular 及后续技术栈实现。
3. **样式、产物与运行环境盲区风险**：补齐构建产物（`dist` / `npm pack` tarball）、无 `vue` 依赖隔离、多模块格式（ESM / CJS / APF）、主题与视觉、跨浏览器、触控、SSR / Hydration 和无障碍（A11y）验证。

本规范适用于：

- 新增支持 Vue 3、React 18+、Angular 20+ 的跨框架组件；
- 将既有 Vue 组件迁移至「`@opentiny/tiny-robot-core` + `@opentiny/tiny-robot-styles` + 多框架薄适配层」架构；
- 改动 `@opentiny/tiny-robot-core`、`@opentiny/tiny-robot-styles`、`@opentiny/tiny-robot-svgs`、`@opentiny/tiny-robot`、`@opentiny/tiny-robot-react`、`@opentiny/tiny-robot-angular` 的公开行为、类型或导出路径；
- 维护 `packages/demos/{vue,react,angular}-demo`、`packages/test/multi-framework/` 与产物校验脚本。

本规范不要求一次性重写所有历史 Vue 单栈测试，但在**新增跨框架组件**或**迁移任意既有组件**时，MUST 在本次 PR 范围内完整满足本规范要求。

本文使用以下规范词：

- **MUST**：必须满足；不满足时不能认为测试或重构已经完成。
- **SHOULD**：通常应满足；省略时必须在 PR 说明中给出明确理由。
- **MAY**：按组件复杂度或交互特性按需选择。

为避免规范与仓库现状脱节，本文显式区分两类状态：

- **现行门禁（Current）**：仓库已具备工具链和脚本，本次迁移或新增组件 MUST 立即执行。
- **规划门禁（Planned / Phased）**：纳入分阶段测试演进路线图（Phase 0 ~ Phase 3）的治理项，接入对应工具与 CI 后自动升级为现行门禁。

---

## 2. 核心原则

### 2.1 契约先于实现，基线先于重构

- 每个跨框架组件 MUST 先在 `packages/core/src/<component>/SPEC.md` 明确数据模型、DOM/ARIA 契约、键盘与 IME 行为、受控/非受控语义及动态上下文渲染器协议，再编写实现与测试。
- 迁移既有 Vue 组件前，MUST 先确认其在旧 Vue 实现上的行为基线与公开类型契约已经覆盖并跑绿。对当前零专测或浅覆盖的高耦合组件（如 `Attachments`、`McpServerPicker`、`McpAddForm`、`SuggestionPopover`、`DragOverlay` + `vDropzone`、`Feedback`、`SenderActions` 等），严禁在未建立基线测试的情况下直接拆构。

### 2.2 测试分层，各司其职

- **纯逻辑不进浏览器**：状态机、数据转换、校验、解析、DOM 辅助计算 MUST 下沉到 `@opentiny/tiny-robot-core` 并使用毫秒级 Vitest 单测覆盖，不再将纯 TypeScript 逻辑塞入 Playwright CT 运行。
- **适配层只测框架职责**：Vue、React、Angular 各包单测聚焦本框架独有职责（向后兼容、React `StrictMode` 与并发安全、Angular Zoneless / Signal / AOT 模板类型检查、SVG 安全净化等），不重复穷举 Core 状态机分支。
- **跨框架等价性交由共享黑盒契约**：三端实现是否具备一致的用户可见行为，MUST 由 `packages/test/multi-framework/` 中**同一份**框架无关 Playwright E2E 契约验证。

### 2.3 只测公开入口，验证真实构建产物

- 测试代码 MUST 通过公开包入口（如 `@opentiny/tiny-robot`、`@opentiny/tiny-robot-core`、`@opentiny/tiny-robot-react`、`@opentiny/tiny-robot-angular`、`@opentiny/tiny-robot-styles`、`@opentiny/tiny-robot-svgs/*`）消费组件与工具，禁止通过相对路径直连其他包的 `src/` 内部实现文件（例如 `../../../components/src/...`）。
- 跨框架行为契约宿主（`packages/demos/{vue,react,angular}-demo`）与 tarball 校验脚本 MUST 针对**构建后的 `dist` 产物与打包产物**运行，避免源码 alias 掩盖打包导出、CSS 丢失或类型路径错误。

### 2.4 语义化定位，黑盒断言

- 浏览器测试定位元素 MUST 遵循以下优先级：
  1. **语义与无障碍定位器**（首选）：`getByRole()`、`getByLabel()`、`getByPlaceholder()`、`getByText()`；
  2. **契约测试标识**：显式约定的 `data-testid`（用于宿主观测面板或无明确 ARIA 语义的容器节点）；
  3. **公开契约状态属性**：`data-tr-color-mode`、`aria-expanded`、`aria-selected`、`aria-disabled`、`aria-checked` 等；
  4. **禁止依赖**：内部 `.tr-*` 私有样式类名、框架私有属性（`data-v-*`、`_ngcontent-*`、`_nghost-*`）及脆弱的深层结构选择器（如 `div > div:nth-child(3)`）。

### 2.5 确定性、隔离性与防泄漏

- 每个测试用例 MUST 相互独立，不依赖前序用例留下的 DOM、存储或全局状态，且可并发重复执行。
- 测试 MUST 使用确定性本地数据与本地 mock，禁止依赖真实后端、随机数据、系统当前时间或外部不稳定资源。
- 禁止使用硬编码 `page.waitForTimeout()` 替代状态等待；MUST 使用 Playwright 自动重试断言（`await expect(...).toBeVisible()`）或明确事件信号。
- 涉及全局事件监听、`ResizeObserver`、`MutationObserver`、`IntersectionObserver` 或定时器的组件，MUST 验证卸载后完全清理，无残留监听或控制台错误。

---

## 3. 跨框架测试分层模型（L1 – L5）

TinyRobot 跨框架组件采用 5 层测试金字塔，各层职责、目录与执行方式如下：

| 层级   | 测试形态                 | 位置                                                                                                                                                                            | 运行工具                                                                                                          | 核心验证目标                                                                                                                                                        |                    门禁状态                     |
| :----- | :----------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------: |
| **L1** | Headless Core 单元测试   | `packages/core/tests/*.test.ts`<br>契约辅助：`packages/core/tests/helpers/storeContract.ts`                                                                                     | Vitest（Node + `@vitest/coverage-v8`）                                                                            | 状态机不变量、受控/非受控语义、IME 保护、纯转换与 DOM 工具；行/分支/函数/语句覆盖率 ≥ 85%                                                                           |                     Current                     |
| **L2** | 单框架适配层测试         | Vue：`packages/test/component/**`<br>`packages/components/src/*/index.type.test.ts`<br>React：`packages/react/tests/*.test.tsx`<br>Angular：`packages/angular/tests/*.test.mjs` | Vue：Playwright CT + `vue-tsc`<br>React：Vitest + RTL (`jsdom`)<br>Angular：`node:test` + `jsdom` + `ngc`         | Vue 100% 向后兼容与公开类型回归；React `StrictMode` 与并发安全；Angular Zoneless、多实例隔离与 SVG 净化                                                             |                     Current                     |
| **L3** | 跨框架共享行为契约 E2E   | `packages/test/multi-framework/<component>.e2e.spec.ts`<br>辅助库：`packages/test/multi-framework/helpers/harness.ts`<br>宿主：`packages/demos/{vue,react,angular}-demo`        | Playwright（`playwright-multi-framework.config.ts`）+ 静态护栏 `scripts/check-multi-framework-testing-guards.mjs` | **同一份黑盒 spec** 在 Vue 3 / React 18 / Angular 20 独立消费应用中验证 DOM/ARIA、交互、受控、键盘/IME、插槽/渲染器与主题等价性                                     |                     Current                     |
| **L4** | 样式、主题与视觉回归     | `packages/styles/scripts/check-styles.mjs`<br>`packages/test/visual/`（共享 PNG 基线与固定 Docker 镜像）                                                                       | CSS 契约 & WCAG 对比度脚本 + Playwright `toHaveScreenshot`                                                        | 全量 Token 亮/暗对称性、无悬空/循环 `var()`、无 `:root` / 全局污染、WCAG 对比度门禁、Angular 宿主兼容；Linux AMD64 Docker 视觉回归套件与受控 CI 生成流                                 |                     Current                     |
| **L5** | 产物、依赖隔离与消费矩阵 | `scripts/verify-multi-framework-tarballs.mjs`<br>`scripts/test-package-install.js`<br>`packages/test/scripts/check-quick-assist-package.mjs`                                    | Node 脚本 + `pnpm pack` + `tsc` + `ngc` + Node SSR                                                                | 真实 tarball 布局、零 `vue` 依赖隔离、Node16 ESM/CJS 类型与运行冒烟、SVGs 三端导出一致、无 DOM 导入 & React `renderToString` SSR、Angular APF `strictTemplates` AOT |        Current（全组件水合扩展 Planned）        |

---

## 4. 各层测试详细规范

### 4.1 L1：Headless Core 单元测试（`@opentiny/tiny-robot-core`）

#### 文件与依赖约束

- 测试文件放在 `packages/core/tests/<component>.test.ts`（复杂组件可建子目录 `packages/core/tests/<component>/*.test.ts`）。
- 测试与被测源码均 MUST 保持零框架依赖（严禁导入 `vue`、`react`、`@angular/*`）。
- DOM 控制器与辅助函数（如 `packages/core/src/dom/*`）应通过轻量 fake/mock 对象在纯 Node 下快速验证核心边界（跨 iframe realm、ShadowRoot、`composedPath`、Observer 清理）。

#### 必测不变量清单

凡包含状态机（`create<Component>Store`）的 Core 模块，MUST 覆盖以下 7 类不变量：

1. **快照引用稳定性（`Object.is`）**：派发无实际变更的命令或重复同步相同配置时，`getSnapshot()` / `getInternalSnapshot()` MUST 返回 `Object.is` 相等的同一引用，防止 React `useSyncExternalStore` 死循环或无效重渲染。
2. **历史快照不可变性**：后续状态变更 MUST 不得就地修改此前已发出的快照对象或数组（历史快照冻结/不可变）。
3. **显式领域命令边界**：仅通过明确定义的领域命令变更状态，不暴露通用 `setState` 后门；非法参数或禁用态下的命令必须被安全忽略或按 SPEC 处理。
4. **订阅生命周期安全性**：覆盖重复 `subscribe`、重复调用 `unsubscribe`、在监听器回调内部调用 `unsubscribe` 或触发嵌套命令的场景。
5. **受控 / 非受控与拒绝更新保真（Rejected-Update Fidelity）**：
   - 非受控模式：使用默认值初始化，领域命令直接更新内部状态并通知回调；
   - 受控模式：命令触发预期变更回调，但若宿主未更新受控值（拒绝更新），`deriveSnapshot(latestConfig)` 与内部状态 MUST 保持与受控值一致，不得出现“假切换”或状态撕裂。
6. **键盘与 IME 组合输入保护**：`isComposing === true` 或 `keyCode === 229` 期间，回车、方向键、快捷键等不得误触提交或选择命令。
7. **资源释放**：所有返回 `cleanup` / `destroy` 的控制器 MUST 验证清理后不再触发回调且断开所有 Observer / 监听。

#### 覆盖率与复用契约辅助（Current）

- `packages/core/vitest.config.ts` 已接入 `@vitest/coverage-v8`，通过 `pnpm -F @opentiny/tiny-robot-core test:coverage` 强制执行 **lines / branches / functions / statements ≥ 85%** 门禁（状态机核心转移逻辑 SHOULD ≥ 90%）。
- 新增或迁移含状态机的 Core 模块 MUST 复用 `packages/core/tests/helpers/storeContract.ts` 中的 `assertCoreStoreInvariants()`，统一验证 `Object.is` 快照稳定性、历史快照不可变、订阅安全与受控拒绝更新保真。

---

### 4.2 L2：单框架适配层测试

#### 4.2.1 Vue 3 基线包（`@opentiny/tiny-robot`）

- **向后兼容零回归**：将既有 Vue 组件重构为消费 `@opentiny/tiny-robot-core` 与 `@opentiny/tiny-robot-styles` 时，MUST 保留 100% 公开 Props、Events、Slots、Expose、TypeScript 类型导出及辅助函数导出。重构前后运行既有 Playwright CT / E2E 套件不得因行为变更而修改旧契约断言。
- **禁止内部源码路径直连**：新增或迁移 Vue 测试时，MUST 从公开包名 `@opentiny/tiny-robot` 导入组件与类型，禁止再新增 `../../../components/src/...` 等相对路径导入；存量内部直连应在对应组件迁移时一并清理。
- **公开类型回归测试**：每个新建或迁移组件 SHOULD 在 `packages/components/src/<component>/index.type.test.ts` 中维护正向类型推导与 `@ts-expect-error` 负向断言，并随 `vue-tsc` 验证。
- **避免重复验证**：纯算法/状态转换逻辑应迁回 L1（Vitest），Vue CT 仅保留面向 Vue 专属 API（如 `v-model`、具名插槽、Vue 事件修饰符、历史兼容层）的真实浏览器验证。

#### 4.2.2 React 18+ 适配层（`@opentiny/tiny-robot-react`）

- 测试文件放在 `packages/react/tests/<component>.test.tsx`（使用 Vitest + `@testing-library/react` 的 `jsdom` 环境）；若验证无 DOM `renderToString` SSR，请单独放在 `packages/react/tests/<component>.ssr.test.tsx` 并在文件首行声明 `// @vitest-environment node`（避免在 `jsdom` 下因存在全局 `window` 而触发 `useLayoutEffect` SSR 假告警）。
- **必须覆盖的核心验证项**：
  1. **`<React.StrictMode>` 兼容性**：所有组件挂载与交互测试 MUST 包裹在 `<React.StrictMode>` 中运行，验证开发期双渲染、双执行 effect 下的状态与订阅清理无重复注册、无报错。
  2. **并发渲染安全**：验证 `useSyncExternalStore` 订阅稳定、render 阶段使用 `store.deriveSnapshot(latestConfig)` 同步派生快照而不 mutate store、提交后通过 `useIsomorphicLayoutEffect` 同步配置（`{ silentConfigOnly: true }`）。
  3. **受控 / 非受控与拒绝更新**：验证同时传入 `value` + `onChange`（受控）与 `defaultValue`（非受控），以及父组件不更新 `value` 时 UI 保持受控值。
  4. **上下文自定义渲染器（Render Props）**：验证 SPEC 定义的动态 render props（如 `renderItem`、`renderFooter`）接收到正确的状态快照与领域命令回调。
  5. **零 `vue` 依赖**：`packages/react` 源码与测试严禁出现任何 `vue` 引用。

#### 4.2.3 Angular 20+ 适配层（`@opentiny/tiny-robot-angular`）

- 测试文件放在 `packages/angular/tests/<component>.test.mjs`（或同目录测试套件），针对已构建的 APF 产物（`dist/fesm2022/opentiny-tiny-robot-angular.mjs`）运行，确保测试与发布产物一致。
- **必须覆盖的核心验证项**：
  1. **Zoneless 运行环境**：MUST 使用 `provideZonelessChangeDetection()` 启动应用（零 `zone.js` 依赖假设），验证 Signal Inputs / Outputs / Model 变更后视图自动稳定更新。
  2. **每实例独立状态隔离**：同一页面同时渲染至少两个组件实例，操作实例 A 时 MUST 不影响实例 B 的状态与 DOM（防止误用 root singleton store）。
  3. **自定义模板与严格类型守卫**：为每个上下文插槽提供的 `ng-template` 指令 MUST 包含静态 `ngTemplateContextGuard`，并验证在 `strictTemplates: true` 与 `typeCheckHostBindings: true` 下通过 `ngc` AOT 编译。
  4. **SVG 渲染安全**：图标渲染 MUST 经由 `TrSvgIconDirective` 与 `@opentiny/tiny-robot-svgs/raw` 带品牌标记描述符；严禁绕过净化直接绑定未校验 SVG HTML。
  5. **Angular 自定义宿主样式兼容**：组件样式不得因自定义宿主元素包裹而破坏 Flex/Grid 布局（必要时宿主使用 `display: contents`），且不依赖跨宿主边界的 `>` 直接子代选择器。

---

### 4.3 L3：跨框架共享行为契约 E2E（Harness + Shared Spec）

L3 是多技术栈重构的核心安全网：用**一份框架无关的黑盒 Playwright 用例**，并发驱动 Vue 3、React 18、Angular 20 三个独立消费应用，验证三端对外行为完全一致。

#### 4.3.1 薄宿主应用架构（Harness）

当前三个独立消费宿主位于 `packages/demos/`，由 `packages/test/playwright-multi-framework.config.ts` 统一启动与执行：

| Project 名 | 宿主工程                                        |          端口           | 消费包                                                                                         |
| :--------- | :---------------------------------------------- | :---------------------: | :--------------------------------------------------------------------------------------------- |
| `vue`      | `packages/demos/vue-demo`（`demo-vue`）         | `http://127.0.0.1:4101` | `@opentiny/tiny-robot`、`@opentiny/tiny-robot-styles`、`@opentiny/tiny-robot-svgs`             |
| `react`    | `packages/demos/react-demo`（`demo-react`）     | `http://127.0.0.1:4102` | `@opentiny/tiny-robot-react`、`@opentiny/tiny-robot-styles`、`@opentiny/tiny-robot-svgs/react` |
| `angular`  | `packages/demos/angular-demo`（`demo-angular`） | `http://127.0.0.1:4103` | `@opentiny/tiny-robot-angular`、`@opentiny/tiny-robot-styles`、`@opentiny/tiny-robot-svgs/raw` |

宿主应用 MUST 遵守以下约束：

1. **薄封装原则**：宿主只负责挂载组件、传递 props/inputs、记录回调事件并暴露最小控制面板（如受控值展示、拒绝更新开关、禁用开关、卸载开关、主题切换），严禁在宿主中重复实现组件业务逻辑。
2. **仅消费构建产物**：宿主通过 workspace 包名导入组件、样式与图标，由 `pnpm build` 及各框架构建命令生成产物后运行 preview 服务，禁止配置绕过 `dist` 的源码 alias。
3. **统一全局契约**：
   - 主容器携带 `data-framework="vue" | "react" | "angular"`、`data-scenario="<activeScenario>"` 与 `data-tr-color-mode="light" | "dark"`，且与 `document.documentElement.dataset.trColorMode` 保持同步；
   - 支持 URL 查询参数 `/?component=<component>&theme=light|dark`（默认 `/` 渲染 `infrastructure` 冒烟场景；未注册场景展示 `[data-testid="unknown-scenario"]`）；
   - 公共页头固定提供主题切换按钮 `data-testid="toggle-theme"` 与主题状态回显 `data-testid="theme-status"`。
4. **统一组件场景路由与定位契约**：
   - 共享 Playwright 用例 MUST 优先从 `packages/test/multi-framework/helpers/harness.ts` 导入 `{ expect, test }`（内置 `auto: true` 的 `pageErrorGuard` fixture，每个用例结束自动断言零 `pageerror`）并复用 `openScenario`、`expectColorMode`、`toggleTheme`、`pressKeyDuringImeComposition` 与 `expectUnmountedCleanly`；
   - 宿主辅助观测/控制节点使用统一命名规范 `data-testid="<component>-<scenario>-<element>"`（例如 `welcome-basic-root`、`model-selector-controlled-value`、`model-selector-reject-toggle`、`model-selector-unmount-btn`）。

#### 4.3.2 共享 Spec 编写规范

- 文件路径：`packages/test/multi-framework/<component>.e2e.spec.ts`（必须匹配 `playwright-multi-framework.config.ts` 中的 `**/*.spec.ts`）。
- **静态护栏自动校验（Current）**：`pnpm test:multi-framework:guards`（`scripts/check-multi-framework-testing-guards.mjs`）会自动扫描并阻断以下违规：
  - `packages/core` / `packages/react` / `packages/angular` 的非法跨框架或 `zone.js` 导入；
  - `packages/demos/` 与 `packages/test/multi-framework/` 中通过相对路径直连 `packages/*/src/`；
  - 共享 spec 中出现 `.only()`、`waitForTimeout()`、私有 `.tr-*` / `data-v-*` / `_ngcontent` / `_nghost` 选择器、缺少 `pageerror` 守护或未经登记的框架条件分支（经维护者确认的临时已知差异须显式标注 `// @allow-framework-diff(issue#...)`）。
- **共享行为契约必测维度（按组件 SPEC 适用项裁剪）**：

| 序号 | 测试维度                     | 必测内容                                                                                                                                                                               |
| :--: | :--------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  1   | **默认渲染与 ARIA 语义**     | 初始可见内容、正确的 ARIA `role`、`aria-*` 状态与可访问名称（优先用 `getByRole` 验证）                                                                                                 |
|  2   | **核心交互与边界状态**       | 点击/输入/选择主链路，以及适用的 `disabled`、`empty`、`loading`、`error` 状态                                                                                                          |
|  3   | **受控 / 非受控与拒绝更新**  | 非受控自驱动变更；受控模式跟随外部状态；打开“拒绝更新”后交互触发回调但 UI 不发生非法状态漂移                                                                                           |
|  4   | **键盘导航、焦点与 IME**     | `Tab` / 方向键 / `Enter` / `Space` / `Escape` 焦点流转与操作；输入类组件验证 `compositionstart` 期间不误触发提交                                                                       |
|  5   | **插槽与上下文自定义渲染器** | 静态插槽（Vue slot / React children or slot prop / Angular projection）及动态上下文渲染器（Vue scoped slot / React render prop / Angular `ng-template`）均能拿到状态快照并触发领域命令 |
|  6   | **主题切换与共享样式**       | 点击 `toggle-theme` 切换 `light` ↔ `dark` 后，`data-tr-color-mode` 同步且关键语义色/背景色 Token 生效                                                                                  |
|  7   | **浮层与视口约束（适用时）** | 弹层展开定位、点击外部关闭、`Escape` 关闭、滚动容器内跟随与窄视口不溢出                                                                                                                |
|  8   | **卸载与清理**               | 通过宿主卸载按钮销毁组件后，DOM 与浮层节点完全移除，无未捕获异常、无残留交互副作用                                                                                                     |

---

### 4.4 L4：样式、主题与视觉回归规范

1. **单一样式事实源（Current）**：
   - 组件样式与 CSS 变量统一维护于 `packages/styles/src/tokens/` 与 `packages/styles/src/components/<component>.less`，Vue、React、Angular 三端共同消费 `@opentiny/tiny-robot-styles`。
   - 迁移组件时 MUST 确认 `packages/styles/package.json` 已注册 `./<component>.css` 导出，并在三端演示页加载同一套样式。
2. **CSS 契约、防污染与对比度校验（Current）**：
   - `packages/styles/scripts/check-styles.mjs`（`pnpm -F @opentiny/tiny-robot-styles test`）与 `scripts/verify-multi-framework-tarballs.mjs` 已接入全量自动校验：验证 `dist/tokens.css` 与 `dist/index.css` 存在且非空、所有 `--tr-*` 主题 Token 在 `light`/`dark` 模式保持 100% 双向对称、必需基础 Token 完整、无悬空/循环 `var(--tr-*)` 引用、`:root` 仅声明合法 `--tr-*` 变量（独立组件 CSS 禁止声明非 `--tr-<component>-*` 的 `:root` 属性）、无未作用域化的全局标签选择器污染、无跨 `tr-*` 自定义 Angular 宿主的 `>` 直接子代选择器、WCAG 2.1 关键文本对比度达标（正文 ≥ 4.5:1，辅助/交互语义 ≥ 3.0:1），且每个 `src/components/<name>.less` 均具备对应的 `dist/<name>.css` 与 `package.json` 导出。
3. **跨框架视觉回归基线（Current）**：
   - 统一通过 `packages/test/visual/Dockerfile`（Linux AMD64 + 锁定 Playwright 版本 + Noto 字体栈）与 `packages/test/playwright-visual.config.ts` 执行 `toHaveScreenshot()` 视觉回归，覆盖全量组件核心态 × `light`/`dark` 主题 × 桌面（`1280×800`）/窄屏（`375×812`）视口。
   - 正式 PNG 基线存放在 `packages/test/visual/baselines/`，由 `.github/workflows/visual-update.yml` 受控生成候选产物、人工审核后提交，普通 PR 通过 `.github/workflows/pr-ci-visual.yml` 以 `--update-snapshots=none` 只读验收；禁止提交 macOS/Windows 本地直接生成的截图作为 CI 基线。

#### 新增和更新视觉基线

1. **判断是否需要新图。** 对照 `packages/test/visual/scenarios.ts`、三端 Demo 和正式 PNG。迁移已有外观时，把适配端加入场景的 `frameworks` 并复用 Vue 基线。意外差异先排查实现、共享样式和 Fixture，禁止放宽阈值或扩大 mask。旧 Vue 缺少关键场景时，按第 5 节先在旧实现上补图。
2. **准备目标提交。** 新场景明确主题、视口和截图范围，截图前断言目标状态可见。将受信任的提交推送到个人 Fork 开发分支。默认在该 Fork 运行，即使有主仓写权限也沿用此流程。确认 Fork 已启用 Actions，默认分支已有该工作流，当前账号有写权限。特殊情况由维护者指定主仓执行，避免自动切换。
3. **限定生成范围。** 以下以新增场景为例，替换 Fork 和场景名，保留匹配场景名后空格的 `[ ]`，避免误选同前缀场景。先核对远端分支与本地 HEAD 一致。`--ref` 选择工作流所在分支，`-f ref` 固定实际截图的代码提交。新增用 `all` 导出匹配的全部图片，有意更新已有外观用 `changed` 仅导出变化图片。

   ```bash
   fork=YOUR_LOGIN/tiny-robot
   branch=$(git branch --show-current)
   sha=$(git rev-parse HEAD)
   filter='attachments/no-wrap-end[ ]'
   gh workflow run visual-update.yml -R "$fork" --ref "$branch" \
     -f ref="$sha" -f authoritative_project=vue -f mode=all -f grep="$filter"
   gh run list -R "$fork" --workflow visual-update.yml --branch "$branch" --commit "$sha"
   ```

4. **下载并审核。** 从列表确认本次运行的 ID，成功后下载到独立目录。检查 `candidate-baselines/manifest.json` 的 `commitSha`、`authoritativeProject`、`grep`、`executedScenarioCount`、`packagedFiles` 与目标一致。核对每张图的主体、主题、裁切和预期差异，更新时提供新旧对照。把运行链接、SHA、图片清单和变更原因交给维护者视觉审核。

   ```bash
   run_id=YOUR_RUN_ID
   out=$(mktemp -d)
   gh run watch "$run_id" -R "$fork" --exit-status &&
     gh run download "$run_id" -R "$fork" -n "visual-candidate-baselines-vue-$run_id" -D "$out"
   ```

5. **审核通过后入库。** 仅将获批的 `candidate-baselines/baselines/` 下的 PNG 按相对路径放入正式目录。场景图片齐全后移除对应的 `pendingBaseline`，执行 `pnpm test:visual:docker --grep "$filter"` 验证适用框架，再完成全量验证并提交到同一开发分支。只读模式下，带有 `pendingBaseline: true` 的缺图用例会跳过像素比对，须在 PR 中明确标出待验收项。

---

### 4.5 L5：产物打包、依赖隔离与消费兼容性规范

#### 现行强制校验（Current）

每次改动多框架包的导出路径、构建脚本、类型声明或新增组件子路径时，MUST 同步更新 `scripts/verify-multi-framework-tarballs.mjs` 并确保以下校验全部通过：

1. **真实 Tarball 打包与解包**：对 `packages/core`、`packages/styles`、`packages/svgs`、`packages/react`、`packages/angular/dist` 执行 `pnpm pack` 并解压校验实际发布文件列表。
2. **严格框架依赖隔离**：
   - `@opentiny/tiny-robot-core`、`@opentiny/tiny-robot-styles` 不得依赖 `vue`、`react`、`@angular/*`；
   - `@opentiny/tiny-robot-react` 不得直接或传递依赖 `vue`（打包产物中亦不得残留 `from 'vue'`）；
   - `@opentiny/tiny-robot-angular` 不得依赖 `vue`、`react` 或 `zone.js`；
   - 在**彻底不含 `vue` 的独立临时 `node_modules`** 中完成 React 与 Angular 消费者编译验证。
3. **多模块格式与声明解析**：
   - Core、React、SVGs（`./react`、`./raw`）MUST 同时提供 ESM（`.js` + `.d.ts`）与 CJS（`.cjs` + `.d.cts`）；
   - 在 `moduleResolution: "Node16"` 下同时通过 `.mts`（ESM）与 `.cts`（CJS）类型检查（`skipLibCheck: false`），并在真实 Node 进程通过 `import()` 与 `require()` 冒烟；
   - 在 `moduleResolution: "bundler"` 下通过 React 消费工程类型检查；
   - Angular APF 包（ESM-only）在独立无 `vue` 消费工程中通过 `ngc --noEmit`（`strictTemplates: true` + `typeCheckHostBindings: true`）。
4. **无 DOM 导入、React SSR 与 SVGs 三端一致性（Current）**：
   - `scripts/verify-multi-framework-tarballs.mjs` 在纯 Node（无 `window`/`document`）环境下校验 `@opentiny/tiny-robot-core`、`@opentiny/tiny-robot-core/dom`、`@opentiny/tiny-robot-react`、`@opentiny/tiny-robot-svgs/react` 与 `@opentiny/tiny-robot-svgs/raw` 导入安全，并在独立无 `vue` React 消费工程中运行 `react-dom/server` `renderToString` 冒烟；
   - 自动比对 `@opentiny/tiny-robot-svgs` 的 `dist/index.d.ts`（Vue）、`dist/react.d.ts`（React）与 `dist/raw.d.ts`（Angular/Raw）中的全部 `Icon*` 导出集合，阻断多端图标漂移。
5. **传统包安装与 QuickAssist 校验**：
   - 保持 `pnpm test:package-install`（npm/pnpm 安装校验）与 `pnpm test:quick-assist-package`（Vanilla 多格式产物与类型校验）通过。

#### 公开 API 快照（Planned — Phase 1–2）

- 复刻或扩展 `@microsoft/api-extractor`（已在 `packages/components` 中用于 vanilla 产物）或全量 `*.type.test.ts`，为公开组件包建立 API 表面快照，阻断重构期间的非预期 Breaking Change。

---

### 4.6 跨浏览器、触控、SSR / Hydration、A11y 与稳定性规范（Planned — Phase 2–3）

以下维度用于弥补审计报告中发现的运行环境与生产稳定性盲区，按路线图分阶段纳入强制门禁：

1. **跨浏览器覆盖（P1）**：
   - 在 Playwright 配置中增加 `firefox` 与 `webkit` 项目：PR 阶段运行高风险交互组件烟测，Nightly 或发版前运行全量；重点守护文本选区、IME 组合输入、剪贴板、键盘滚动与 Popover 定位。
2. **移动端触控交互（P1）**：
   - 对 `Layout`、`Sender`、`QuickAssist`、`Anchor` 等交互组件补齐 `hasTouch: true` 场景测试（触控点击、抽屉/手势与窄屏适配）。
3. **无 DOM 导入与 SSR / Hydration 安全（P1）**：
   - 所有组件包与 Core 包在模块顶层 MUST 不得直接访问 `window`、`document`、`navigator`、`HTMLElement` 等浏览器全局对象；必须在纯 Node（无 `jsdom`）环境下安全完成 `import()`。
   - 迁移组件逐步补齐 Vue（`renderToString`）、React（`renderToString` + `hydrateRoot`）与 Angular SSR 渲染及水合无告警测试。
4. **自动化无障碍审计（P2）**：
   - 在共享跨框架 Playwright 契约中接入 `@axe-core/playwright`，对组件默认态与关键交互展开态执行 WCAG 扫描，阻断 `critical` 与 `serious` 级别违规。
5. **防内存泄漏与流式性能基准（P2）**：
   - 增加「挂载 → 高频 Props/状态更新 → 卸载」循环校验，确认 `window`/`document` 事件监听、`ResizeObserver`/`MutationObserver` 与定时器全部释放；
   - 对 `BubbleList` + `Markdown` + `AutoScroll` 等高频流式组件建立长对话/高频 chunk 渲染性能基准。

---

## 5. 单组件迁移测试闭环（5 步法）

本节与[多框架组件开发流程](../SKILL.md)配合使用。迁移既有组件时，步骤 1 的旧实现基线通过后再修改组件实现。新增组件从步骤 2 开始，按适用的测试层级验收。

### 步骤 1 建立重构前的 Vue 基线

确定旧实现的对照提交、公开入口和受影响的调用方式。按第 2.1 节在组件 Spec 中写清需要保留的行为和已确认的变更，再核对现有测试并补齐缺口。

1. **Vue 组件测试（CT）与公开类型。** 通过公开入口在旧 Vue 实现上跑通组件测试与类型回归测试，公开类型断言按第 4.2.1 节的 `index.type.test.ts` 约定维护。CT 覆盖 Vue 的公开用法及边界，例如 `v-model` 回写、插槽内容、事件参数和禁用状态。复用已有用例。零专测或覆盖不足时，补齐本次改动可能影响的组件行为和公开类型用例。
2. **共享 E2E 的 Vue 基线。** 在独立 Vue 消费端加载旧实现的构建产物，先跑通关键用户流程的共享 spec。用 `pnpm -F tiny-robot-test test:multi-framework --project=vue` 选择 Vue 项目，按需传入相关 spec 路径。构建和消费端要求见第 4.3.1 节与第 8.1 节。三端场景尚未齐备时，通过 Playwright 项目配置先在 Vue 项目运行，保持 spec 与框架无关。受影响的实际应用流程复跑相关应用 E2E，并单独记录结果。
3. **视觉比对。** 涉及样式、主题或跨框架移植时，先用 `VISUAL_PROJECTS=vue pnpm test:visual:docker` 在固定 Linux AMD64 Docker 环境复跑旧 Vue 的相关截图场景，对照现有正式 PNG。覆盖与改动有关的核心状态、主题和视口。需要保留的高风险外观缺少截图时，先在旧实现上接入截图场景，再由第 4.4 节的受控工作流从该提交生成候选基线，由维护者审核。

#### 共享 E2E 的用例选择

| 何时建立               | 选择依据                                                                                                                                                                                                             |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 重构前                 | 旧 Vue 已支持且本次承诺保留的关键流程，涉及构建产物接线、跨组件协作或宿主交互时，先在旧 Vue 构建产物上验收。例如主题容器内的真实浮层跟随宿主改色，或关闭浮层后焦点回到触发器。已有共享 spec 覆盖同一契约时直接复跑。 |
| 重构后验收             | 新增的跨框架公开能力、仅在新消费入口发生的三端共同流程，以及已评审通过的契约变更，按新 Spec 补入同一份共享 spec。用例可以先写，首次通过以新实现为准。框架专属生命周期和平台适配细节由对应框架的测试覆盖。            |
| 迁移中发现既有行为漏测 | 把同一条用例回跑到旧 Vue 构建产物，再验证迁移后的实现。旧版通过的结果可纳入兼容性对照。旧版失败时先核查测试前提与公开契约，根据确认的契约修正用例，或单列需要评审的行为变更。                                        |

按第 4.3.2 节的适用维度选择能代表用户流程的用例。Vue 专属接口和细粒度参数组合由 CT 覆盖，纯逻辑在 Core 单测覆盖，布局、图标与主题外观由视觉比对验收。

### 步骤 2 先写组件 Spec 与 Core 单测（L1）

- 按第 2.1 节在 `packages/core/src/<component>/SPEC.md` 编写或完善组件 Spec，据此确定验收用例。
- 将状态机、校验逻辑和 DOM 控制器下沉到 `packages/core/src/<component>/`，在 `packages/core/tests/<component>.test.ts` 编写 Core 单测。含状态机的模块须验证第 4.1 节列出的全部 7 类不变量。运行 Core 覆盖率检查，行、分支、函数和语句的覆盖率门槛均为 85%。

### 步骤 3 回归重构后的 Vue（L2）

重构 `packages/components/src/<component>/` 中的 Vue 适配层，使其消费 `@opentiny/tiny-robot-core` 和 `@opentiny/tiny-robot-styles`。复跑重构前的 CT、`type-check`、共享 E2E 的 `vue` 项目，以及受影响的应用 E2E，验证需要保留的 Vue 公开契约全部兼容。构建产物重新生成后再执行消费端测试。可小幅调整宿主接线、等价定位器和等待条件，但须保留测试前提、核心操作及可观察结果，不得放宽原有契约断言。有意变更的契约按评审结论单列。样式相关改动复跑 Styles 检查和受影响场景的 Vue 截图比对。新增组件按 Spec 跑适用的 Vue CT 与类型检查。

### 步骤 4 验收三端行为与外观（L2–L4）

按第 4.2 节编写或补齐 React 与 Angular 的适配层单测。React 在 `<React.StrictMode>` 下验证，Angular 验证 Zoneless、`strictTemplates` 和多实例隔离。将同名场景接入 `packages/demos/{vue,react,angular}-demo`。复用已有共享 spec，或为新增组件编写 `packages/test/multi-framework/<component>.e2e.spec.ts`。用同一份 spec 验收三个项目的构建产物。`vue`、`react`、`angular` 项目都须通过，并由 `pageErrorGuard` 断言没有未捕获的页面异常。

按第 4.4 节在固定环境用三端构建产物比对同一套受影响的正式截图。需要新增视觉状态或有意改变外观时，记录场景与预期差异，并走受控候选基线流程。

### 步骤 5 验证打包产物与发布隔离（L5）

涉及第 4.5 节列出的产物变更时，更新 `scripts/verify-multi-framework-tarballs.mjs`，覆盖新增或受影响的导出路径及消费端类型检查。提交迁移 PR 前，须通过第 8 节的全部适用验证。在 PR 中记录对照提交、使用的包入口和构建产物、重构前后的运行结果、三端结果及受影响截图的基线或候选报告。按组件标明已评审的行为与视觉变更。

---

## 6. 标准测试模板

### 6.1 Core 状态机 Vitest 单测模板（`packages/core/tests/<component>.test.ts`）

```ts
import { describe, expect, it, vi } from 'vitest'
import { createExampleStore } from '../src/example'

describe('createExampleStore', () => {
  it('maintains Object.is snapshot stability and freezes historical snapshots', () => {
    const store = createExampleStore({ defaultOpen: false })
    const initial = store.getSnapshot()

    // 无变化操作返回同一引用
    store.close()
    expect(Object.is(store.getSnapshot(), initial)).toBe(true)

    // 变更后历史快照保持不可变
    store.open()
    const opened = store.getSnapshot()
    expect(opened.open).toBe(true)
    expect(initial.open).toBe(false)
    expect(Object.isFrozen(initial)).toBe(true)
  })

  it('preserves controlled value fidelity when parent rejects update', () => {
    const onOpenChange = vi.fn()
    const store = createExampleStore({ open: false, onOpenChange })

    store.open()
    expect(onOpenChange).toHaveBeenCalledWith(true)
    // 父级未更新受控值，派生快照仍与受控值一致
    expect(store.deriveSnapshot({ open: false, onOpenChange }).open).toBe(false)
  })

  it('handles duplicate subscribe/unsubscribe and IME composition guard safely', () => {
    const store = createExampleStore({ defaultOpen: false })
    const listener = vi.fn()
    const unsub1 = store.subscribe(listener)
    const unsub2 = store.subscribe(listener)

    store.handleKeyDown({ key: 'Enter', isComposing: true })
    expect(listener).not.toHaveBeenCalled()

    unsub1()
    unsub1() // 重复取消不得抛错
    unsub2()
    store.open()
    expect(listener).not.toHaveBeenCalled()
  })
})
```

### 6.2 React 适配层单测模板（`packages/react/tests/<component>.test.tsx`）

```tsx
import React, { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TrExample } from '../src'

describe('TrExample (React)', () => {
  it('works under React.StrictMode and respects rejected controlled updates', () => {
    const onOpenChange = vi.fn()

    function ControlledHost() {
      const [open] = useState(false)
      return <TrExample open={open} onOpenChange={onOpenChange} triggerLabel="Toggle" />
    }

    render(
      <React.StrictMode>
        <ControlledHost />
      </React.StrictMode>,
    )

    const trigger = screen.getByRole('button', { name: 'Toggle' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(trigger)
    expect(onOpenChange).toHaveBeenCalledWith(true)
    // 受控值未被父级修改，视图保持关闭
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })
})
```

### 6.3 Angular Zoneless 适配层测试模板（`packages/angular/tests/<component>.test.mjs`）

```js
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import '@angular/compiler'
import { Component, getPlatform, provideZonelessChangeDetection } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { TrExampleComponent } from '../dist/fesm2022/opentiny-tiny-robot-angular.mjs'

test('isolates state per instance under provideZonelessChangeDetection', async () => {
  const dom = new JSDOM('<!doctype html><html><body><app-host></app-host></body></html>', {
    url: 'http://localhost/',
  })

  globalThis.window = dom.window
  globalThis.document = dom.window.document
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.Element = dom.window.Element
  globalThis.Node = dom.window.Node
  globalThis.getComputedStyle = dom.window.getComputedStyle

  class HostComponent {}
  Component({
    selector: 'app-host',
    imports: [TrExampleComponent],
    template: `
      <tr-example data-testid="instance-a" triggerLabel="Toggle A" />
      <tr-example data-testid="instance-b" triggerLabel="Toggle B" />
    `,
  })(HostComponent)

  let appRef
  try {
    appRef = await bootstrapApplication(HostComponent, {
      providers: [provideZonelessChangeDetection()],
    })
    await appRef.whenStable()

    const btnA = dom.window.document.querySelector('[data-testid="instance-a"] button')
    const btnB = dom.window.document.querySelector('[data-testid="instance-b"] button')
    btnA.click()
    await appRef.whenStable()

    assert.equal(btnA.getAttribute('aria-expanded'), 'true')
    assert.equal(btnB.getAttribute('aria-expanded'), 'false')
  } finally {
    appRef?.destroy()
    getPlatform()?.destroy()
    dom.window.close()
  }
})
```

### 6.4 跨框架共享行为契约模板（`packages/test/multi-framework/<component>.e2e.spec.ts`）

```ts
import { expect, expectUnmountedCleanly, openScenario, test, toggleTheme } from './helpers/harness'

test.describe('Example Cross-Framework Contract (Vue 3 / React 18 / Angular 20)', () => {
  test('matches ARIA, controlled rejection, keyboard, theme, and unmount semantics', async ({
    page,
    pageErrorGuard,
  }) => {
    await openScenario(page, 'example')

    // 1. 语义定位与默认 ARIA 契约
    const trigger = page.getByRole('button', { name: 'Toggle Example' })
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')

    // 2. 键盘交互与状态同步
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')

    // 3. 受控拒绝更新不产生状态漂移
    await page.getByTestId('example-controlled-reject-toggle').click()
    await page.getByRole('button', { name: 'Controlled Toggle' }).click()
    await expect(page.getByTestId('example-controlled-change-count')).toHaveText('1')
    await expect(page.getByRole('button', { name: 'Controlled Toggle' })).toHaveAttribute('aria-expanded', 'false')

    // 4. 主题切换同步
    await toggleTheme(page, 'dark')

    // 5. 卸载清理无异常（结束时 pageErrorGuard fixture 也会自动断言零 pageerror）
    await expectUnmountedCleanly(page, 'example-unmount-btn', trigger, pageErrorGuard)
  })
})
```

---

## 7. 常见反模式

### 7.1 测试直连包内部源码路径

- **问题**：在 `packages/test` 中通过 `../../../components/src/<component>/...` 或内部子文件直接导入被测对象，导致目录拆分或重命名时测试大面积失效，且无法验证真实包导出。
- **处理**：统一从公开包入口（如 `@opentiny/tiny-robot`）导入；如果某个能力确需公开，先在包入口显式导出并纳入类型契约，否则改为通过上层公开行为或 L1 Core 单测验证。

### 7.2 把纯 TypeScript 状态与校验逻辑塞进 Playwright CT

- **问题**：纯逻辑（如存储读写、表单校验、文本解析、数据分组）被迫在 Chromium 浏览器中慢跑，执行耗时高、无法直接采集 Core 覆盖率，且绑定 Vue 挂载环境。
- **处理**：将框架无关纯逻辑下沉至 `packages/core`（或组件包 Vitest），使用毫秒级 Node 单测穷举分支；浏览器测试聚焦真实 DOM 交互、焦点、布局与浮层。

### 7.3 在共享多框架 Spec 中按框架写条件分支

- **问题**：在 `packages/test/multi-framework/*.spec.ts` 中写 `if (project === 'angular') { ... }` 绕过属性差异或事件差异，导致跨框架行为契约名存实亡。
- **处理**：回到 `SPEC.md` 统一三端 DOM/ARIA 契约并修复对应框架适配层，保持共享 spec 零框架条件分支。

### 7.4 绑定私有 `.tr-*` 类名或脆弱 DOM 路径

- **问题**：大量使用 `.tr-xxx__inner > div:nth-child(2)`、`[data-v-*]` 等实现细节选择器，重构 DOM 结构或调整样式拆分后产生大量误报。
- **处理**：优先使用 `getByRole` / `getByLabel` / `aria-*` 断言对外行为，仅在宿主观测区或无 ARIA 语义的结构节点使用显式约定的 `data-testid`。

### 7.5 忽略 React StrictMode 与 Angular Zoneless / 多实例隔离

- **问题**：适配层在开发态未开 `StrictMode` 或隐式依赖 `zone.js` / 单例 store，导致生产环境出现重复订阅、视图不刷新或多实例串状态。
- **处理**：React 单测强制包裹 `<React.StrictMode>`；Angular 测试强制使用 `provideZonelessChangeDetection()` 并覆盖双实例并存场景。

### 7.6 仅在源码 Alias 下绿灯，跳过 Tarball 与无 Vue 隔离校验

- **问题**：monorepo workspace 根 `node_modules` 里同时装了 `vue`，打包产物即便误引入 `vue`、遗漏 `.d.cts` 或 `exports` 路径错误，在本地开发模式下也测不出来。
- **处理**：每次提交前 MUST 运行 `node scripts/verify-multi-framework-tarballs.mjs` 与 `pnpm test:package-install`，验证真实打包产物在无 `vue` 隔离环境下的安装、类型解析与运行。

### 7.7 零测组件直接启动重构

- **问题**：对当前无专测或浅覆盖的组件直接剥离 TinyVue / 重写状态逻辑，导致旧有边缘交互静默丢失。
- **处理**：严格按第 5 节“先冻基线、再抽核心”执行，先在旧实现上补齐并通过基线用例。

### 7.8 固定延时与非确定性外部依赖

- **问题**：使用 `waitForTimeout(500)`、真实远端接口或随机值，导致 CI 间歇性失败。
- **处理**：使用 Playwright web-first 断言等待目标状态，异步场景使用可控本地 mock 并提供重置/取消路径。

---

## 8. 验证命令与 CI 门禁矩阵

### 8.1 本地完整验证命令（Current）

提交跨框架组件或基础设施 PR 前，按顺序运行：

```bash
# 1. 构建 Vue 主链（core, styles, svgs, kit, components, chat）+ React/Angular + 3 个独立消费 Demo
pnpm build:multi-framework

# 2. 多框架包类型检查（含 Angular ngc strictTemplates）与全量多框架测试门禁（护栏 + Styles + Core 覆盖率 + React/Angular 单测 + Tarball/SSR 隔离 + 三端 E2E）
pnpm -F @opentiny/tiny-robot-core -F @opentiny/tiny-robot-react -F @opentiny/tiny-robot-angular type-check
pnpm test:multi-framework

# 3. 既有 Vue 类型检查、发布脚本与安装校验（涉及 Vue 组件改动时同步运行对应 CT；pnpm 10 请勿在路径前加多余 `--`）
pnpm type-check
pnpm test:release-scripts
pnpm test:package-install
pnpm -F tiny-robot-test test:ct <对应组件测试路径>
```

也可以按层级单独运行多框架子命令：

```bash
pnpm test:multi-framework:guards    # 静态架构边界与共享契约护栏
pnpm test:multi-framework:unit      # Styles CSS 契约 + Core V8 覆盖率门禁 + React/Angular 单测
pnpm test:multi-framework:tarballs  # Tarball 隔离 + Node16 ESM/CJS + 无 DOM SSR + SVGs 导出一致性 + Angular AOT
pnpm test:multi-framework:e2e       # Vue 3 / React 18 / Angular 20 共享行为契约 E2E
```

纯文档/规范改动至少运行：

```bash
pnpm exec prettier --check <修改或新增的 Markdown 文件路径>
git diff --check
```

### 8.2 CI 门禁现状与分阶段演进表

| 校验项                                                                                                                                         | 对应命令 / 脚本                                                                            | 当前 PR CI 状态 | 演进阶段与目标                                    |
| :--------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :-------------: | :------------------------------------------------ |
| 发布脚本 / Kit 单测与类型 / Vanilla Theme 单测                                                                                                 | `pr-ci-build.yml`                                                                          |    ✅ 已接入    | 维持                                              |
| 多框架静态护栏、Styles CSS 契约、Core ≥ 85% 覆盖率、React/Angular 单测                                                                         | `pnpm test:multi-framework:guards` & `pnpm test:multi-framework:unit`（`pr-ci-build.yml`） |    ✅ 已接入    | 维持                                              |
| 多框架 Tarball、无 `vue` 隔离、No-DOM SSR、SVGs 三端一致性与 Angular AOT                                                                       | `node scripts/verify-multi-framework-tarballs.mjs`（`pr-ci-build.yml`）                    |    ✅ 已接入    | 随新增组件子路径持续扩展覆盖（Phase 2）           |
| Vue E2E 与 Playwright CT                                                                                                                       | `pr-ci-e2e-test.yml`                                                                       |    ✅ 已接入    | 逐步消除内部源码直连并支持 `dist` 校验（Phase 1） |
| 跨框架共享行为契约 E2E（`test:multi-framework`）                                                                                               | `pnpm -F tiny-robot-test test:multi-framework`（`pr-ci-e2e-test.yml`）                     |    ✅ 已接入    | 随迁移组件持续扩充共享契约 spec                   |
| 存量资产补漏（`chat` 157 单测、`cli` 44 测试、`test:quick-assist-package`、`check:vanilla-theme`、`type-check:ct`、`type-check:quick-assist`） | 见审计报告 Phase 0 清单                                                                    |    ⏳ 待补齐    | **Phase 0 在主干与特性分支补齐 PR CI 门禁**       |
| 零专测/浅覆盖组件基线补齐与组件包 Vitest                                                                                                       | 审计报告第一、二梯队组件                                                                   |    ⏳ 待补齐    | **Phase 1 消除公开 UI 模块零测盲区**              |
| 视觉回归（Linux AMD64 Docker `toHaveScreenshot`）与全量 CSS Token / 对比度检查                                                                  | `pr-ci-visual.yml` / `visual-update.yml` / `check-styles.mjs` / `verify-multi-framework-tarballs.mjs` |    ✅ 已接入    | 随迁移组件与主题演进经 `visual-update.yml` 受控维护 Linux AMD64 基线 |
| Firefox / WebKit 跨浏览器、触控、SSR / Hydration、`axe-core` A11y、防泄漏与流式性能基准                                                        | Playwright 多浏览器 + Node SSR + axe-core                                                  |    ⏳ 规划中    | **Phase 3 发版准入加固**                          |

---

## 9. PR 测试评审检查清单

### L1：Headless Core 单元测试

- [ ] 新增/迁移组件已在 `packages/core/src/<component>/SPEC.md` 明确 DOM/ARIA、键盘/IME 与动态渲染器契约。
- [ ] `packages/core/tests/` 已覆盖 `Object.is` 快照稳定性、历史快照不可变、显式领域命令边界、重复订阅/取消订阅、受控/非受控与拒绝更新保真、IME `isComposing` 保护及资源清理。
- [ ] `packages/core` 源码与测试无任何 `vue`、`react`、`@angular/*` 导入。

### L2：框架适配层测试

- [ ] Vue 3 基线组件保持 100% 公开 API、插槽、事件与类型向后兼容，既有测试零回归且无新增源码内部相对路径直连。
- [ ] React 18+ 测试全部在 `<React.StrictMode>` 下通过，覆盖 `useSyncExternalStore` 并发安全、受控拒绝更新与上下文 render props。
- [ ] Angular 20+ 测试在 `provideZonelessChangeDetection()` 下通过，覆盖多实例状态隔离、`ngTemplateContextGuard` + `strictTemplates` AOT 编译及 SVG 安全净化。

### L3：跨框架共享行为契约

- [ ] 三个独立消费 Demo（`demo-vue` / `demo-react` / `demo-angular`）已接入统一场景路由与 `data-testid` 契约，且仅消费构建产物。
- [ ] `packages/test/multi-framework/<component>.e2e.spec.ts` 不含规避行为差异的框架条件分支，且监听并断言 `pageerror` 为空。
- [ ] 共享 spec 优先使用 `getByRole` / `aria-*` / 契约 `data-testid`，未依赖私有 `.tr-*` 类名或框架私有属性。
- [ ] 覆盖默认 ARIA、核心交互与边界态、受控拒绝更新、键盘/IME、自定义渲染器、亮/暗主题切换及卸载清理。

### L4 & L5：样式、产物与依赖隔离

- [ ] 共享样式统一维护于 `@opentiny/tiny-robot-styles`，已核对 Angular 宿主元素兼容与 `light`/`dark` 主题表现。
- [ ] 已核实受影响场景实际执行像素比对。新增或更新 PNG 时已附第 4.4 节的运行链接、提交 SHA、图片清单和维护者审核结果。
- [ ] 新增包导出子路径已同步加入 `scripts/verify-multi-framework-tarballs.mjs` 并验证通过（ESM/CJS `.d.ts`/`.d.cts`、Node16 解析、Angular AOT 及零 `vue` 依赖隔离）。
- [ ] 已运行第 8.1 节全部适用验证命令，无跳过失败用例或残留 `test.only`。

---

## 10. 维护规则

- 本规范位于 `.agents/skills/multi-framework-component-dev/references/testing-standard.md`，服务于多框架组件开发与测试门禁（用户侧文档规范见 `docs/component-documentation-standard.md`）。
- 任何规划门禁（如 `test:multi-framework` 接入 PR CI、`packages/core` 覆盖率阈值生效、视觉基线落地、Firefox/WebKit 接入或 `axe-core` 接入）实施落地时，MUST 在同一 PR 中更新本文第 3 节与第 8.2 节的状态标识。
- 规范变更时 MUST 同步检查 `.agents/skills/multi-framework-component-dev/SKILL.md` 与 `packages/test/README.md`，保证开发流程、测试指引与仓库脚本保持单一事实源。
