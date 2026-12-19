---
outline: [1, 3]
---

# Anchor 锚点

用于长文档或对话中的快速定位。将目录和正文放在同一个相对定位的容器内，给每段正文设置与目录项 `id` 一致的 `data-anchor-id`，再把实际滚动的元素传给 `scrollContainer`。

## 代码示例

切换框架可同时查看下方两个示例的预览和源码。React 与 Angular 示例使用仓库内的工作区包，三端均加载共享样式。

<MultiFrameworkSwitcher />

### 章节导航

点击「发布」定位到最后一节，再向上滚动正文，观察目录高亮。示例用 `expandTrigger="manual"` 和 `expanded` 常驻目录，将 `activeOffset` 设为 0，让标题经过容器顶部时切换高亮。省略 `activeId` 时，组件自行跟踪当前章节。

<MultiFrameworkExamplePreview example="anchor-basic" title="Anchor 章节导航" :height="330">

<template #vue>

<<< ../../demos/multi-framework/anchor/basic/Demo.vue

</template>

<template #react>

<<< ../../demos/multi-framework/anchor/basic/Demo.tsx

</template>

<template #angular>

<<< ../../demos/multi-framework/anchor/basic/demo.component.ts

</template>

</MultiFrameworkExamplePreview>

### 受控搜索

输入「回滚」可通过 `searchText` 找到「发布」，输入「发」可看到标题高亮。试试没有匹配项的词，再点击「清空搜索」。父组件保存 `searchQuery`，收到变更请求后将新值传回，目录才会更新。搜索只过滤目录，正文保留所有章节。

<MultiFrameworkExamplePreview example="anchor-search" title="Anchor 受控搜索" :height="330">

<template #vue>

<<< ../../demos/multi-framework/anchor/search/Demo.vue

</template>

<template #react>

<<< ../../demos/multi-framework/anchor/search/Demo.tsx

</template>

<template #angular>

<<< ../../demos/multi-framework/anchor/search/demo.component.ts

</template>

</MultiFrameworkExamplePreview>

### BubbleList 场景（Vue）

<DocsDemo
  entry="anchor/controlled-search.vue"
  files="anchor/controlled-search.messages.ts, anchor/demo-shell.css"
/>

使用要点：

1. 目录项 `id` 与目标节点上的 `data-anchor-id` 保持一致。
2. 如果 `BubbleList` 本身承担滚动，可直接将它的 ref 作为 `scrollContainer` 来源。
3. 目录显示文案和搜索文案通过 `label / searchText / tooltipText` 配置。
4. 需要搜索时传入 `searchOptions`；需要外部同步搜索词时使用 `v-model:searchQuery`。
5. 需要点击反馈时，使用 `targetFeedbackClass / targetFeedbackDuration`。
6. 紧凑会话场景建议让 `activeOffset` 与目标节点的 `scroll-margin-top` 保持一致，避免目录激活项提前切换。

### 普通内容场景（Vue 完整示例）

<DocsDemo
  entry="anchor/basic-source.vue"
  files="anchor/basic-source.messages.ts, anchor/demo-shell.css"
/>

使用要点：

- 章节节点直接设置 `data-anchor-id`。
- 容器内滚动场景传入 `scrollContainer`。
- 建议让 `activeOffset` 与章节节点的 `scroll-margin-top` 保持一致。
- `expanded` 仅在 `expandTrigger="manual"` 时生效。

## 三端 API 对照

Vue 从 `@opentiny/tiny-robot` 导入 `TrAnchor`，React 从 `@opentiny/tiny-robot-react/anchor` 导入 `Anchor`，Angular 从 `@opentiny/tiny-robot-angular` 导入 `TrAnchorComponent`。下表中的 Angular 模板指令也需要从该包导入并加入组件的 `imports`。

| 用途 | Vue | React | Angular |
| --- | --- | --- | --- |
| 当前章节 | `v-model:activeId` | `activeId` 和 `onActiveIdChange` | `[(activeId)]` |
| 搜索词 | `v-model:searchQuery` | `searchQuery` 和 `onSearchQueryChange` | `[(searchQuery)]` |
| 展开请求 | `@update:expanded` | `onExpandedChange` | `(expandedChange)` |
| 选择目录项 | `@select` | `onSelect` | `(selected)` |
| 目录项、标记 | `#item`、`#marker` | `renderItem`、`renderMarker` | `trAnchorItem`、`trAnchorMarker` |
| 搜索区、空结果 | `#search`、`#empty` | `renderSearch`、`empty` | `trAnchorSearch`、`trAnchorEmpty` |

Angular 的 `activeIdChange` 输出类型为 `string | undefined`。开启 `strictTemplates` 时，使用 `[(activeId)]` 双向绑定的属性或信号也应允许 `undefined`。

按需加载样式时，先引入 `@opentiny/tiny-robot-styles/tokens.css`，再引入 `@opentiny/tiny-robot-styles/anchor.css`。前者提供文字颜色、字号和层级等共享变量。已引入完整样式的应用无需重复引入。

传入 `activeId` 或 `searchQuery` 后，父组件决定是否接受更新。选择事件返回原始目录项，即使目标缺失也会触发，此时不会滚动。自动展开模式下，方向键移动焦点，Enter 或空格选择，Escape 收起目录。手动模式由父组件控制展开状态。

## Props

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `items` | [`AnchorItem[]`](#anchor-item) | - | 目录项列表。组件默认使用 `item.id` 匹配 `[data-anchor-id="<id>"]`，并滚动到对应节点 |
| `scrollContainer` | `HTMLElement \| null` | `null` | 滚动容器。传入后在该容器内解析目标节点并监听其滚动；未传入时回退到页面文档滚动 |
| `activeOffset` | `number` | `120` | 激活项判定时距离滚动容器顶部的偏移量 |
| `searchQuery` | `string` | 非受控 | 搜索词。传入后进入受控模式 |
| `searchOptions` | [`AnchorSearchOptions`](#anchor-search-options) | - | 搜索区配置。不传时不显示搜索区 |
| `hoverExpandDelay` | `number` | `300` | 鼠标悬停后展开目录的延迟，单位为 ms。设为 `0` 立即展开，键盘聚焦时立即展开。 |
| `tooltipDelay` | `number` | `260` | tooltip 显示延迟，避免展开动画过程中短文本被误判为截断 |
| `activeId` | `string` | 非受控 | 当前激活项。传入后进入受控模式 |
| `expanded` | `boolean` | `false` | 展开状态。仅在 `expandTrigger="manual"` 时生效 |
| `placement` | `'left' \| 'right'` | `'right'` | 停靠位置 |
| `expandTrigger` | `'hover' \| 'manual'` | `'hover'` | 展开方式。`hover` 为自动展开，`manual` 为不自动展开 |
| `targetFeedbackClass` | `string` | - | 点击目录项后追加到目标节点上的样式类名 |
| `targetFeedbackDuration` | `number` | `700` | 目标节点样式类名保留时间，单位为毫秒 |
| `emptyText` | `string` | `'No matching items'` | 搜索无结果文案 |

## Slots

| 插槽 | 参数 | 说明 |
| --- | --- | --- |
| `item` | `{ item, segments, active, expanded, highlighted }` | 自定义目录项内容 |
| `marker` | `{ item, active }` | 自定义目录点 |
| `search` | `{ searchQuery, setSearchQuery, searchOptions }` | 自定义搜索区 |
| `empty` | - | 自定义空结果内容 |

## Events

| 事件 | 参数 | 说明 |
| --- | --- | --- |
| `update:activeId` | `value: string \| undefined` | 当前激活项变化 |
| `update:expanded` | `value: boolean` | 展开状态变化 |
| `update:searchQuery` | `value: string` | 搜索词变化 |
| `select` | item: [`AnchorItem`](#anchor-item) | 目录项被选中时触发 |

## Types

### AnchorItem {#anchor-item}

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 唯一标识，同时用于匹配目标节点 |
| `label` | `string` | 目录显示文本 |
| `searchText` | `string` | 搜索时额外匹配的文本 |
| `tooltipText` | `string` | 自定义 tooltip 文案 |
| `meta` | `Record<string, unknown>` | 自定义透传数据 |

### AnchorSearchOptions {#anchor-search-options}

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `placeholder` | `string` | 搜索框占位文案 |
| `matcher` | [`AnchorSearchMatcher`](#anchor-search-matcher) | 自定义搜索匹配逻辑 |
| `clearOnCollapse` | `boolean` | 收起时是否清空搜索词 |

### AnchorSearchMatcher {#anchor-search-matcher}

```ts
type AnchorSearchMatcher = (
  item: AnchorItem,
  searchQuery: string,
) => false | AnchorHighlightSegment[]
```

返回 `false` 表示当前项不匹配；返回高亮片段数组表示匹配成功，并使用返回结果渲染高亮内容。

## CSS 变量

下列变量可在 Anchor 容器上覆盖。引用公共主题变量的默认值会随主题变化。

| CSS 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `--tr-anchor-width-collapsed` | 折叠态宽度 | `32px` |
| `--tr-anchor-width-expanded` | 展开态宽度 | `240px` |
| `--tr-anchor-surface-radius` | 面板圆角 | `12px` |
| `--tr-anchor-item-height` | 目录项高度 | `32px` |
| `--tr-anchor-transition-duration` | 展开和收起的过渡时长 | `200ms` |
| `--tr-anchor-item-label-font-size` | 目录项文字字号 | `var(--tr-font-size-sm)` |
| `--tr-anchor-item-label-font-weight` | 目录项文字字重 | `var(--tr-font-weight-regular)` |
| `--tr-anchor-item-label-line-height` | 目录项文字行高 | `24px` |
| `--tr-anchor-item-label-letter-spacing` | 目录项文字间距 | `0px` |
| `--tr-anchor-item-radius` | 目录项圆角 | `6px` |
| `--tr-anchor-marker-width` | 目录点宽度 | `10px` |
| `--tr-anchor-marker-height` | 目录点高度 | `4px` |
| `--tr-anchor-marker-radius` | 目录点圆角 | `64px` |
| `--tr-anchor-marker-track-size` | 目录点轨道尺寸 | `8px` |
| `--tr-anchor-bg` | 面板背景色 | 浅色 `#ffffff`，深色 `#333333` |
| `--tr-anchor-border` | 面板边框色 | `transparent` |
| `--tr-anchor-shadow` | 面板阴影 | `0 4px 16px rgba(0, 0, 0, 0.08)` |
| `--tr-anchor-item-color` | 目录项文本色 | `var(--tr-text-primary)` |
| `--tr-anchor-item-color-active` | 激活目录项文本色 | `var(--tr-color-primary)` |
| `--tr-anchor-item-bg-hover` | 目录项 hover 背景色 | `var(--tr-container-bg-hover)` |
| `--tr-anchor-marker-color` | 默认目录点颜色 | 浅色 `var(--tr-text-disabled)`，深色 `var(--tr-text-secondary)` |
| `--tr-anchor-marker-color-active` | 激活目录点颜色 | `var(--tr-color-primary)` |
| `--tr-anchor-tooltip-bg` | tooltip 背景色 | 浅色 `#ffffff`，深色 `#484848` |
| `--tr-anchor-tooltip-color` | tooltip 文本色 | `var(--tr-text-primary)` |
| `--tr-anchor-tooltip-shadow` | tooltip 阴影 | `0 4px 16px rgba(0, 0, 0, 0.08)` |
| `--tr-anchor-search-bg` | 搜索框背景色 | `var(--tr-container-bg-default)` |
| `--tr-anchor-search-color` | 搜索框文本色 | `var(--tr-text-primary)` |
| `--tr-anchor-search-border` | 搜索框边框色 | `color-mix(in srgb, var(--tr-border-color-default) 42%, transparent)` |
| `--tr-anchor-search-border-focus` | 搜索框聚焦边框色 | `color-mix(in srgb, var(--tr-color-primary) 52%, transparent)` |
| `--tr-anchor-search-focus-ring` | 搜索框聚焦外环 | `color-mix(in srgb, var(--tr-color-primary) 16%, transparent)` |
| `--tr-anchor-search-radius` | 搜索框圆角 | `var(--tr-radius-md)` |
| `--tr-anchor-empty-color` | 空结果文本色 | `var(--tr-text-tertiary)` |
| `--tr-anchor-focus-ring` | 目录项聚焦外环 | `color-mix(in srgb, var(--tr-color-primary) 58%, transparent)` |
| `--tr-anchor-highlight-color` | 搜索高亮色 | `var(--tr-color-primary)` |
