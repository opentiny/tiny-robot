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
  - 交互与展示：`closeOnSelect`（默认 `true`）、`disabled`（默认 `false`）、`searchable`（默认 `false`）、`placeholder`（默认 `'选择模型'`）、`searchPlaceholder`（默认 `'搜索模型'`）、`emptyText`（默认 `'暂无可用模型'`）、`variant`（`'outline' | 'ghost' | 'muted'`）、`size`（`'small' | 'normal' | 'large'`）、`placement`（默认 `'bottom-start'`）、`offset`（默认 `8`）、`appendTo`、`panelClass`。
- **受控 / 非受控与拒绝更新语义**：
  - `value`、`open`、`featureValues` 的受控标志在实例创建时锁定（不支持运行期在受控与非受控之间切换，开发模式输出告警）。
  - 非受控模式由 Store 维护内部状态并同步触发变更回调；`defaultOpen` 初始化打开不触发 `onOpenChange`。
  - 受控模式下，用户交互仍会触发对应的变更回调（`onValueChange` / `onOpenChange` / `onChange`），但若父级未更新受控值（拒绝更新），`getSnapshot()`、`getInternalSnapshot()` 与 `deriveSnapshot(latestConfig)` 均严格保持与父级受控值一致，不发生状态漂移或假切换。
  - 当 `disabled` 从 `false` 变为 `true` 且面板处于打开态时，关闭面板并通知 `onOpenChange(false)`。
  - 模型级参数 `features` 在切换模型时按新模型字段定义与合法值回退解析（`resolveModelFeatureValues`），忽略重复 `key`、非法值及禁用选项。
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

## 4. Interaction, Keyboard & IME

- **打开与关闭**：点击触发器切换开闭；触发器聚焦时按 `Enter` 请求打开；点击外部指针（捕获阶段 `pointerdown`）关闭且不恢复触发器焦点；面板关闭时重置临时搜索词与高亮态。
- **高亮与选择**：
  - 打开时默认高亮当前已选且未禁用项，否则高亮首个可选（非禁用）项。
  - 鼠标悬停非禁用选项更新高亮；选项 `mousedown` 阻止默认焦点转移避免搜索框失焦。
  - 点击或确认禁用选项不触发选择、不关闭面板、不触发 `change` 回调。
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

- **图标渲染契约**：
  - URL 字符串在三端统一渲染为 `<img alt="" aria-hidden="true">`；
  - Vue 支持组件对象（使用 `toRaw` 避免响应式包装开销）；React 支持组件类型（含 `forwardRef`/`memo`/`lazy`）与 `ReactNode`；Angular 仅通过 `TrSvgIconDirective` 渲染带品牌标记的 `@opentiny/tiny-robot-svgs/raw` 描述符或 `TemplateRef`，禁止直接注入未净化 SVG HTML。

## 6. Invariants & Edge Cases

1. **快照引用稳定性（`Object.is`）**：无状态变化的命令或重复相同配置的静默同步，MUST 保持 `getSnapshot()` 与 `getInternalSnapshot()` 的 `Object.is` 引用相等。
2. **历史快照不可变性**：派发状态变更后，历史快照及其嵌套 `currentValues`、`normalizedOptions`、`visibleOptions`、`groups`、`currentFields` 均保持冻结不可变。
3. **多实例隔离**：每个组件实例独立持有 Headless Store、唯一 `idPrefix` 与浮层生命周期，严禁模块级共享状态。
4. **React 并发与 StrictMode 安全**：render 阶段只调用纯函数 `store.deriveSnapshot(latestConfig)`，提交后通过 `useIsomorphicLayoutEffect` 执行 `syncConfig(..., { silentConfigOnly: true })`；在纯 Node 无 DOM 环境下可安全 `import()` 与 `renderToString`。
5. **Angular Zoneless & 宿主兼容**：Angular 组件宿主应用 `display: contents`，样式不依赖跨自定义宿主边界的 `>` 选择器；在 `provideZonelessChangeDetection()` 与 `strictTemplates: true` 下完整运行。
6. **边界条件与卸载清理**：
   - 重复模型 `id` 仅保留首项；禁用或无效功能字段值被忽略；快速连续开关不遗留定位态浮层。
   - 卸载或关闭面板时必须断开 `autoUpdate`、`ResizeObserver`、`MutationObserver`、捕获阶段 `pointerdown` / `focusin` 监听、延时重置计时器，并彻底移除 Portal 浮层节点，不产生未捕获异常。

## 7. Verification & References

- Core Types & Store: [`./types.ts`](./types.ts), [`./store.ts`](./store.ts), [`./options.ts`](./options.ts), [`./featureFields.ts`](./featureFields.ts), [`./dom.ts`](./dom.ts)
- Core Unit Tests (L1): `packages/core/tests/model-selector.test.ts`（含 `assertCoreStoreInvariants`）
- Adapter Tests (L2):
  - Vue: `packages/components/src/model-selector/index.type.test.ts`、`packages/test/component/model-selector/*.spec.ts`
  - React: `packages/react/tests/ModelSelector.test.tsx`
  - Angular: `packages/angular/tests/model-selector.test.mjs`
- Shared Styles (L4): `packages/styles/src/tokens/model-selector-vars.less`、`packages/styles/src/components/model-selector.less`
- Cross-Framework E2E (L3): `packages/test/multi-framework/model-selector.e2e.spec.ts`
- Tarball & Isolation (L5): `scripts/verify-multi-framework-tarballs.mjs`
- Related Guides & PRs: [Multi-Framework Component Dev Skill](../../../../.agents/skills/multi-framework-component-dev/SKILL.md), [Testing Standard](../../../../.agents/skills/multi-framework-component-dev/references/testing-standard.md), PR #534, PR #538, PR #544
