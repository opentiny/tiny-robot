---
component: ModelSelector
status: Active
packages:
  - '@opentiny/tiny-robot-core'
  - '@opentiny/tiny-robot-styles'
  - '@opentiny/tiny-robot'
  - '@opentiny/tiny-robot-react'
  - '@opentiny/tiny-robot-angular'
decisions:
  - DEC-0001
  - DEC-0002
  - DEC-0003
  - DEC-0004
  - DEC-0008
---

# ModelSelector Specification

## 1. Scope & Non-goals

- **Scope**：提供跨框架（Vue 3 / React 18+ / Angular 20+）一致的模型选择下拉组件，支持模型分组、关键词/自定义过滤、图标展示（URL 与框架原生图标）、模型级功能参数（`switch` / `select` 字段）、自定义触发器文案、受控/非受控状态管理、浮层自动定位与 Shadow DOM / Floating Layout 宿主挂载，以及完整键盘与无障碍（ARIA）交互。
- **Non-goals**：
  - 不承担远端模型拉取、异步搜索防抖或接口鉴权逻辑（模型列表与自定义过滤由消费端传入）。
  - 不在异步加载 `models` 后自动隐式选中第一项（未传 `value`/`defaultValue` 时保持 `null` 与 `placeholder`）。
  - 不提供通用 `setState` 逃生口；状态只能通过明确的领域命令变更。

## 2. Data Model & Public Contract

完整 TypeScript 类型定义以 [`./types.ts`](./types.ts) 为权威，核心公开契约如下：

- **核心配置项**：
  - 模型数据：`models`（按 `id` 去重，开发模式对重复 `id` 输出一次告警）、`filterMethod`、`renderTriggerText`。
  - 状态控制：`value` / `defaultValue`、`open` / `defaultOpen`、`featureValues` / `defaultFeatureValues`。
  - 交互与展示：`closeOnSelect`（默认 `true`）、`disabled`（默认 `false`）、`searchable`（默认 `false`）、`placeholder`（默认解析自当前语言作用域 `modelSelector.placeholder`，无配置时兜底 `'选择模型'`）、`searchPlaceholder`（默认解析自 `modelSelector.searchPlaceholder`，兜底 `'搜索模型'`）、`emptyText`（默认解析自 `modelSelector.emptyText`，兜底 `'暂无可用模型'`）、`variant`（`'outline' | 'ghost' | 'muted'`）、`size`（`'small' | 'normal' | 'large'`）、`placement`（默认 `'bottom-start'`）、`offset`（默认 `8`）、`appendTo`、`panelClass`。
  - **国际化与文案解析（`DEC-0008`）**：
    - `ModelSelectorStore` 不直接持有或订阅 `I18nStore`；各框架适配层去除文案 props 的静态中文默认值，单点派生有效文案（`prop ?? locale.t('modelSelector.*')`）并统一传递给 Store、触发器、面板与 ARIA 属性；`undefined` 表示继承语言包，`''` 视为显式空串保留（不使用 `||` 回退）。
    - 外部 Store 的默认包即使只含业务词条，组件也会按缺失键补充中文，不写回 Store。严格缺词模式下同样适用，显式空串（含词典中的空串）仍生效。
    - 面板打开期间切换语言或更新词典时，仅更新展示文案与属性，严格保留 `open`、搜索 `query`、当前选中值与焦点，不重建 Store 或触发关闭（`I18N-08`）。
    - 组件根节点与 Teleport / Portal 外置浮层根节点按 `engineering/specs/i18n.md` 同步 `lang`/`dir`：用户显式传入的 `lang`/`dir` 优先于 Provider 解析值，并在根节点与浮层保持一致；显式 `lang=""` 保留。仅当作用域显式配置了有效 `locale` 且用户未覆盖时写入规范化 `lang`；`dir="inherit"` 或无配置路径省略/移除 `dir`（绝不输出无效的 `dir="inherit"`）；显式 `dir="auto"` 按当前语言推断为 `ltr`/`rtl`，并同步写入组件根与浮层根。
- **状态归属、初值与生效时机**：
  - **仅用于初始化的值（Init-only）**：`defaultValue`（默认 `null`）、`defaultOpen`（默认 `false`，当初始 `disabled: true` 时收敛为 `false`）、`defaultFeatureValues`（默认 `{}`）。仅在实例创建时读取，后续 `syncConfig` 变更不覆盖已建立的非受控内部态，且初始化过程不发出 `onValueChange` / `onOpenChange` / `onChange`。
  - **持续生效的配置（Live Config）**：`models`、`disabled`、`searchable`、`closeOnSelect`、`placeholder`、`searchPlaceholder`、`emptyText`、`filterMethod`、`renderTriggerText`、`variant`、`size`、`placement`、`offset`、`appendTo`、`panelClass`。在每次 `syncConfig`（或 React 渲染期 `deriveSnapshot(latestConfig)`）即时生效。
  - **应用持有的受控值与省略/空值语义**：
    - `value`、`open`、`featureValues` 的受控标志在实例创建时按是否传入 `!== undefined`（或显式 `*Controlled`）锁定；运行期不支持在受控与非受控间切换（开发模式输出告警一次）。
    - 省略 `value`（`undefined`）表示非受控；显式传入 `value: null` 表示受控且当前“未选中任何模型”，显示 `placeholder` 并将 `currentFields` / `currentValues` 置为空对象。
    - 外部 `syncConfig` 更新受控值（如 `value` 或 `open`）只同步展示与内部追踪态，不回发 `onValueChange` / `onChange` / `onOpenChange`；唯一例外是 `disabled` 从 `false` 变为 `true` 且面板处于打开态时，关闭面板并通知 `onOpenChange(false)`。
  - **受控拒绝更新、事件载荷与重入顺序**：
    - 受控模式下，用户交互仍会触发语义变更回调（`onValueChange` / `onOpenChange` / `onChange`），此时回调载荷表达**变更请求（候选值）**；若应用未更新受控值（拒绝更新），`getSnapshot()`、`getInternalSnapshot()` 与 `deriveSnapshot(latestConfig)` 严格保持应用已生效的受控值，不发生状态漂移或假切换。
    - 非受控模式下，Store **先**提交新快照并通知所有 `subscribe` 订阅者，**再**按 `onValueChange` → `onChange`（或 `onOpenChange`）顺序交付语义回调；回调内部调用 `getSnapshot()` 可读到最新已提交状态，允许重入调用领域命令（如在 `onChange` 中调用 `requestClose()`），重入命令按标准顺序更新快照并继续交付后续事件。
    - `syncConfig(latestConfig, { silentConfigOnly: true })` 供 React 提交后静默同步最新配置：更新内部追踪态并使 `getSnapshot()` 对齐受控值，但**绝不触发** `subscribe` 订阅通知（遵循 [Core Store 与框架适配契约](../../../../engineering/specs/core-store-and-adapters.md)）。
  - 模型级参数 `features` 在切换模型时按新模型字段定义与合法值回退解析（`resolveModelFeatureValues`），忽略重复 `key`、非法值及禁用选项。
- **包入口约定**：
  - `@opentiny/tiny-robot-core` 根入口仅导出平台无关的 Store、类型与纯转换函数，其依赖链不包含 `src/dom/*` 或 `@floating-ui/dom`；
  - `@opentiny/tiny-robot-core/model-selector` 导出完整 ModelSelector Core API 及组件专属 DOM 辅助函数；
  - 三端适配层统一从 `@opentiny/tiny-robot-core/dom` 导入共享 DOM 原语（`createFloatingController`、`resolveOverlayTarget`、`observeLayoutMode`、`isFocusInsideElement`、`Placement`）。
- **领域命令（Domain Commands）**：
  - `requestOpen()`、`requestClose()`、`setOpen(nextOpen)`、`toggleOpen()`
  - `selectOption(optionId)`、`selectHighlightedOption()`
  - `setFeatureValue(key, value)`
  - `setQuery(query)`、`clearQuery()`
  - `setHighlightedKey(key)`、`resetHighlight()`、`moveHighlight(step)`、`highlightBoundary(boundary)`
  - `resetPanelTransientState()`
- **框架适配映射**：
  - **Vue 3（`@opentiny/tiny-robot`）**：`<TrModelSelector>` / `ModelSelector`，`modelValue` + `@update:modelValue`、`open` + `@update:open`、`@change(current, previous)`，100% 保持既有 Props、Events、Slots、类型与 `featureFields` 辅助函数向后兼容。
  - **React 18+（`@opentiny/tiny-robot-react`）**：`<TrModelSelector>` / `<ModelSelector>`，`value` + `onValueChange`、`open` + `onOpenChange`、`onChange(current, previous)`。
  - **Angular 20+（`@opentiny/tiny-robot-angular`）**：`<tr-model-selector>`（`TrModelSelectorComponent`），Signal `input()` / `output()`：`[modelValue]` + `(modelValueChange)`、`[open]` + `(openChange)`、`(selectionChange)`（负载 `{ current, previous }`）。

## 3. DOM & ARIA Contract

- **触发器（Trigger）**：
  - 原生 `<button type="button">` 携带 `aria-haspopup="listbox"`、`aria-expanded="true|false"`、`aria-controls="<listboxId>"`、`aria-label="<triggerText>"`、`title="<triggerText>"` 及 `disabled`。
  - 每个组件实例拥有唯一且稳定的 `idPrefix` / `listboxId`，多实例并存时 `aria-controls` 与选项 `id` 互不冲突。
- **浮层与面板（Floating Panel）**：
  - 通过共享 `resolveOverlayTarget` 挂载到目标宿主（优先顺序：显式 `HTMLElement` > 合法 CSS 选择器 > 最近的 `[data-tr-floating-overlay-host]` > ShadowRoot / `document.body`，非法选择器安全回退）。
  - 浮层坐标由 `@floating-ui/dom`（`createFloatingController`）以 `strategy: 'fixed'` + `offset` + `flip(8)` + `shift(8)` + `size(8)` 计算，并同步 `--tr-model-selector-available-width` / `--tr-model-selector-available-height`。
  - 面板通过 `observePanelMinWidth` 记录展开期最大观测宽度（`--tr-model-selector-open-min-width`），确保搜索过滤不骤缩、加载更宽模型时可平滑扩展。
- **搜索框（当 `searchable` 为 `true`）**：
  - `<input type="text" role="combobox">` 携带 `aria-controls="<listboxId>"`、`aria-activedescendant="<activeOptionId>"`、`aria-autocomplete="list"`、`aria-expanded="true"`、`aria-haspopup="listbox"`、`aria-label="<searchPlaceholder>"`。
- **列表与分组（Listbox & Groups）**：
  - 列表容器具有 `id="<listboxId>"`、`role="listbox"`、`tabindex="-1"`、`aria-label="<placeholder>"`；非搜索态时由列表容器持有 `aria-activedescendant`。
  - 有标题分组使用 `role="group"` + `aria-labelledby` 关联标题节点；无标题分组使用 `role="presentation"`。
  - 每个选项具有唯一 `id`、`role="option"`、`aria-selected="true|false"`，禁用项携带 `aria-disabled="true"`；存在描述且未使用自定义项渲染器时携带 `aria-describedby` 关联描述节点。
  - 空态提示区具有 `role="status"` 与 `aria-live="polite"`。
- **功能参数区（Feature Fields）**：
  - `switch` 字段渲染 `<button type="button" role="switch" aria-checked="true|false" aria-label="<field.label>">`。
  - `select` 字段渲染 `role="group" aria-label="<field.label>"` 及子 `<button type="button" aria-pressed="true|false">`；所有选项均不可用时回退展示 `role="status"` 占位 `—`。
- **焦点管理规则**：
  - 面板打开时将焦点移至搜索框（`searchable=true`）或 `listbox`（`searchable=false`），`searchable` 动态切换时清空查询并重新聚焦主目标。
  - 通过 `Escape`、选择模型关闭（`closeOnSelect=true`）或自定义插槽 `close()` 关闭时，将焦点恢复至触发按钮；通过点击面板外部关闭时不得抢占外部目标焦点。
  - 受控关闭请求被拒绝时，之后面板内新的焦点移动（含嵌套 open ShadowRoot）或直接将焦点切至外部控件须清除旧的恢复意图；焦点离开面板后，父级延迟关闭不能重新抢占焦点。
  - 打开态切换浮层挂载目标时，焦点监听须随实际面板重新绑定并清理原监听（包括改挂至 open ShadowRoot 或同源文档中的显式元素）；焦点判断以面板当前 ownerDocument 为准。此规则不等于承诺跨文档定位或外部点击行为。

## 4. Interaction, Keyboard & IME

- **核心交互流转表**：

| 当前状态 | 动作                          | 条件                                        | 下一状态                                                                                                                    | 事件 / 回调                                                                                   |
| -------- | ----------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 关闭态   | `toggleOpen` / 触发回车       | `disabled: false`，非受控                   | 打开态，高亮已选或首可用项                                                                                                  | `onOpenChange(true)`                                                                          |
| 关闭态   | `toggleOpen` / 触发回车       | `disabled: false`，受控（应用拒绝更新）     | 保持关闭态（内部/公开/派生快照均不变）                                                                                      | `onOpenChange(true)`                                                                          |
| 关闭态   | `toggleOpen` / `setOpen`      | `disabled: true`                            | 保持关闭态                                                                                                                  | 无                                                                                            |
| 打开态   | `selectOption(id)`            | 目标可用且 `id !== selectedValue`，非受控   | 更新选中项与解析后的 `featureValues`，返回 `{ changed: true, shouldClose: closeOnSelect }`；适配层按 `shouldClose` 协调关闭 | `onValueChange(id)` → `onChange(current, previous)`（适配层关闭时附 `onOpenChange(false)`）   |
| 打开态   | `selectOption(id)`            | 目标可用且 `id !== selectedValue`，受控拒绝 | 选中态保持原受控值，返回 `{ changed: true, shouldClose: closeOnSelect }`；适配层按 `open` 受控语义请求关闭                  | `onValueChange(id)` → `onChange(candidate, previous)`（适配层关闭时附 `onOpenChange(false)`） |
| 打开态   | `selectOption(id)`            | 目标可用且 `id === selectedValue`           | 选中态保持不变，返回 `{ changed: false, shouldClose: closeOnSelect }`；适配层按 `shouldClose` 协调关闭                      | 无（适配层关闭时附 `onOpenChange(false)`）                                                    |
| 打开态   | `selectOption(id)`            | 目标项 `disabled: true` 或不存在            | 保持原状态不变                                                                                                              | 无                                                                                            |
| 打开态   | `setFeatureValue(k, v)`       | 字段有效且值变更，非受控                    | 更新 `currentValues[k] = v`                                                                                                 | `onChange(current, previous)`                                                                 |
| 打开态   | `setFeatureValue(k, v)`       | 字段有效且值变更，受控拒绝                  | 保持原受控 `featureValues`                                                                                                  | `onChange(candidate, previous)`                                                               |
| 打开态   | `syncConfig({disabled:true})` | `disabled` 从 `false` → `true`              | 非受控关闭并清空临时搜索/高亮；受控展示收敛为关闭                                                                           | `onOpenChange(false)`                                                                         |
| 打开态   | `Escape` / 外部点击           | 面板处于打开态                              | 关闭并重置 `query` / `highlightedKey`；仅 `Escape` 恢复触发器焦点                                                           | `onOpenChange(false)`                                                                         |

- **键盘快捷键表**：

| 焦点所在区域   | 按键                    | 行为                                           |
| -------------- | ----------------------- | ---------------------------------------------- |
| Trigger        | `Enter`                 | 请求打开面板                                   |
| Search Input   | `ArrowDown` / `ArrowUp` | 循环移动高亮至下/上一个可选选项（跳过禁用项）  |
| Search Input   | `Home` / `End`          | 保留文本输入框原生光标编辑行为，不拦截         |
| Search Input   | `Enter`                 | 选中当前高亮选项（`closeOnSelect` 为真时关闭） |
| Search Input   | `Escape`                | 关闭面板并恢复焦点至触发器                     |
| Listbox        | `ArrowDown` / `ArrowUp` | 循环移动高亮至下/上一个可选选项（跳过禁用项）  |
| Listbox        | `Home` / `End`          | 跳至首个/最后一个可选选项                      |
| Listbox        | `Enter` / `Space`       | 选中当前高亮选项（`closeOnSelect` 为真时关闭） |
| Panel 任意位置 | `Escape`                | 关闭面板并恢复焦点至触发器                     |

- **IME 组合态保护（`isComposing`）**：
  - `event.isComposing === true` 或 `event.keyCode === 229` 期间，搜索框与列表容器均忽略 `ArrowDown`、`ArrowUp`、`Home`、`End`、`Enter`、`Space`、`Escape`，不误触高亮切换、选择或关闭。

## 5. Slots & Contextual Renderers

本组件无纯静态无上下文插槽，全部 5 个定制点均为 **Contextual Renderers**（对应 Vue Scoped Slots / React Render Props / Angular `ng-template` 指令）：

| 渲染点  | Vue Slot   | React Render Prop | Angular 指令             | 上下文快照与领域回调                                          | 默认降级内容                    |
| ------- | ---------- | ----------------- | ------------------------ | ------------------------------------------------------------- | ------------------------------- |
| Trigger | `#trigger` | `renderTrigger`   | `trModelSelectorTrigger` | `{ option, label, open, featureValues, text }`                | 图标 + `triggerText` + 箭头图标 |
| Header  | `#header`  | `renderHeader`    | `trModelSelectorHeader`  | `{ option, query, close }`                                    | 不渲染头部容器                  |
| Item    | `#item`    | `renderItem`      | `trModelSelectorItem`    | `{ option, selected, highlighted }`                           | 图标 + 标题 + 描述 + 勾选图标   |
| Empty   | `#empty`   | `renderEmpty`     | `trModelSelectorEmpty`   | `{ query }`                                                   | 无数据图标 + `emptyText`        |
| Footer  | `#footer`  | `renderFooter`    | `trModelSelectorFooter`  | `{ option, query, close, values, setFeatureValue, disabled }` | 当 `fields.length > 0` 渲染字段 |

- **自定义结构权责边界**：
  - **组件负责**：维护外层 `<button type="button" aria-haspopup="listbox" aria-expanded aria-controls>`、`role="listbox"`、`role="option"`（含 `aria-selected`、`aria-disabled`、`data-model-selector-option-key`）、选项 `click`/`mousedown`/`mouseenter` 监听、浮层定位、外部点击关闭及焦点流转。
  - **应用（自定义渲染器）负责**：仅替换容器内部视觉内容；不得在 `#trigger` 或 `#item` 内部嵌套可聚焦交互按钮导致嵌套 `<button>` 违背无障碍规范；`#header` / `#footer` 中新增交互控件需自行提供可访问名称，并通过上下文提供的 `setFeatureValue` / `close` 回调驱动领域命令而非直接修改外部内部态。
  - 当使用自定义 `#item` 渲染器时，组件不再额外绑定 `aria-describedby` 指向默认描述节点，由自定义内容提供完整语义文本。
- **图标渲染契约**：
  - URL 字符串在三端统一渲染为 `<img alt="" aria-hidden="true">`；
  - Vue 支持组件对象（使用 `toRaw` 避免响应式包装开销）；React 支持组件类型（含 `forwardRef`/`memo`/`lazy`）与 `ReactNode`；Angular 仅通过 `TrSvgIconDirective` 渲染带品牌标记的 `@opentiny/tiny-robot-svgs/raw` 描述符或 `TemplateRef`，禁止直接注入未净化 SVG HTML。

## 6. Invariants & Edge Cases

1. **快照引用稳定性（`Object.is`）**：无状态变化的命令或重复相同配置的静默同步，MUST 保持 `getSnapshot()` 与 `getInternalSnapshot()` 的 `Object.is` 引用相等。
2. **历史快照不可变性**：派发状态变更后，历史快照及其嵌套 `currentValues`、`normalizedOptions`、`visibleOptions`、`groups`、`currentFields` 均保持冻结不可变。
3. **多实例隔离**：每个组件实例独立持有 Headless Store、唯一 `idPrefix` 与浮层生命周期，严禁模块级共享状态。
4. **React 并发与 StrictMode 安全**：render 阶段只调用纯函数 `store.deriveSnapshot(latestConfig)`，提交后通过 `useIsomorphicLayoutEffect` 执行 `syncConfig(..., { silentConfigOnly: true })`；在纯 Node 无 DOM 环境下可安全 `import()` 与 `renderToString`。
5. **Angular Zoneless & 宿主兼容**：Angular 组件宿主应用 `display: contents`，样式不依赖跨自定义宿主边界的 `>` 选择器；在 `provideZonelessChangeDetection()` 与 `strictTemplates: true` 下完整运行。
6. **边界条件、资源所有者与异步失效规则**：
   - 重复模型 `id` 仅保留首项；禁用或无效功能字段值被忽略；快速连续开关不遗留定位态浮层。
   - 各 DOM 与异步资源的生命周期归属如下：

| 资源                                                 | 创建与所有者       | 释放时机                     | 失效保护规则                                          |
| ---------------------------------------------------- | ------------------ | ---------------------------- | ----------------------------------------------------- |
| `FloatingController`（`autoUpdate`）                 | 框架适配层实例     | 面板关闭、宿主变化或组件卸载 | 清理后丢弃所有在途 `computePosition` 异步定位结果     |
| `observePanelMinWidth`（`ResizeObserver`）           | 框架适配层面板实例 | 面板关闭或组件卸载           | 卸载时 `disconnect()` 并重置最小宽度缓存              |
| `observeLayoutMode`（`MutationObserver`）            | 框架适配层实例     | 组件卸载                     | 卸载时 `disconnect()`，停止监听布局模式属性变更       |
| 捕获阶段 `pointerdown` / `focusin` / `focusout` 监听 | 框架适配层实例     | 面板关闭或组件卸载           | 清理后解绑 `ownerDocument` 级捕获监听器，无残留回调   |
| Portal / Teleport 浮层容器                           | 框架适配层实例     | 面板关闭或组件卸载           | 卸载时彻底移除浮层 DOM 节点，无悬空节点或 `pageerror` |

## 7. Verification & References

- **核心验收条件矩阵**：

| 验收项                     | 前提                               | 操作                                                                                                          | 可观察结果                                                                                                                      | 适用环境 / 覆盖范围                     | 对应测试                                                                                                                               |
| -------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Store 契约与静默同步       | 初始化 Core Store                  | 执行无变化命令、状态切换、`silentConfigOnly` 同步及受控拒绝                                                   | `Object.is` 快照稳定、历史快照冻结、静默同步不通知订阅者、受控值锁定                                                            | Node（Vitest + V8 ≥ 85%）               | `packages/core/tests/model-selector.test.ts`                                                                                           |
| 订阅与语义回调顺序及重入   | 非受控 Store 已订阅                | `selectOption` 并在 `onChange` 中调用 `requestClose`                                                          | 先通知 `subscribe`，再触发 `onValueChange` → `onChange` → 重入关闭                                                              | Node（Vitest）                          | `packages/core/tests/model-selector.test.ts`                                                                                           |
| 三端黑盒行为等价性         | 挂载 3 个独立消费 Demo             | 展开、搜索、分组选择、受控拒绝、自定义渲染器、主题切换与卸载                                                  | Vue 3 / React 18 / Angular 20 产生一致的 DOM/ARIA、焦点与清理结果                                                               | Chromium（Playwright 共享契约）         | `packages/test/multi-framework/model-selector.e2e.spec.ts`                                                                             |
| 键盘与 IME 组合态保护      | 面板打开，焦点在搜索框/列表        | 触发 `compositionstart` / `isComposing: true` 期间按方向键与 `Enter`                                          | 忽略快捷键不误选不关闭；组合结束后正常响应（真机原生输入法需人工/实机复核）                                                     | Node 单元 + Chromium 合成事件           | `packages/core/tests/model-selector.test.ts`、`model-selector.e2e.spec.ts`                                                             |
| 框架专属并发/Zoneless/安全 | 分别挂载三端适配层                 | React `StrictMode` + Node SSR；Angular `provideZonelessChangeDetection` 双实例 + SVG 净化；Vue CT & 类型回归  | 零告警、多实例隔离、恶意 SVG 净化、Vue 100% 向后兼容                                                                            | Node / jsdom / Chromium                 | `packages/react/tests/ModelSelector*.tsx`、`packages/angular/tests/model-selector.test.mjs`、`packages/test/component/model-selector/` |
| 样式 Token、对比度与视觉   | 构建 `@opentiny/tiny-robot-styles` | 运行样式契约检查与视觉回归                                                                                    | 亮/暗 Token 对称、无悬空/循环 `var()`、WCAG 对比度达标；视觉基线见 `packages/test/visual/scenarios.ts`（需 Linux AMD64 Docker） | Node（样式） + Linux Docker（视觉基线） | `packages/styles/scripts/check-styles.mjs`、`packages/test/visual/scenarios.ts`                                                        |
| 产物隔离与无 DOM 根入口    | `pnpm pack` 打包 5 个包            | 在无 `vue` 独立环境检验根入口无 `@floating-ui/dom` 加载、Node16 `.mts`/`.cts`、SSR 与 `ngc --strictTemplates` | 零 `vue` 依赖、Core 根入口与 `/dom` 导出零重叠、全部类型与运行时冒烟通过                                                        | Node 22 + 独立临时 `node_modules`       | `scripts/verify-multi-framework-tarballs.mjs`                                                                                          |

- Core Types & Store: [`./types.ts`](./types.ts), [`./store.ts`](./store.ts), [`./options.ts`](./options.ts), [`./featureFields.ts`](./featureFields.ts), [`./dom.ts`](./dom.ts)
- Core Unit Tests (L1): `packages/core/tests/model-selector.test.ts`（含 `assertCoreStoreInvariants` + `syncConfigBeforeAttempt`）
- 国际化验收（L1–L5）：`packages/core/tests/i18n.test.ts` 保留样例词典并验证真实中英文词包。三端分别通过 `ModelSelectorI18n.spec.ts`、`ConfigProvider.test.tsx` 与 `config-provider.test.mjs` 验证显式空字符串和嵌套覆盖，通过 `ConfigProvider.ssr.test.tsx` 验证 React 无 DOM 渲染。共享 E2E 在浮层打开时切换语言与方向，检查查询、焦点、已选模型及 ARIA。打包测试检查 Core 两种模块格式和 Vue 单组件词包入口。
- Adapter Tests (L2):
  - Vue: `packages/components/src/model-selector/index.type.test.ts`、`packages/test/component/model-selector/*.spec.ts`
  - React: `packages/react/tests/ModelSelector.test.tsx`、`packages/react/tests/ModelSelector.ssr.test.tsx`
  - Angular: `packages/angular/tests/model-selector.test.mjs`
- Shared Styles & Visual (L4): `packages/styles/src/tokens/model-selector-vars.less`、`packages/styles/src/components/model-selector.less`、`packages/test/visual/scenarios.ts`
- Cross-Framework E2E (L3): `packages/test/multi-framework/model-selector.e2e.spec.ts`
- Tarball & Isolation (L5): `scripts/verify-multi-framework-tarballs.mjs`
- Related Contracts & Decisions: [Core Store 与框架适配契约](../../../../engineering/specs/core-store-and-adapters.md), [DEC-0001](../../../../engineering/decisions/0001-headless-core-and-single-source-styles.md), [DEC-0002](../../../../engineering/decisions/0002-zero-vue-isolation-and-multi-target-svgs.md), [DEC-0003](../../../../engineering/decisions/0003-native-react-concurrent-and-angular-zoneless-apf.md), [DEC-0004](../../../../engineering/decisions/0004-layered-cross-framework-testing-and-public-entry-guards.md)
