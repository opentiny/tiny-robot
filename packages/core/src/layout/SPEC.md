---
component: Layout
status: Active
packages:
  - '@opentiny/tiny-robot-core'
  - '@opentiny/tiny-robot'
  - '@opentiny/tiny-robot-react'
  - '@opentiny/tiny-robot-angular'
decisions: [DEC-0004]
---

# Layout Specification

## 1. Scope

Layout、LayoutAsideToggle 与 LayoutProxyScrollbar 的跨框架契约。Core 保存无框架的类型和浮动几何计算；Vue、React 与 Angular 适配层分别负责 slots/render props、DOM 事件和宿主框架生命周期。公开行为以本规格为准。

## 2. Public Contract

- Vue 根入口 `@opentiny/tiny-robot` 保留 Layout、LayoutAsideToggle、LayoutProxyScrollbar 及 Tr 别名；Vue 的 `dist/layout/index.js` 保留默认 Layout、同名导出、`Layout.AsideToggle`、`Layout.ProxyScrollbar` 和安装入口。
- Core 子路径 `@opentiny/tiny-robot-core/layout` 只导出框架无关的 Layout 类型、常量和浮动几何函数，不引入任何 Vue、React 或 Angular 运行时。
- React 子路径 `@opentiny/tiny-robot-react/layout` 导出 Layout、LayoutAsideToggle、LayoutProxyScrollbar 及对应类型；Angular 根入口导出 `TrLayoutComponent`、`TrLayoutAsideToggleComponent`、`TrLayoutProxyScrollbarComponent` 及对应类型。
- 左右侧独立管理 open 和 expandedWidth。提供有效受控值时，交互发出候选请求，宿主未回写时显示状态不变。省略受控值时使用 default 值初始化，后续 default 值更新不重置状态。
- 打开请求先发出 `aside-open-change({ side, open })`，再发出对应侧的 `left-aside-open-change({ open })` 或 `right-aside-open-change({ open })`。初始化、宿主直接更新有效值不产生打开请求事件。
- floating 模式下，`rightAsideDrawerOnOverflow` 只在测量到 dock 宽度无法容纳主区最小宽度时把右侧临时解析为 drawer；首次测量和后续尺寸回退本身不产生打开请求。普通 dock 的受控值同步、用户打开/关闭请求和双 drawer 互斥分别遵循各自的状态语义。
- 当左右 drawer 同时可见且右侧回退生效时，组件请求关闭左侧以保证单一浮层宿主。受控左侧拒绝该请求时，左侧状态仍保持打开，但其内容会临时隐藏；回退条件解除后恢复显示。
- normal 与 floating 是互斥配置。浮动位置和尺寸可受控或通过 defaultFloatingState 初始化；用户拖动和调整发出 start、progress、end，end 表示最后一次有效进度。尺寸受 min/max 约束，面板位置受视口约束。
- scrollTarget 接受 HTMLElement、具有 `$el` 的 Vue 组件实例、null 或 undefined。共享浏览器用例使用真实元素。

### Framework adapter contract

- React exposes the same domain fields with React render nodes and callbacks. `leftAsideContent`, `header`, `main`, `footer`, and `rightAsideContent` are the React equivalents of the five Vue slots.
- Angular exposes the same domain fields through standalone signal inputs and projected attributes `[trLayoutLeftAside]`, `[trLayoutHeader]`, `[trLayoutMain]`, `[trLayoutFooter]`, and `[trLayoutRightAside]`. Every public event has a kebab-case alias matching the Vue event where Angular supports an alias.
- All three adapters use the Core floating geometry functions for viewport clamping, resize constraints, and state derivation. No adapter may maintain a second geometry algorithm.
- The adapters must preserve controlled rejection semantics: a request event is emitted, but the rendered state remains at the controlled input until the host writes the accepted value back.

## 3. DOM, Slots & Keyboard

- 保留 left-aside、header、main、footer、right-aside 命名插槽。AsideToggle 默认插槽只提供 `{ isOpen }`，以当前有效侧栏状态为准。
- AsideToggle 是 type=button 的原生按钮。左侧默认名称为 Expand navigation / Collapse navigation，右侧为 Show side panel / Hide side panel。沿用原生 Tab、Enter、Space 和透传 disabled 行为，不自动添加 aria-expanded。
- Layout 根元素的 `data-tr-layout-mode` 表示 normal / floating。浮动浮层宿主由 `data-tr-floating-overlay-host` 标识，供 ModelSelector 解析宿主。显式 appendTo 优先。
- 实际拖动条使用 `data-tr-layout-drag-handle`，实际调整手柄使用 `data-tr-layout-resize-handle="e|…"`，代理轨道和 thumb 分别使用 `data-tr-layout-scrollbar`、`data-tr-layout-scrollbar-thumb`。这些标识不改变交互或视觉，也不赋予额外的键盘语义。

## 4. Resource Ownership & Boundaries

- resize 的 pointercancel 结束当前手势，保留最后一次有效尺寸，只发出一次结束事件，恢复 body 的 cursor 和 userSelect，后续手势仍可操作。拖动条的 pointercancel 增强不在本基线承诺内。
- 代理 thumb 拖动时锁定 body 交互，更换 scrollTarget、pointercancel 或卸载时释放。更换目标解除旧宿主的监听和隐藏原生滚动条标记，并同步新宿主；组件拥有的观察器和待执行帧在卸载时清理。宿主自身的原生滚动保持可用。
- 内部滚动优先消费内部可滚动范围；到达边界后的文档滚动由宿主的 `overscroll-behavior` 和浏览器决定。调整浮动面板尺寸不改写内部阅读位置。
- Layout 模式切换后的面板关闭/重新打开行为以现有 FloatingModelSelector CT 为兼容性对照；不承诺切换全程保持展开。展开时最多只有一个面板，重新打开后使用当前有效宿主，嵌套 normal Layout 不截断外层 floating 宿主查找。

## 5. Verification

| ID    | 前提与操作                                                          | 可观察结果与测试层                                                                                 |
| ----- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| LF-01 | 左侧受控关闭、右侧默认展开，先拒绝再接受切换请求，并直接更新父级值  | 通用/侧别事件载荷、次序、两侧隔离和有效 slot 状态；Vue CT、共享 E2E、既有 aside/structure 应用 E2E |
| LF-02 | 窄视口真实触屏拖动至边界，resize 移动后发送 pointercancel，再次调整 | 实际边界、end 与最后进度一致、取消一次且可恢复；Vue CT、共享 E2E、floating 应用 E2E                |
| LF-03 | 滚动内部长内容，再缩小浮动面板                                      | 文档与内部滚动隔离、最小尺寸、阅读位置；Vue CT、共享 E2E、floating 应用 E2E                        |
| LF-04 | 独立/复合开关执行 Tab、Space、Enter，并操作 disabled 实例           | 默认名称、isOpen、真实侧栏同步，禁用无请求；Vue CT、共享 E2E                                       |
| LF-05 | 拖动期间把 A 换成 B，滚动旧/新目标，取消并卸载正在拖动的实例        | 旧目标解绑、新目标双向同步，交互样式恢复，B 可原生滚动；Vue CT、共享 E2E、main-scrollbar 应用 E2E  |
| LF-06 | 真实 ModelSelector 随 Layout 模式往返切换，另指定 appendTo          | 无重复面板、宿主有效、选项可选、显式目标优先；既有 ModelSelector CT、layout 共享 E2E               |

根入口、别名及复合成员的公开类型通过 `packages/test/component/layout/index.type.test.ts` 验收。已有子路径的声明构建修复及新增视觉候选独立交付。
