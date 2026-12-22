---
outline: [1, 4]
---

# Bubble 气泡组件

## 概览

Bubble 用于展示单条消息或消息列表，适合聊天、AI 流式回复以及需要自定义内容渲染的场景。它既可以独立展示气泡，也可以通过 `BubbleList` 和 `BubbleProvider` 组合管理分组、渲染器与共享配置。

### 适用场景

主要解决以下问题：

- **消息展示**：支持文本、图片、Markdown 等多种内容类型的渲染
- **流式输出**：支持流式文本展示，适用于 AI 对话场景
- **消息分组**：支持将连续相同角色的消息合并显示
- **自定义渲染**：通过渲染器系统支持自定义内容渲染逻辑
- **状态管理**：支持消息状态管理，用于存储 UI 相关的数据

## 用法示例

传入 `content` 即可展示一条使用默认外观的消息。

<DocsDemo entry="bubble/basic.vue" title="基础气泡" description="使用 content 展示一条默认气泡消息。" />

### 外观与生成状态

#### 头像和位置

通过 `avatar` 设置自定义头像，通过 `placement` 设置位置，提供了 `start`、`end` 两个选项

<DocsDemo entry="bubble/avatar-and-placement.vue" title="头像和位置" description="为不同角色配置头像，并使用 placement 控制气泡对齐方向。" />

#### 气泡形状

通过 `shape` 设置气泡形状。目前提供了 `rounded`、`corner` 和 `none` 三个选项。默认为 `corner`，可以使用 css 变量来设置圆角

- rounded 形状气泡圆角 `--tr-bubble-box-shape-rounded-radius`
- corner 形状气泡圆角 `--tr-bubble-box-shape-corner-radius`。这个 CSS 变量只会设置 corner 一个角的圆角，另外3个角则使用的 `--tr-bubble-box-shape-rounded-radius` 的值
- none 形状气泡圆角 `--tr-bubble-box-border-radius`

<DocsDemo entry="bubble/shape.vue" title="气泡形状" description="对比 corner、rounded 和 none 三种气泡形状。" />

#### 加载状态

通过 `loading` 设置加载中状态

<DocsDemo entry="bubble/loading.vue" title="加载状态" description="使用 loading 展示消息生成前的等待状态。" />

#### 流式文本

`content` 属性是响应式的，动态设置 `content` 即可实现流式文本

<DocsDemo entry="bubble/streaming.vue" title="流式文本" description="持续更新响应式 content，模拟 AI 回复逐步生成的过程。" />

### 内容类型与解析

#### 渲染 Markdown

Bubble 提供 `BubbleRenderers.Markdown` 渲染器。使用前需要在应用中安装 `markdown-it` 和 `dompurify`；单个 Bubble 可以通过 `fallback-content-renderer` 配置，列表或组件树则推荐由 `BubbleProvider` 统一配置。

::: code-group

```bash [pnpm]
pnpm add markdown-it dompurify
```

```bash [yarn]
yarn add markdown-it dompurify
```

```bash [npm]
npm install markdown-it dompurify
```

:::

<DocsDemo entry="bubble/markdown.vue" title="Markdown 内容" description="配置 Markdown 渲染器展示格式化文本。" />

#### 图片渲染

Bubble 组件支持渲染图片内容。当 `content` 为数组且包含 `type: 'image_url'` 的内容项时，会自动使用 Image 渲染器。

图文混合时，可以通过 `contentRenderMode` 控制渲染方式：

- `'single'` 模式：文本和图片在同一个 box 中渲染
- `'split'` 模式：每个内容项（文本或图片）单独一个 box

<DocsDemo entry="bubble/image.vue" title="图片与图文混排" description="使用固定的公开图片展示多图，以及图片位于文本前后的混合内容。" />

#### 内容渲染模式

通过 `contentRenderMode` 设置内容渲染模式：

- `'single'`（默认）：所有内容在一个 box 中渲染
- `'split'`：当 `content` 为数组时，每个内容项单独一个 box

<DocsDemo entry="bubble/content-render-mode.vue" title="内容渲染模式" description="对比 single 与 split 模式处理数组内容时的布局差异。" />

> **注意**：`'single'` 模式会将所有内容在一个 box 中渲染（默认）。`'split'` 模式会在 `content` 为数组时，将每个内容项单独一个 box 渲染。

#### 内容解析器

通过 `contentResolver` 可以自定义内容解析逻辑，用于从消息的其他字段提取内容。

<DocsDemo entry="bubble/content-resolver.vue" title="自定义内容解析" description="使用 contentResolver 从消息的自定义字段中提取展示内容。" />

> **注意**：默认情况下，组件使用 `message.content` 作为内容。如果需要自定义内容解析逻辑（例如从其他字段提取内容），可以通过 `contentResolver` 属性传入自定义函数。

#### 插槽扩展

气泡组件提供了多个插槽，分别是 `prefix` 插槽, `suffix` 插槽、`content-footer` 插槽 和 `after` 插槽

<DocsDemo entry="bubble/slots.vue" title="插槽扩展" description="通过 prefix、suffix、content-footer 和 after 插槽扩展气泡区域。" />

#### Schema 卡片渲染

<DocsDemo
  entry="bubble/schema-render.vue"
  files="bubble/schema-card.ce.vue"
  title="Schema 卡片渲染"
  description="将结构化消息匹配到自定义卡片渲染器。"
  playground="false"
/>

### BubbleList 列表与分组

#### 基础列表

<DocsDemo entry="bubble/list.vue" title="基础消息列表" description="使用 BubbleList 按角色配置连续的聊天消息。" />

#### 分组策略

BubbleList 支持多种分组策略。分组时，连续的 `hidden` 消息会归为同一组。

**连续分组（consecutive）**

连续相同角色的消息会被合并为一组。

<DocsDemo entry="bubble/list-consecutive.vue" title="连续角色分组" description="将相邻且角色相同的消息合并为一组。" />

**自定义分组函数**

可以通过自定义函数实现更灵活的分组逻辑。

<DocsDemo entry="bubble/list-custom-group.vue" title="自定义分组" description="使用分组函数按应用规则组织消息。" />

**数组内容的展示**

当消息的 `content` 为数组时，每一项的渲染方式由 `contentRenderMode` 与**当前组的消息条数**共同决定：

- 若 `contentRenderMode` 为 `'split'` **且** 当前组仅包含 1 条消息，则数组的每一项会单独渲染为一个 box。
- 若不满足上述条件（例如为 `'single'` 模式，或组内有多条消息），则不会按数组项拆成多个 box，所有内容在同一 box 内渲染。

下方示例中，第一个气泡为单条消息且 `content` 为数组、`contentRenderMode="split"`，因此出现多个 box；其余气泡为单条消息且 `content` 为字符串，或组内有多条消息，因此每个气泡一个 box。

<DocsDemo entry="bubble/list-array-content.vue" title="列表中的数组内容" description="观察分组数量与 contentRenderMode 共同决定数组内容的渲染方式。" />

#### 隐藏角色

角色配置中使用 `hidden` 来隐藏这个角色的所有消息

<DocsDemo entry="bubble/list-hidden.vue" title="隐藏指定角色" description="通过角色配置隐藏不需要展示的消息。" />

#### 自动滚动

通过 `autoScroll` 属性启用自动跟随。BubbleList 会观察实际渲染内容的尺寸；图片、Markdown、自定义渲染器等异步内容增高时，只要仍处于跟随状态，就会继续滚动到底部。

<DocsDemo entry="bubble/list-auto-scroll.vue" title="消息列表自动滚动" description="添加消息或异步加载固定的外部图片时，观察列表在接近底部时的自动跟随。" />

> **注意**：自动跟随遵循以下规则：
>
> 1. 用户向上滚动并离开底部后，自动跟随会暂停，避免打断阅读。
> 2. 用户重新滚动到底部后，自动跟随会恢复。
> 3. `autoScroll` 支持响应式切换；关闭时暂停自动行为，再次开启时会恢复此前保留的跟随意图。
> 4. 当最后一条消息的 `role` 为 `'user'` 时，会使用平滑滚动（`smooth`）滚动到底部，确保用户能立即看到自己发送的内容。

#### useAutoScroll

`useAutoScroll` 用于在内容增长时自动跟随到底部，向上浏览时暂停跟随。分别传入滚动容器和承载全部内容的元素：

```ts
import { useAutoScroll } from '@opentiny/tiny-robot'
import { ref } from 'vue'

const scrollRef = ref<HTMLElement | null>(null)
const contentRef = ref<HTMLElement | null>(null)
const enabled = ref(true)

const { scrollToBottom, arrivedState } = useAutoScroll({
  scrollRef,
  contentRef,
  enabled,
  scrollOnMount: true,
  scrollThrottle: 0,
  bottomThreshold: 20,
})
```

| 参数              | 类型                        | 默认值 | 说明                                                       |
| ----------------- | --------------------------- | ------ | ---------------------------------------------------------- |
| `scrollRef`       | `MaybeComputedElementRef`   | —      | 产生滚动条的容器元素。                                     |
| `contentRef`      | `MaybeComputedElementRef`   | —      | 滚动容器内承载全部内容的元素；其尺寸变化用于触发自动跟随。 |
| `enabled`         | `MaybeRefOrGetter<boolean>` | `true` | 是否启用自动跟随，支持响应式切换。                         |
| `scrollOnMount`   | `boolean`                   | `true` | 挂载时是否滚动到底部。                                     |
| `scrollThrottle`  | `number`                    | `0`    | 滚动事件节流时间，单位为毫秒。                             |
| `bottomThreshold` | `number`                    | `20`   | 判断是否接近底部的距离阈值，单位为像素。                   |

| 返回值           | 类型                                           | 说明                                    |
| ---------------- | ---------------------------------------------- | --------------------------------------- |
| `pause`          | `() => void`                                  | 暂停自动跟随，适用于跳转到指定消息。 |
| `scrollToBottom` | `(behavior?: ScrollBehavior) => Promise<void>` | 滚动到底部并恢复跟随；不受 `enabled` 限制。 |
| `arrivedState`   | `UseScrollReturn['arrivedState']`              | 当前是否到达各滚动边界的响应式状态。    |

旧的位置参数签名仍为兼容性保留，但已弃用：

```ts
useAutoScroll(scrollRef, source, {
  contentTarget: contentRef,
  // 其他滚动配置
})
```

其中 `source` 是旧版业务数据变化信号。新代码应使用对象参数和 `contentRef`，让自动滚动由实际 UI 尺寸变化驱动。

### 渲染器架构与扩展

Bubble 组件采用渲染器架构，支持灵活的内容渲染和自定义扩展。渲染器系统分为两种类型：

- **Box 渲染器**：用于渲染消息的外层容器（box），控制气泡的样式和布局
- **Content 渲染器**：用于渲染消息的具体内容，如文本、图片、Markdown 等

#### 渲染器匹配机制

渲染器通过匹配规则来选择，匹配过程如下：

1. 按照优先级排序所有匹配规则（`priority` 值越小优先级越高）
2. 依次执行每个规则的 `find` 函数，找到第一个返回 `true` 的规则
3. 使用该规则对应的渲染器
4. 如果没有匹配到任何规则，使用 fallback 渲染器

#### 渲染器配置层级

渲染器配置支持三个层级，优先级从高到低：

1. **Prop 级别**：通过 `Bubble` 的 `fallback-box-renderer` 和 `fallback-content-renderer` 属性配置，只对当前组件生效
2. **Provider 级别**：通过 `BubbleProvider` 的 `box-renderer-matches`、`content-renderer-matches`、 `fallback-box-renderer` 和 `fallback-content-renderer` 属性配置，在整个组件树中生效
3. **Default 级别**：内置的默认渲染器和匹配规则

**设置 Fallback 渲染器**

当无法匹配到合适的渲染器时，会使用 fallback 渲染器。上面的[渲染 markdown 示例](#渲染-markdown)中，就是通过 `fallback-content-renderer` 属性设置的 `BubbleRenderers.Markdown` 渲染器。

```vue
<template>
  <tr-bubble :content="mdContent" :fallback-content-renderer="BubbleRenderers.Markdown"></tr-bubble>
</template>
```

#### 通过 BubbleProvider 配置渲染器

`BubbleProvider` 组件提供了 `box-renderer-matches` 和 `content-renderer-matches` 属性，用于设置渲染器匹配规则。通过 BubbleProvider 配置的渲染器会在整个组件树中生效，适合全局配置。

<DocsDemo entry="bubble/provider-renderer.vue" title="Provider 渲染器配置" description="在 BubbleProvider 中配置匹配规则，让整个组件树复用自定义渲染器。" />

#### 通过 BubbleProvider 统一注入 attributes

除了配置渲染器，`BubbleProvider` 还支持通过 `box-attributes` 和 `content-attributes` 为 Box / Content 统一注入 attributes。

- `box-attributes` 的作用域是一个 Box，对应参数为 `(messages, content, contentIndex)`
- `content-attributes` 的作用域是单个 Content，对应参数为 `(message, content, contentIndex)`
- 两个属性都支持传入静态对象，或返回 attributes 的函数

适合用于统一添加 `data-*` 标记、埋点字段、测试选择器等通用属性，而不需要依赖所有消息都匹配某个自定义渲染器。

<DocsDemo
  entry="bubble/provider-attributes.vue"
  title="Provider Attributes"
  description="统一为 Box 和 Content 注入 data 属性，并与匹配规则中的 attributes 合并。"
/>

> `BubbleProvider` 注入的 attributes 会在对应的 Box / Content 上统一生效；如果某个匹配规则本身也配置了 `attributes`，会在 Provider attributes 的基础上继续合并。

多条消息合并为一张 Skill 卡片时，`content-attributes` 回调的 `message` 是卡片中首次调用 Skill 的消息的浅拷贝。非空白的 `reasoning_content` 会先从副本中移除。`content` 是解析后用于匹配工具渲染器的第一个内容项，`contentIndex` 为 `0`。

#### 渲染器匹配优先级

匹配规则可以使用 `priority` 属性来设置优先级，值越小优先级越高。系统提供了以下优先级常量：

- `BubbleRendererMatchPriority.LOADING`: -1

  通常基于 `message.loading` 判断，用于加载状态渲染器。例如：`{ loading: true }`

- `BubbleRendererMatchPriority.NORMAL`: 0

  普通渲染器的默认优先级。未设置优先级时，默认使用该优先级

- `BubbleRendererMatchPriority.CONTENT`: 10

  通常基于 `message.content` 判断。例如：`{ content: [{ type: 'image_url', image_url: 'xxx' }] }`

- `BubbleRendererMatchPriority.ROLE`: 20

  通常基于 `message.role` 判断。例如：`{ role: 'tool' }`

> **注意**：渲染器匹配时，优先级数值越小优先级越高。自定义渲染器应该根据匹配条件选择合适的优先级。

#### 内置渲染器

组件内置了以下渲染器，可以通过 `BubbleRenderers` 访问：

- [`BubbleRenderers.AskUser`](#askuser) - AskUser 问题收集与确认渲染器
- `BubbleRenderers.Box` - 默认 Box 渲染器
- `BubbleRenderers.Text` - 文本内容渲染器（默认 Content 渲染器）
- `BubbleRenderers.Image` - 图片渲染器
- `BubbleRenderers.Markdown` - Markdown 渲染器
- `BubbleRenderers.Loading` - 加载状态渲染器
- `BubbleRenderers.Reasoning` - 推理内容渲染器
- `BubbleRenderers.Tool` - 单个工具调用渲染器
- `BubbleRenderers.Tools` - 工具调用列表渲染器
- `BubbleRenderers.ToolRole` - 工具角色消息渲染器
- `BubbleRenderers.Error` - 消息级错误渲染器

错误渲染器默认关闭。需要根据 `message.state.error` 渲染内置错误视图时，通过 `BubbleProvider` 显式启用：

<DocsDemo entry="bubble/error.vue" title="错误消息" description="显式启用内置 Error 渲染器，并重复切换消息级错误状态。" />

自定义错误渲染器接收 `{ message }`，不接收 `contentIndex`。省略 `errorRenderer` 或传入 `null` 时，不渲染独立的消息级错误视图。

<DocsDemo entry="bubble/reasoning.vue" title="推理内容渲染器" description="使用内置 Reasoning 渲染器展示可展开的推理内容。" />

<DocsDemo entry="bubble/tools.vue" title="工具调用渲染器" description="点击工具卡片的标题行可展开或收起调用详情。" />

工具描述超过一行时会自动截断，鼠标悬停在描述上可以通过原生提示查看完整内容。

可以启用 [Skill 卡片](#skill-activity)，把连续的 Skill 调用合并展示。

#### 实现自定义渲染器

**Content 渲染器**

Content 渲染器接收 `BubbleContentRendererProps` 作为 props，包含 `message` 和 `contentIndex`。最简单的渲染器只需要消费当前消息内容，并把外部传入的 attributes 绑定到自己的根节点上。

```vue
<!-- CustomContentRenderer.vue -->
<script setup lang="ts">
import type { BubbleContentRendererProps } from '@opentiny/tiny-robot'

defineProps<BubbleContentRendererProps>()
</script>

<template>
  <div class="custom-content" v-bind="$attrs">
    {{ message.content }}
  </div>
</template>
```

当一个渲染器会拆出部分字段单独渲染，同时还要继续渲染剩余内容时，可以实现为复合渲染器。典型场景是 `reasoning_content + content` 或 `tool_calls + content`：

- 使用 `useOmitMessageFields(props, fields)` 从消息中剥离已经消费的字段，避免递归时再次命中同一个渲染器
- 使用 `useBubbleContentRenderer(restMessage, contentIndex)` 为剩余消息重新选择渲染器
- 内部递归渲染时传入 `renderer.attributes`，保证 `BubbleProvider` / match 注入的 attributes 不丢失
- 多根节点组件需要 `inheritAttrs: false`，并把 `$attrs` 显式绑定到当前渲染器真正代表的 DOM 节点上

下方示例中，`contentAttributes` 使用函数形式，并根据 `message.reasoning_content` 分发不同属性；match 的 `attributes` 会落到自定义推理块上，递归渲染普通 `content` 时会重新计算并传递新的 `contentAttributes`。

<DocsDemo
  entry="bubble/custom-composite-renderer.vue"
  files="bubble/RecursiveReasoningRenderer.vue"
  title="复合内容渲染器"
  description="拆分推理字段并递归渲染剩余内容，同时保留 Provider 注入的 attributes。"
/>

**Box 渲染器示例**

Box 渲染器接收 `BubbleBoxRendererProps` 作为 props，包含 `placement` 和 `shape`，并通过插槽渲染内容。

```vue
<script setup lang="ts">
import type { BubbleBoxRendererProps } from '@opentiny/tiny-robot'

defineProps<BubbleBoxRendererProps>()
</script>

<template>
  <div class="custom-box" :data-placement="placement" :data-shape="shape">
    <slot />
  </div>
</template>
```

**配置自定义渲染器**

配置自定义渲染器有两种方式：

**方式一：通过 BubbleProvider 配置匹配规则**（推荐用于全局配置）

前文的 [Provider 渲染器配置](#通过-bubbleprovider-配置渲染器) 已展示全局匹配规则的完整接入方式。

**方式二：通过 fallback 属性配置**（用于单个组件）

<DocsDemo entry="bubble/custom-renderer.vue" title="Fallback 渲染器" description="为单个 Bubble 配置自定义 fallback Box 与 Content 渲染器。" />

**注意事项**

- 使用 `markRaw` 包装渲染器组件，避免 Vue 的响应式处理
- 为了不修改源数据内部内容和结构，UI 相关的数据应放在消息的 `state` 属性中
- Box 渲染器的 `find` 函数签名：`(messages, content, contentIndex, context) => boolean`。Box 仅包含一条消息时，single 模式下的 `content` 为第一项、`contentIndex` 为 `0`，split 模式下则为当前项及其索引；需要判断完整内容时，使用 `context.resolvedMessageContent`
- Content 渲染器的 `find` 函数签名：`(message, content, contentIndex) => boolean`，`content` 为统一化后的 `ChatMessageContentItem`
- 在 Content 渲染器中可使用 `useMessageContent(props)` 获取当前 `content` 和 `contentText`，以正确处理 `contentIndex` 与数组内容
- 多根节点或复合渲染器应使用 `inheritAttrs: false`，并显式决定 `$attrs` 绑定到哪个节点；不要把同一份 attributes 复制到多个兄弟节点上，避免重复 `id`、ARIA 或测试选择器

### 交互与状态管理

如果你希望在 Bubble 内部（例如自定义 Content 渲染器中）向外通知交互行为，可以使用 `useBubbleEventFn()` 触发 `bubble-event`。事件会从当前渲染器逐层透传到外层的 `Bubble` / `BubbleList`，应用可以统一监听并处理。

Bubble 也支持通过 `state` 属性存储 UI 相关的数据，例如展开状态、点赞状态等。这些状态不会写入消息内容本身，适合放置只影响渲染表现的交互数据。

Bubble 内部统一通过 `bubble-event` 抛出渲染器交互事件。状态变化本身也是一种特定事件，事件名为 `state:update`；对于常见的 UI 状态更新场景，可以使用 `useBubbleStateChangeFn()` 这个便捷 API，它会自动触发 `name` 为 `state:update` 的 `bubble-event`：

```ts
const handleStateChange = useBubbleStateChangeFn()

handleStateChange('expanded', true)
```

这等价于发出：

```ts
const emitBubbleEvent = useBubbleEventFn()

emitBubbleEvent({
  name: 'state:update',
  payload: { key: 'expanded', value: true },
})
```

外层 `Bubble` / `BubbleList` 会收到 `bubble-event`；当事件名为 `state:update` 时，还会额外触发 `state-change` 这个便捷事件，应用可以直接在事件回调中把新的 `key` / `value` 同步回消息的 `state`。

如果渲染器需要抛出不直接修改 UI 状态的普通交互事件，可以使用 `useBubbleEventFn()`：

```ts
const emitBubbleEvent = useBubbleEventFn()

emitBubbleEvent({
  name: 'demo:apply-to-input',
  payload: { text: '...' },
})
```

组件内置的部分渲染器也会使用同一事件机制触发状态更新，例如 Reasoning 渲染器的展开/收起、Tool 渲染器的详情展开/收起。

<DocsDemo entry="bubble/state-change.vue" title="状态更新与事件透传" description="从渲染器发出 bubble-event，并由外层同步 state:update 产生的新状态。" />

> **注意**：`state-change` 是针对 `bubble-event` 中 `state:update` 提供的便捷事件，只负责通知外部更新 UI 状态。若状态没有同步回传给消息的 `state` 属性，渲染器下一次渲染时不会保留该状态。

### 工具调用确认

该示例只使用 Bubble 和 `@opentiny/tiny-robot-kit`。页面加载后会自动发起一次模拟工具调用；完成允许或拒绝后，还可以点击“再次发起审批”重复演示。消息列表会在限定高度的区域内滚动，顶部操作区始终保持可见。

<DocsDemo
  entry="bubble/tool-approval.vue"
  title="确认工具调用"
  description="工具等待执行时，用户可以允许或拒绝本次调用。"
/>

如果应用使用 `toolPlugin`，可以将它加入 `useMessage` 的 `plugins`，并通过 `shouldPauseToolCall` 控制哪些工具需要用户确认：

```ts
import { TOOL_REJECT_COMMAND, TOOL_RESUME_COMMAND, toolPlugin, useMessage } from '@opentiny/tiny-robot-kit'

const message = useMessage({
  responseProvider,
  plugins: [
    toolPlugin({
      getTools,
      callTool,

      // 根据工具名称、参数或用户权限决定是否需要确认
      shouldPauseToolCall: (toolCall) => toolCall.function.name === 'send_email',
    }),
  ],
})
```

当 `shouldPauseToolCall` 返回 `true` 时，Kit 会将工具状态设置为 `awaiting-approval`，普通工具卡片和 Skill 卡片都会显示「允许」和「拒绝」。应用通过 `bubble-event` 接收用户决定，再将对应的命令和 `toolCallId` 转发给 Kit。

- 有效调用等待确认时，点击「允许」触发 `tool-call:resume`，点击「拒绝」触发 `tool-call:reject`。两个事件的 payload 都是 `{ toolCallId: string }`。
- 应用将 `toolCallId` 和对应命令传给 `message.dispatchCommand` 或当前会话的 `engine.dispatchCommand`。Kit 随后负责执行工具或标记为 `denied`，更新 tool 消息，并继续当前回合。
- 应用负责处理命令的异步错误，并根据需要展示处理中、成功或失败状态。

```ts
if (event.name !== 'tool-call:resume' && event.name !== 'tool-call:reject') {
  return
}

const payload = event.payload
if (!payload || typeof payload !== 'object' || !('toolCallId' in payload)) {
  return
}

const { toolCallId } = payload as { toolCallId?: unknown }
if (typeof toolCallId !== 'string' || !toolCallId) {
  return
}

const command = event.name === 'tool-call:resume' ? TOOL_RESUME_COMMAND : TOOL_REJECT_COMMAND
await message.dispatchCommand(command, { toolCallId })
```

如果使用 `useConversation`，事件处理方式相同，只需要将命令发送给当前会话的引擎：

```ts
await activeConversation.value?.engine.dispatchCommand(command, { toolCallId })
```

`BubbleProvider` 的 `store.toolCallDefaultStatus` 只为未显式设置状态的工具调用提供显示默认值。Kit 根据 `shouldPauseToolCall` 决定是否暂停执行。

更详细的 `toolPlugin` 配置和命令说明，请参考 [工具插件 API](../tools/message)。

#### AskUser {#askuser}

AskUser 将模型返回的 `ask_user` 工具调用渲染为表单，支持文本、单选、多选和自定义回答。

使用默认内容解析器时，Bubble 可直接从 assistant 消息的 `tool_calls` 中解析 `ask_user`。`function.arguments` 为包含 `questions` 的 JSON 字符串，具体配置见下方示例和 [AskUser 协议](../tools/message#askuser-协议)。

对 Kit 管理的工具调用，合成表单会等待 `state.askUserRuntime.toolCallId` 对应的 `state.toolCall` 状态进入 `awaiting-approval` 后再显示；Kit 已附加表单但调用尚未就绪时，表单保持禁用。独立使用 Bubble 时，也可以直接传入 `AskUserContent`。

表单状态由应用维护，需监听 Bubble 发出的 `state-change`，将新状态写回消息的 `state`。单个表单的状态保存在 `state.askUser` 中，类型为 `AskUserState`；多个表单则使用按交互 ID 索引的 `AskUserStateMap`。

表单处于 `error` 状态时，输入和步骤导航会锁定，需通过“重试”恢复；设置 `retryable: false` 后不提供重试入口。

##### 场景一：单选或自定义回答

设置 `multiSelect: false` 时用户最多选择一个候选答案；`allowCustom: true` 会额外提供自定义输入，用户可以选择一个候选项，也可以填写候选项之外的答案。

<DocsDemo
  entry="bubble/ask-user-choice.vue"
  title="单选或自定义回答"
  description="选择预发布或生产环境，也可以输入其他发布环境。"
/>

##### 场景二：多选

设置 `multiSelect: true` 后，用户可以同时选择多个候选项。本例用于选择发布涉及的服务。

<DocsDemo
  entry="bubble/ask-user-multiple.vue"
  title="多选服务"
  description="一次选择本次发布涉及的多个服务。"
/>

##### 场景三：多步骤问答

一组彼此独立的问题可以同时包含自由文本和确认题。确认题使用单选选项表达，答案会以选中的标签返回。可通过 `summary` 设置步骤条短标题，`question` 用于展示完整问题描述。

<DocsDemo
  entry="bubble/ask-user-text-confirm.vue"
  title="文本说明与巡检确认"
  description="填写变更说明，并选择发布后是否需要巡检摘要。"
/>

##### 场景四：接入 Kit 与提前提交

通过 `toolPlugin({ askUser: true })` 注册 AskUser 工具，Kit 收到调用后会暂停并等待用户回答。使用 `useAskUserRuntime(message)` 处理 `state-change` 和 `bubble-event`，提交后由 Kit 校验答案、恢复工具调用，并将结果返回模型继续回复。

因轮数限制取消的调用不会显示可提交表单；已终止的 AskUser 表单会根据工具状态保持只读。

本例中，填写发布环境和涉及服务后，可在“变更说明”步骤点击“跳过”提前提交。已填答案会保留，未答题标记为 `skipped`，随后可查看工具恢复后的模型回复。

<DocsDemo
  entry="bubble/ask-user-kit.vue"
  files="bubble/ask-user-kit.ts"
  title="接入 Kit 与提前提交"
  description="真实模拟工具调用暂停、提前结束 AskUser、恢复工具和模型后续回复。"
/>

### Skill 卡片 {#skill-activity}

默认逐条展示工具调用。在 `TrBubbleProvider` 上设置 `skill-card` 后，`BubbleList` 会把同一气泡内连续的 Skill 调用和中间的思考折叠成一张卡片。普通工具按原顺序显示，并分隔前后的 Skill 卡片。

```vue
<script setup lang="ts">
import { TrBubbleList, TrBubbleProvider, type BubbleMessage } from '@opentiny/tiny-robot'

defineProps<{ messages: BubbleMessage[] }>()
</script>

<template>
  <tr-bubble-provider skill-card>
    <tr-bubble-list :messages="messages" />
  </tr-bubble-provider>
</template>
```

使用 `TrChat` 或 `TrChatUI` 时，将 `ui.bubble.bubbleProvider.skillCard` 设为 `true`。

选择场景后点击「播放」，再展开卡片查看步骤。示例在浏览器内模拟 SSE 响应。

- **连续调用**展示从加载 Skill、查找文件到读完 `references/guide.md` 的过程。最终摘要为「已读取 1 个文件」。
- **混合工具**展示同一条助手消息包含思考、正文、Skill 调用和普通工具时的展示顺序。
- **读取失败**展示找不到文件时的卡片状态。切换回「连续调用」并播放可重新查看成功流程。

<DocsDemo entry="bubble/skill-activity.vue" title="Skill 调用与普通工具的展示" />

- 标题优先使用工具参数中的 Skill 名称，缺省时从工具结果补充。进行中显示最近一个，结束后按首次出现的顺序去重，用「·」分隔。空间不足时，标题末尾的 `+N` 表示省略的名称数量。单个名称过长时以省略号截断。悬停标题可查看完整名称。
- 卡片内的思考默认只显示一行，点击可展开全文。思考进行时，右侧显示「正在思考」。

卡片从 `role: 'assistant'` 消息的 `tool_calls` 中识别 `select_skills`、`load_skills`、`list_skill_files` 和 `read_skill_file`。

用 `Bubble` 展示单条助手消息，用 `BubbleList` 合并同组内的调用。自行组装消息时，为每次调用分配唯一 ID，并将对应的 `role: 'tool'` 结果放在调用之后，通过 `tool_call_id` 关联。要让卡片从结果中补充 Skill 名称和文件信息，请将结果对象序列化为 JSON 字符串，作为工具消息的 `content`。

在独立的 `BubbleList` 中，工具结果可以先更新摘要。展示静态记录时，若最后一条助手消息的 `metadata.choices` 未设置为数组，末组调用均进入终态后，卡片便会结束。`state.toolCall[toolCallId].status` 的终态包括 `success`、`failed`、`cancelled` 和 `denied`。

如果末组的最后一条助手消息带有 `metadata.choices` 数组（包括空数组），后续正文或数值型 `metadata.completedAt` 可以结束卡片。Chat 还会用当前请求状态判断最后一组是否结束。

Skill 调用默认不需要审批。配置审批和调整样式时，见 [工具调用确认](#工具调用确认) 和 [Skill 卡片 CSS 变量](#skill-css-variables)。

## API

### 公开导出

| 导出                                  | 用途                                                                                         |
| ------------------------------------- | -------------------------------------------------------------------------------------------- |
| `TrBubble` / `Bubble`                 | 展示单个消息或消息组                                                                         |
| `TrBubbleList` / `BubbleList`         | 分组并展示消息列表，提供自动滚动方法                                                         |
| `TrBubbleProvider` / `BubbleProvider` | 为后代 Bubble 统一配置渲染器、attributes、错误渲染器与共享存储                               |
| `BubbleRenderers`                     | 内置 AskUser、Box、Text、Image、Markdown、Loading、Reasoning、Tool、Tools、ToolRole、Error 渲染器集合 |
| `BubbleRendererMatchPriority`         | 内置匹配优先级常量：`LOADING`、`NORMAL`、`CONTENT`、`ROLE`                                   |

### Props

#### Bubble

单个气泡的属性配置。

| 属性                        | 说明                                                                  | 类型                                                          | 默认值                         | 必填 |
| --------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------ | ---- |
| `role`                      | 气泡角色标识；在 BubbleList 中用于分组并关联 `role-configs`           | `string`                                                      | —                              | 否   |
| `content`                   | 气泡内容                                                              | `ChatMessageContent`                                          | —                              | 否   |
| `reasoning_content`         | 推理内容，供内置 Reasoning 渲染器读取                                 | `string`                                                      | —                              | 否   |
| `tool_calls`                | 工具调用列表，供内置 Tool 渲染器读取                                  | `ToolCall[]`                                                  | —                              | 否   |
| `tool_call_id`              | 当前工具结果关联的工具调用 ID                                         | `string`                                                      | —                              | 否   |
| `name`                      | 消息名称                                                              | `string`                                                      | —                              | 否   |
| `id`                        | 消息标识                                                              | `string`                                                      | —                              | 否   |
| `loading`                   | 显示加载状态                                                          | `boolean`                                                     | `false`                        | 否   |
| `state`                     | 渲染器使用的 UI 状态；组件不会自行持久化外部更新                      | `Record<string, unknown>`                                     | —                              | 否   |
| `hidden`                    | 隐藏整个气泡                                                          | `boolean`                                                     | `false`                        | 否   |
| `avatar`                    | 气泡头像的 Vue 节点或组件                                             | `VNode \| Component`                                          | —                              | 否   |
| `placement`                 | 气泡在容器起始侧或结束侧对齐                                          | `'start' \| 'end'`                                            | `'start'`                      | 否   |
| `shape`                     | 气泡外形                                                              | `'corner' \| 'rounded' \| 'none'`                             | `'corner'`                     | 否   |
| `content-render-mode`       | `single` 把内容放入一个 box；`split` 为数组中的每个内容项创建独立 box | `'single' \| 'split'`                                         | `'single'`                     | 否   |
| `content-resolver`          | 在选择渲染器前解析消息内容                                            | `(message: BubbleMessage) => ChatMessageContent \| undefined` | `(message) => message.content` | 否   |
| `fallback-box-renderer`     | 没有匹配规则时使用的 box 渲染器                                       | `Component<BubbleBoxRendererProps>`                           | 内置默认渲染器                 | 否   |
| `fallback-content-renderer` | 没有匹配规则时使用的内容渲染器                                        | `Component<BubbleContentRendererProps>`                       | 内置默认渲染器                 | 否   |

#### BubbleList

气泡列表组件的属性配置。

| 属性                  | 说明                                                                                                         | 类型                                                                                                        | 默认值                         | 必填 |
| --------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------ | ---- |
| `messages`            | 消息数组                                                                                                     | `BubbleMessage[]`                                                                                           | —                              | 是   |
| `group-strategy`      | 按相邻角色、分隔角色或自定义函数分组                                                                         | `'consecutive' \| 'divider' \| ((messages: BubbleMessage[], dividerRole?: string) => BubbleMessageGroup[])` | `'divider'`                    | 否   |
| `divider-role`        | `divider` 策略中需要单独成组的角色                                                                           | `string`                                                                                                    | `'user'`                       | 否   |
| `fallback-role`       | 消息缺少角色或角色为空时使用的角色                                                                           | `string`                                                                                                    | `'assistant'`                  | 否   |
| `role-configs`        | 按角色提供头像、位置、形状、隐藏状态与 fallback 渲染器                                                       | `Record<string, BubbleRoleConfig>`                                                                          | —                              | 否   |
| `content-render-mode` | 统一设置列表中 Bubble 的内容渲染模式                                                                         | `BubbleProps['contentRenderMode']`                                                                          | —                              | 否   |
| `content-resolver`    | 统一设置列表中 Bubble 的内容解析函数                                                                         | `BubbleProps['contentResolver']`                                                                            | `(message) => message.content` | 否   |
| `auto-scroll`         | 根据实际渲染内容尺寸自动跟随底部；异步内容增高时继续跟随，用户向上滚动时暂停，回到底部后恢复；支持响应式切换 | `boolean`                                                                                                   | `false`                        | 否   |

#### BubbleProvider

气泡提供者组件的属性配置。

| 属性                        | 说明                                          | 类型                                          | 默认值         | 必填 |
| --------------------------- | --------------------------------------------- | --------------------------------------------- | -------------- | ---- |
| `box-renderer-matches`      | 在内置规则之前参与排序和匹配的 box 渲染器规则 | `BubbleBoxRendererMatch[]`                    | `[]`           | 否   |
| `content-renderer-matches`  | 在内置规则之前参与排序和匹配的内容渲染器规则  | `BubbleContentRendererMatch[]`                | `[]`           | 否   |
| `skill-card`                | 将连续 Skill 调用合并为一张卡片              | `boolean`                                     | `false`        | 否   |
| `box-attributes`            | 注入 box 的静态 attributes 或 resolver        | `BubbleBoxAttributesConfig`                   | —              | 否   |
| `content-attributes`        | 注入内容节点的静态 attributes 或 resolver     | `BubbleContentAttributesConfig`               | —              | 否   |
| `fallback-box-renderer`     | 没有规则匹配时使用的 box 渲染器               | `Component<BubbleBoxRendererProps>`           | 内置默认渲染器 | 否   |
| `fallback-content-renderer` | 没有规则匹配时使用的内容渲染器                | `Component<BubbleContentRendererProps>`       | 内置默认渲染器 | 否   |
| `error-renderer`            | 消息级错误渲染器；省略或传入 `null` 时关闭    | `Component<BubbleErrorRendererProps> \| null` | —              | 否   |
| `store`                     | 在同一 Provider 下为渲染器共享的数据          | `Record<string, unknown>`                     | `{}`           | 否   |

### Events

#### Bubble 与 BubbleList Events

| 事件名         | 触发时机                                                                               | 回调参数                                                                                         |
| -------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `state-change` | 渲染器发出 `state:update` 后触发；组件只通知下一状态，应用需要把值同步回消息的 `state` | `(payload: { key: string; value: unknown; messageIndex: number; contentIndex: number }) => void` |
| `bubble-event` | 渲染器发出任意 Bubble 事件时触发；`state:update` 还会额外派发 `state-change`           | `(payload: BubbleEvent & { messageIndex: number; contentIndex: number }) => void`                |

`bubble-event` 允许自定义事件名。内置渲染器会使用以下事件：

| 内置事件名            | `payload` 类型                         | 说明                                                                                 |
| --------------------- | -------------------------------------- | ------------------------------------------------------------------------------------ |
| `state:update`        | `{ key: string; value: unknown }`      | 请求应用更新消息的 `state`；组件随后额外触发 `state-change`，不会自行持久化状态。     |
| `tool-call:resume`    | `{ toolCallId: string }`               | 普通工具或 Skill 等待确认时，点击「允许」触发。应用需转发 `TOOL_RESUME_COMMAND`。       |
| `tool-call:reject`    | `{ toolCallId: string }`               | 普通工具或 Skill 等待确认时，点击「拒绝」触发。应用需转发 `TOOL_REJECT_COMMAND`。        |
| `ask-user:step-change` | `{ interactionId: string; currentStep: number; answers: Record<string, unknown>; status: 'active'; stepId: string }` | AskUser 切换步骤时触发；点击“下一步”或进度步骤时触发。 |
| `ask-user:submit`      | `{ interactionId: string; currentStep: number; answers: Record<string, unknown>; status: 'submitted'; stepId?: string }` | AskUser 提交当前结果时触发；应用可在此处校验答案或继续后续流程。 |
| `ask-user:retry`       | `{ interactionId: string; currentStep: number; answers: Record<string, unknown>; status: 'active'; stepId?: string }` | AskUser 处于 `error` 状态时点击“重试”触发。 |
| `ask-user:toggle`      | `{ interactionId: string; currentStep: number; answers: Record<string, unknown>; status: AskUserStatus; expanded: boolean }` | 展开或收起已提交的答案时触发。 |

`bubble-event` 的回调参数还包含 `messageIndex` 和 `contentIndex`。工具审批事件只负责通知应用，Bubble 不会执行工具、拒绝调用或修改工具状态；请由 `toolPlugin` / `useMessage`（或会话引擎）处理对应命令。

AskUser 的每次交互都会先通过 `state:update` 请求更新状态，再发出对应的 `ask-user:*` 事件。对于 AskUser，`state:update` 的 payload 为 `{ key: 'askUser'; value: AskUserStateValue }`；应用应同步该值，否则组件重新渲染后会回到旧状态。

### Slots

#### Bubble Slots

| 插槽名           | 用途                          | 作用域参数                                                            |
| ---------------- | ----------------------------- | --------------------------------------------------------------------- |
| `prefix`         | 在气泡主体前添加内容          | `{ messages: BubbleMessage[]; role?: string }`                        |
| `suffix`         | 在气泡主体后添加内容          | `{ messages: BubbleMessage[]; role?: string }`                        |
| `after`          | 在气泡内容区域之后添加内容    | `{ messages: BubbleMessage[]; role?: string }`                        |
| `content-footer` | 在每个内容 box 的底部添加内容 | `{ messages: BubbleMessage[]; role?: string; contentIndex?: number }` |

#### BubbleList Slots

| 插槽名           | 用途                           | 作用域参数                                                                                      |
| ---------------- | ------------------------------ | ----------------------------------------------------------------------------------------------- |
| `prefix`         | 在分组气泡主体前添加内容       | `{ messages: BubbleMessage[]; role?: string; messageIndexes: number[] }`                        |
| `suffix`         | 在分组气泡主体后添加内容       | `{ messages: BubbleMessage[]; role?: string; messageIndexes: number[] }`                        |
| `after`          | 在分组气泡内容区域之后添加内容 | `{ messages: BubbleMessage[]; role?: string; messageIndexes: number[] }`                        |
| `content-footer` | 在每个内容 box 的底部添加内容  | `{ messages: BubbleMessage[]; role?: string; contentIndex?: number; messageIndexes: number[] }` |

### Methods

#### BubbleList Methods

| 方法             | 签名                                           | 说明                                                                                      |
| ---------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `scrollToBottom` | `(behavior?: ScrollBehavior) => Promise<void>` | `BubbleList` 滚动到底部。传入 `'smooth'` 可平滑滚动；即使 `autoScroll` 已关闭也可以调用。 |

### Composables

以下组合式函数均从 `@opentiny/tiny-robot` 导入。渲染器相关函数必须在 `Bubble`、`BubbleList` 或 `BubbleProvider` 建立的组件树中使用；缺少对应注入时会回退到默认渲染器、空存储或警告函数。

| 函数                       | 用途                                                             | 签名或返回值                                                                                                                                                                      |
| -------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useBubbleBoxRenderer`     | 按当前消息组、内容索引和 Provider 配置选择 Box 渲染器            | `(messages: MaybeRefOrGetter<BubbleMessage[]>, contentIndex?: number) => ComputedRef<{ renderer: Component; attributes?: BubbleAttributes }>`                                     |
| `useBubbleContentRenderer` | 按当前消息和内容索引选择 Content 渲染器                          | `(message: MaybeRefOrGetter<BubbleMessage>, contentIndex: number) => ComputedRef<{ renderer: Component; attributes?: BubbleAttributes }>`                                         |
| `useBubbleErrorRenderer`   | 读取 Provider 中配置的消息级错误渲染器                           | `() => ComputedRef<Component<BubbleErrorRendererProps> \| null \| undefined>`                                                                                                     |
| `useBubbleEventFn`         | 在自定义渲染器中向外层发出 `BubbleEvent`                         | `() => (event: BubbleEvent) => void`                                                                                                                                              |
| `useBubbleStateChangeFn`   | 发出名称为 `state:update` 的状态事件                             | `() => (key: string, value: unknown) => void`                                                                                                                                     |
| `useMessageContent`        | 按 `contentResolver` 与 `contentIndex` 取得标准化内容项和文本    | `(props: Readonly<BubbleContentRendererProps>) => { content: ComputedRef<ChatMessageContentItem>; contentText: ComputedRef<string> }`                                             |
| `useOmitMessageFields`     | 从响应式消息中排除已由复合渲染器消费的字段，返回剩余消息与 Props | `<P extends BubbleContentRendererProps, K extends keyof BubbleMessage>(props: P, fields: K[]) => { restMessage: ComputedRef<Omit<BubbleMessage, K>>; restProps: ComputedRef<P> }` |
| `useToolCall`              | 读取指定工具调用、Provider 中的结果和当前 UI 状态                | `(props: BubbleContentRendererProps & { toolCallIndex: number }) => { toolCall; toolCallWithResult; state }`                                                                      |
| `useAutoScroll`            | 监听滚动容器与内容尺寸，在用户仍处于跟随状态时滚动到底部         | `(options: UseAutoScrollOptions) => UseAutoScrollReturn`                                                                                                                          |

`useAutoScroll` 的 `enabled` 接受普通值、Ref 或 Getter，并会持续跟踪变化。组合式函数使用 `ResizeObserver`、`requestAnimationFrame` 和全局键盘监听，仅适用于浏览器环境；卸载时会清理动画帧、监听器和内部 watch。`scrollToBottom()` 是命令式操作，不受 `enabled` 限制。旧位置参数签名由 `LegacyUseAutoScrollOptions` 描述，已弃用。

### Types

以下类型均从 `@opentiny/tiny-robot` 导出。

#### 推荐类型

| 类型名                                | 类别 / 用途      | 说明                                      |
| ------------------------------------- | ---------------- | ----------------------------------------- |
| `BubbleProps`                         | 组件属性         | 单个 Bubble 的属性                        |
| `BubbleListProps`                     | 组件属性         | BubbleList 的属性                         |
| `BubbleProviderProps`                 | Provider 属性    | BubbleProvider 的属性                     |
| `BubbleSlots`                         | 组件插槽         | Bubble 插槽                               |
| `BubbleListSlots`                     | 组件插槽         | BubbleList 插槽                           |
| `BubbleMessage`                       | 消息数据         | 消息基础类型                              |
| `AskUserContent`                      | AskUser 内容     | `type: 'ask_user'` questions 内容项        |
| `AskUserQuestion`                     | AskUser 配置     | 当前协议中的问题                              |
| `AskUserQuestionOption`               | AskUser 配置     | 当前协议中的选项                              |
| `AskUserStatus`                       | AskUser 状态     | AskUser 的交互状态                        |
| `AskUserState`                        | AskUser 状态     | AskUser 在消息 `state.askUser` 中保存的状态 |
| `AskUserStateMap`                     | AskUser 状态     | 多个 AskUser 按交互 ID 保存的状态集合       |
| `AskUserStateValue`                   | AskUser 状态     | 单个状态或多个状态集合                     |
| `BubbleErrorInfo`                     | 错误数据         | 消息错误信息                              |
| `BubbleErrorRendererProps`            | 渲染器属性       | 消息级错误渲染器接收的属性                |
| `BubbleMessageGroup`                  | 分组数据         | BubbleList 分组结果                       |
| `ChatMessageContent`                  | 内容数据         | 字符串或内容项数组                        |
| `ChatMessageContentItem`              | 内容数据         | 带 `type` 的可扩展内容项                  |
| `ToolCall`                            | 工具调用数据     | OpenAI 风格工具调用                       |
| `BubbleRoleConfig`                    | 角色配置         | BubbleList 的角色默认配置                 |
| `BubbleAttributes`                    | 渲染器属性映射   | 渲染器 attributes 基础映射                |
| `BubbleBoxRendererContext`            | 渲染器上下文     | Box 渲染器匹配时的完整内容上下文          |
| `BubbleBoxRendererAttributeMap`       | 渲染器属性映射   | Box 渲染器 attributes 映射                |
| `BubbleBoxRendererAttributesResolver` | 渲染器回调       | 动态 Box 匹配规则 attributes 解析函数     |
| `BubbleBoxAttributesResolver`         | Provider 回调    | 动态 Provider Box attributes 解析函数     |
| `BubbleContentAttributesResolver`     | Provider 回调    | 动态 Provider Content attributes 解析函数 |
| `BubbleBoxAttributesConfig`           | Provider 配置    | 静态或动态 Box attributes 配置            |
| `BubbleContentAttributesConfig`       | Provider 配置    | 静态或动态 Content attributes 配置        |
| `BubbleBoxRendererMatch`              | 渲染器配置       | Box 渲染器匹配规则                        |
| `BubbleContentRendererMatch`          | 渲染器配置       | Content 渲染器匹配规则                    |
| `BubbleBoxRendererProps`              | 渲染器属性       | 自定义 Box 渲染器接收的属性               |
| `BubbleContentRendererProps`          | 渲染器属性       | 自定义 Content 渲染器接收的属性           |
| `BubbleEvent`                         | 事件数据         | 渲染器向 Bubble 发出的事件                |
| `UseAutoScrollOptions`                | 组合式函数参数   | 自动滚动对象参数                          |
| `UseAutoScrollReturn`                 | 组合式函数返回值 | 自动滚动的动作与边界状态                  |

#### 已弃用类型

| 类型名                       | 类别 / 用途    | 说明                         |
| ---------------------------- | -------------- | ---------------------------- |
| `LegacyUseAutoScrollOptions` | 组合式函数参数 | 已弃用的自动滚动位置参数配置 |

#### 类型定义

以下为 `BubbleMessage` 公开结构的完整等价展开：

```typescript
type BubbleMessage<
  T extends ChatMessageContent = ChatMessageContent,
  S extends Record<string, unknown> = Record<string, unknown>,
> = {
  role?: string
  content?: T
  reasoning_content?: string
  tool_calls?: ToolCall[]
  tool_call_id?: string
  name?: string
} & {
  id?: string
  loading?: boolean
  state?: S
}
```

以下为 `BubbleErrorInfo` 的完整定义：

```typescript
interface BubbleErrorInfo {
  message: string
  name?: string
  code?: string | number
  details?: unknown
}
```

以下为 `BubbleErrorRendererProps` 的完整定义：

```typescript
interface BubbleErrorRendererProps {
  message: BubbleMessage
}
```

以下为 `ChatMessageContent` 的完整定义：

```typescript
type ChatMessageContent = string | ChatMessageContentItem[]
```

以下为 `ChatMessageContentItem` 的完整定义：

```typescript
type ChatMessageContentItem = {
  type: string
  [key: string]: any
}
```

| 属性            | 类型     | 说明                                             |
| --------------- | -------- | ------------------------------------------------ |
| `type`          | `string` | 消息类型，用于选择对应的渲染器                   |
| `[key: string]` | `any`    | 其他字段可自由扩展，用于携带消息所需的自定义数据 |

以下为 AskUser 相关类型的完整定义：

```typescript
interface AskUserQuestionOption {
  label: string
  description?: string
}

interface AskUserQuestionBase {
  id: string
  summary?: string
  question: string
}

interface AskUserTextQuestion extends AskUserQuestionBase {
  options?: never
  multiSelect?: never
  allowCustom?: never
}

interface AskUserChoiceQuestion extends AskUserQuestionBase {
  options: AskUserQuestionOption[]
  multiSelect: boolean
  allowCustom: boolean
}

type AskUserQuestion = AskUserTextQuestion | AskUserChoiceQuestion

interface AskUserContent {
  type: 'ask_user'
  id?: string
  heading?: string
  questions: AskUserQuestion[]
}

type AskUserStatus = 'active' | 'submitting' | 'submitted' | 'cancelled' | 'error'

interface AskUserState {
  status: AskUserStatus
  currentStep: number
  answers: Record<string, unknown>
  completedStepIds: string[]
  expanded?: boolean
  error?: string
  retryable?: boolean
  updatedAt?: number
}

type AskUserStateMap = Record<string, AskUserState>

type AskUserStateValue = AskUserState | AskUserStateMap
```

以下为 `ToolCall` 的完整定义：

```typescript
interface ToolCall {
  id: string
  type: 'function' | string
  function: {
    name: string
    arguments: string
  }
  [x: string]: any
}
```

以下为 `BubbleRoleConfig` 的完整定义：

```typescript
type BubbleRoleConfig = Pick<
  BubbleProps,
  'avatar' | 'placement' | 'shape' | 'hidden' | 'fallbackBoxRenderer' | 'fallbackContentRenderer'
>
```

以下代码块给出 `BubbleBoxRendererContext` 与 `BubbleBoxRendererMatch` 的完整定义：

```typescript
type BubbleBoxRendererContext = {
  contentRenderMode: 'single' | 'split'
  resolvedMessageContent: ChatMessageContent | undefined
}

type BubbleBoxRendererMatch = {
  find: (
    messages: BubbleMessage[],
    content: ChatMessageContentItem | undefined,
    contentIndex: number | undefined,
    context: BubbleBoxRendererContext,
  ) => boolean
  renderer: Component<BubbleBoxRendererProps>
  priority?: number
  attributes?: BubbleBoxRendererAttributeMap | BubbleBoxRendererAttributesResolver
}
```

- `content`: Box 仅包含一条消息时传入；single 模式为解析后内容的第一项，split 模式为当前索引对应的内容项。Box 包含多条消息时为 `undefined`
- `contentIndex`: Box 仅包含一条消息时传入；single 模式为 `0`，split 模式为当前索引。Box 包含多条消息时为 `undefined`
- `context`: 仅传给 `find`；`contentRenderMode` 表示当前 Box 的渲染模式，`resolvedMessageContent` 是单条消息经 `contentResolver` 解析后的完整内容。Box 包含多条消息时为 `undefined`

以下为 `BubbleContentRendererMatch` 的完整定义：

```typescript
type BubbleContentRendererMatch = {
  find: (message: BubbleMessage, content: ChatMessageContentItem, contentIndex: number) => boolean
  renderer: Component<BubbleContentRendererProps>
  priority?: number
  attributes?: BubbleAttributes
}
```

- `content`: 当前消息经 `contentResolver` 解析并统一化后的内容项；若为数组则取 `contentIndex` 对应项，若为字符串则转为 `{ type: 'text', text: string }`
- `contentIndex`: 内容索引，字符串解析时为 0

以下为 `BubbleBoxRendererProps` 的完整定义：

```typescript
type BubbleBoxRendererProps = Pick<BubbleProps, 'placement' | 'shape'>
```

以下为 `BubbleContentRendererProps` 的完整定义：

```typescript
type BubbleContentRendererProps<
  T extends ChatMessageContent = ChatMessageContent,
  S extends Record<string, unknown> = Record<string, unknown>,
> = {
  message: BubbleMessage<T, S>
  contentIndex: number
}
```

以下为 `BubbleMessageGroup` 的完整定义：

```typescript
type BubbleMessageGroup = {
  role: string
  messages: BubbleMessage[]
  messageIndexes: number[]
  /**
   * @deprecated 自定义分组中的消息可能不连续，使用 startIndex + 局部索引推导全局索引可能出错。
   * 请以 messageIndexes 作为局部索引到全局索引的映射依据。
   */
  startIndex?: number
}
```

### CSS Variables {#css-变量}

**Bubble 根元素**

| 变量名                  | 说明           | 默认值 |
| ----------------------- | -------------- | ------ |
| `--tr-bubble-gap`       | 头像与内容间距 | `16px` |
| `--tr-bubble-max-width` | 气泡最大宽度   | `80%`  |
| `--tr-bubble-min-width` | 气泡最小宽度   | `auto` |

**Box 容器**

| 变量名                                 | 说明                                                          | 默认值                                              |
| -------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------- |
| `--tr-bubble-box-bg`                   | Box 背景色                                                    | `var(--tr-container-bg-default)`                    |
| `--tr-bubble-box-padding`              | Box 内边距                                                    | `8px 16px`                                          |
| `--tr-bubble-box-content-gap`          | 默认 Box 内相邻内容块的垂直间距                               | `8px`                                               |
| `--tr-bubble-box-border-radius`        | `shape="none"` 等场景使用的基础圆角                           | `0`                                                 |
| `--tr-bubble-box-shadow`               | Box 阴影                                                      | `var(--tr-shadow-md)`                               |
| `--tr-bubble-box-border`               | Box 边框                                                      | `none`                                              |
| `--tr-bubble-box-shape-rounded-radius` | `rounded` 形状圆角，也作为错误视图圆角的默认来源              | `18px`                                              |
| `--tr-bubble-box-shape-corner-radius`  | `corner` 形状的尖角圆角；`start` 对应左上角，`end` 对应右上角 | `4px`                                               |
| `--tr-bubble-box-image-border-color`   | 纯图片 Box 的边框颜色                                         | `transparent`                                       |
| `--tr-bubble-box-image-border`         | 纯图片 Box 的边框                                             | `4px solid var(--tr-bubble-box-image-border-color)` |
| `--tr-bubble-box-image-padding`        | 纯图片 Box 的内边距                                           | `0`                                                 |

**Text 文本**

| 变量名                         | 说明         | 默认值                   |
| ------------------------------ | ------------ | ------------------------ |
| `--tr-bubble-text-color`       | 文本文字颜色 | `var(--tr-text-primary)` |
| `--tr-bubble-text-font-size`   | 文本字号     | `inherit`                |
| `--tr-bubble-text-line-height` | 文本行高     | `1.5`                    |

**Loading 与错误提示**

| 变量名                            | 说明             | 默认值                                                                          |
| --------------------------------- | ---------------- | ------------------------------------------------------------------------------- |
| `--tr-bubble-loading-color`       | 加载图标颜色     | `var(--tr-text-secondary)`                                                      |
| `--tr-bubble-loading-size`        | 加载图标尺寸     | `24px`                                                                          |
| `--tr-bubble-error-color`         | 错误提示文字颜色 | `color-mix(in srgb, var(--tr-color-error) 70%, var(--tr-text-primary))`         |
| `--tr-bubble-error-bg`            | 错误提示背景色   | `color-mix(in srgb, var(--tr-color-error) 10%, var(--tr-container-bg-default))` |
| `--tr-bubble-error-border-radius` | 错误提示圆角     | `var(--tr-bubble-box-shape-rounded-radius)`                                     |

**Image 图片**

| 变量名                                     | 说明                        | 默认值                          |
| ------------------------------------------ | --------------------------- | ------------------------------- |
| `--tr-bubble-image-max-width`              | 图片最大宽度                | `100%`                          |
| `--tr-bubble-image-max-height`             | 图片最大高度                | `240px`                         |
| `--tr-bubble-image-border-radius`          | 图片圆角                    | `2px`                           |
| `--tr-bubble-image-space-y`                | 多张图片之间的垂直间距      | `8px`                           |
| `--tr-bubble-image-embedded-border`        | 嵌入其他 Box 时的图片边框   | `1px solid rgba(0, 0, 0, 0.04)` |
| `--tr-bubble-image-embedded-border-radius` | 嵌入其他 Box 时的图片圆角   | `4px`                           |
| `--tr-bubble-image-embedded-margin-block`  | 嵌入其他 Box 时的垂直外边距 | `4px`                           |

**Tool 工具调用**

| 变量名                             | 说明                   | 默认值                             |
| ---------------------------------- | ---------------------- | ---------------------------------- |
| `--tr-bubble-tool-call-bg`         | 工具调用背景色         | `var(--tr-container-bg-default-2)` |
| `--tr-bubble-tool-call-space-y`    | 工具调用之间的垂直间距 | `8px`                              |
| `--tr-bubble-tool-call-min-width`  | 工具调用最小宽度       | `280px`                           |
| `--tr-bubble-tool-call-max-width`  | 工具调用最大宽度       | `unset`                            |
| `--tr-bubble-tool-call-max-height` | 工具调用详情最大高度   | `300px`                            |
| `--tr-bubble-tool-key-color`       | JSON 键名颜色          | 浅色 `#922`；深色 `#ff6b6b`        |
| `--tr-bubble-tool-number-color`    | JSON 数字颜色          | 浅色 `#00f`；深色 `#4da6ff`        |
| `--tr-bubble-tool-string-color`    | JSON 字符串颜色        | 浅色 `#080`；深色 `#6bcf7f`        |
| `--tr-bubble-tool-boolean-color`   | JSON 布尔值颜色        | 浅色 `#c60`；深色 `#ffb366`        |
| `--tr-bubble-tool-null-color`      | JSON `null` 颜色       | 浅色 `gray`；深色 `#b3b3b3`        |

<strong id="skill-css-variables">Skill 卡片</strong>

启用 Skill 卡片后，在 `BubbleList` 或包裹它的容器上设置 `--tr-bubble-skill-*`，即可调整该范围内的卡片。背景色和宽度默认沿用工具卡片变量。

```vue
<script setup lang="ts">
import { TrBubbleList, TrBubbleProvider, type BubbleMessage } from '@opentiny/tiny-robot'

defineProps<{ messages: BubbleMessage[] }>()
</script>

<template>
  <tr-bubble-provider skill-card>
    <tr-bubble-list :messages="messages" class="chat-messages" />
  </tr-bubble-provider>
</template>

<style scoped>
.chat-messages {
  --tr-bubble-skill-bg: var(--tr-container-bg-default);
  --tr-bubble-skill-border-radius: 16px;
  --tr-bubble-skill-icon-size: 16px;
}
</style>
```

| 变量名                               | 说明                                                 | 默认值                                 |
| ------------------------------------ | ---------------------------------------------------- | -------------------------------------- |
| `--tr-bubble-skill-bg`               | 卡片背景                                             | `var(--tr-bubble-tool-call-bg)`        |
| `--tr-bubble-skill-min-width`        | 卡片最小宽度，受容器宽度限制                         | `var(--tr-bubble-tool-call-min-width)` |
| `--tr-bubble-skill-max-width`        | 卡片最大宽度                                         | `var(--tr-bubble-tool-call-max-width)` |
| `--tr-bubble-skill-border-radius`    | 卡片圆角                                             | `12px`                                 |
| `--tr-bubble-skill-padding`          | 标题内边距及展开区的侧边距、底部内边距，取单个长度值 | `12px`                                 |
| `--tr-bubble-skill-icon-size`        | 标题、展开箭头和步骤图标尺寸                         | 标题图标 `20px`，其余 `16px`           |
| `--tr-bubble-skill-icon-gap`         | 图标与相邻文本的间距                                 | `8px`                                  |
| `--tr-bubble-skill-step-gap`         | 展开后相邻步骤的间距                                 | `8px`                                  |
| `--tr-bubble-skill-steps-max-height` | 展开区内容的最大高度，超出时可滚动                   | `240px`                                |
| `--tr-bubble-skill-font-size`        | 标题、状态和步骤主文本字号                           | `14px`                                 |
| `--tr-bubble-skill-color`            | 主文字颜色                                           | `var(--tr-text-primary)`               |
| `--tr-bubble-skill-secondary-color`  | 状态、辅助文字及默认图标颜色                         | `var(--tr-text-secondary)`             |
| `--tr-bubble-skill-divider-color`    | 展开区顶部的分隔线颜色                               | `#dbdbdb`                              |

**Reasoning 推理**

| 变量名                                    | 说明                 | 默认值                            |
| ----------------------------------------- | -------------------- | --------------------------------- |
| `--tr-bubble-reasoning-max-height`        | 推理内容最大高度     | `300px`                           |
| `--tr-bubble-reasoning-side-border-width` | 推理内容左侧边线宽度 | `1.5px`                           |
| `--tr-bubble-reasoning-side-border-color` | 推理内容左侧边线颜色 | `var(--tr-border-color-disabled)` |

**BubbleList 容器变量**

| 变量名                     | 说明             | 默认值 |
| -------------------------- | ---------------- | ------ |
| `--tr-bubble-list-gap`     | 气泡项之间的间距 | `16px` |
| `--tr-bubble-list-padding` | 容器内边距       | `16px` |

## 迁移与弃用

Bubble v0.4 重构了消息结构与渲染器体系。从 v0.3.x 升级时，请按照 [Bubble 迁移指南](../migration/v0.4/bubble) 调整消息数据、渲染器和事件接入方式；新项目直接使用本文 API。

`BubbleMessageGroup.startIndex` 已弃用。自定义分组可能产生不连续消息，应用应使用 `messageIndexes` 将组内索引映射回原始消息索引。
