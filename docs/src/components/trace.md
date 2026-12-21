---
outline: [1, 3]
---

# Trace 轨迹

Trace 是一个与框架无关的单轴轨迹组件，使用原生 DOM 展示按时间排列的执行记录。它适合展示 Agent 执行步骤、任务流程、请求过程和操作日志等内容。

组件上方是由各条记录颜色组成的时间轴，下方每条记录包含标签、消息和可选的时长。

[立即体验](#基础用法)

## 概览

### 适用场景

- 展示 Agent 或任务的执行步骤和耗时。
- 展示请求、工具调用、数据处理等按时间排列的过程。
- 在原生 HTML 或任意框架宿主中嵌入轻量级轨迹视图。

## 安装与引入

### NPM / ESM

```bash
npm install @opentiny/tiny-robot
```

```ts
import { createTrace } from '@opentiny/tiny-robot/vanilla'
import '@opentiny/tiny-robot/vanilla/style.css'
```

Trace 的运行时不依赖 Vue、React 或其他框架。

下面是一个原生 DOM 初始化示例，在线 Demo 使用 Vue 作为宿主，仅用于文档展示：

```html
<div id="trace"></div>
```

```ts
const container = document.querySelector<HTMLElement>('#trace')!
const trace = createTrace({
  container,
  items: [
    {
      id: 'prepare',
      type: 'info',
      message: 'Prepare the execution environment',
      startTime: 0,
      endTime: 420,
    },
  ],
})

window.addEventListener('pagehide', (event) => {
  if (!event.persisted) trace.destroy()
})
```

如果初始数据或配置校验失败，`createTrace` 会同步抛出异常，不会触发 `onEvent`；请使用 `try/catch` 处理创建失败。实例创建成功后，`setItems` 和 `updateOptions` 的运行期错误会通过 `error` 事件通知。

示例中的 `id` 必须是非空字符串，并且在同一组 `items` 中保持唯一；数字时间的单位是毫秒，所有记录应使用同一个时间基准，并且每条记录都必须满足 `endTime >= startTime`。例如 `0` 到 `420` 表示从同一基准开始的 420 毫秒区间。

### CDN

```html
<div id="trace"></div>
<p id="trace-event"></p>
<script src="https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@VERSION/dist/vanilla/vanilla.global.js"></script>
<script>
  const trace = window.TinyRobotVanilla.createTrace({
    container: document.querySelector('#trace'),
    items: [
      {
        id: 'prepare',
        type: 'info',
        label: 'Prepare',
        message: 'Prepare the execution environment',
        startTime: 0,
        endTime: 420,
      },
    ],
    onEvent(event) {
      if (event.type === 'select') {
        document.querySelector('#trace-event').textContent = `Selected: ${event.itemId}`
      }
    },
  })
</script>
```

将 `VERSION` 替换为实际发布版本。UMD 脚本提供 `window.TinyRobotVanilla.createTrace` 和 `window.TinyRobotVanilla.createTrajectory`。

## 用法示例

### 基础用法

下面的 Demo 展示最小配置和运行效果，源码面板中可以查看完整实现。

<demo vue="../../demos/trace/basic.vue" title="基础轨迹" description="使用最小配置渲染两条轨迹记录。" />

点击时间轴片段或消息可以查看选中状态；事件监听和程序化选中方式见 [Events](#events) 与 [Methods / Expose](#methods-expose)。

数字时间使用毫秒。`Date` 和 ISO 时间字符串也可以直接传入：

```ts
{
  startTime: new Date('2026-11-19T10:00:00.000Z'),
  endTime: '2026-11-19T10:00:01.200Z',
}
```

### 标签与颜色

`type` 用于匹配标签类型的默认样式，组件内置 `info`、`model`、`success`、`warning`、`error` 和 `analysis` 类型。

#### 默认标签颜色

只配置 `type`、不配置颜色时，组件使用内置的浅色标签和时间轴颜色。

<demo vue="../../demos/trace/labels-default.vue" title="默认标签颜色" description="只配置 type 时，使用组件内置的浅色标签和时间轴颜色。" />

#### 自定义标签颜色

可以通过 `labels` 增加新的类型，也可以为单条数据覆盖 `color` 和 `textColor`。Demo 的源码面板中可以查看完整配置。

<demo vue="../../demos/trace/labels-custom.vue" title="自定义标签颜色" description="通过 labels 增加自定义类型，并支持渐变背景和渐变文字。" />

#### 颜色优先级

```text
item.color / item.textColor
  > labels[item.type].color / labels[item.type].textColor
  > 内置类型颜色
  > 未知类型的默认灰色
```

颜色值支持普通 CSS 颜色和 CSS 渐变。渐变文字通过 `textColor` 传入 `linear-gradient(...)` 即可。

### 时间轴与时长

范围选择支持点击和拖拽两种方式。先点击轨道下方真正的背景空白，可以看到范围高亮和范围值；相邻片段之间的白色分隔线属于片段按钮边界，点击它会选中记录，不会创建时间范围。点击轨道下方背景时，组件会以点击位置为中心创建一个默认时间范围，范围长度根据当前可见记录数量计算，并限制在时间轴范围内。也可以在时间轴区域按住并拖拽选择自定义时间范围，拖拽方向不影响最终范围的开始和结束时间。

选区边界线会覆盖时间轴白色区域，选区内的消息和时间轴片段会同步高亮，选区外的消息会置灰。点击时间轴片段会清除范围并切换为单条记录选中，点击消息行不会自动清除范围。

<demo vue="../../demos/trace/range-selection.vue" title="时间范围选择" description="点击时间轴背景创建默认范围，或拖拽选择自定义范围，并查看 rangeSelect 事件。" />

时间轴范围默认取所有记录的最早开始时间和最晚结束时间，也可以通过 `axis.startTime` 和 `axis.endTime` 指定范围。所有记录都绘制在同一条时间轴中，重叠记录会直接覆盖在对应的时间区间内，用颜色表达并行关系；点击重叠区域会在命中的记录之间循环切换，消息列表仍可独立选择每条记录。与轴范围相交的记录会裁剪到轴范围内显示，但消息列表中的时长仍按原始 `startTime` 和 `endTime` 计算；完全位于轴范围之外的记录只保留在消息列表中，不显示时间轴片段。拖拽时间轴区域可以选择一个时间范围，选区边界线会覆盖时间轴白色区域，选区内的消息会同步高亮。时间轴只展示颜色轨道，不展示时间刻度文字。

时间轴默认收起没有记录的空闲间隔，零时长记录会自动作为点标记显示在第一条轨道上，相邻标记之间保留 2px 间距。点标记具有最小可见宽度，因此位置只表示先后顺序。记录的实际时间和时长不变，范围选择返回真实时间；如果选区边界恰好落在收起的间隔处，会包含该间隔。所有可见记录均为零时长时，点标记居中排列，无法拖选时间范围。如需按真实时间比例保留空闲间隔，请设置 `axis: { compact: false }`。

当 `axis.startTime` 和 `axis.endTime` 相同时，相交记录会以居中的点标记显示。

固定时间窗口适合放大某个请求阶段或工具调用，时间轴只显示窗口内相交的区段，消息列表仍保留完整记录，记录的原始时长也不会改变。相同的 `axis.startTime` 和 `axis.endTime` 可以用于表示某个时间点，但它更适合精确定位事件，不作为常规浏览方式。

<demo vue="../../demos/trace/axis.vue" title="并发任务时间轴" description="在一条完整时间轴中查看模型请求与并行工具区段，消息列表保留每条记录。" />

#### 时长格式

可以在下方 Demo 中切换三种时长格式，记录内容保持不变，方便直接比较显示效果：

- `compact`：适合快速扫描，显示 `420ms`、`1.2s` 和 `1m 5s`。
- `clock`：适合需要统一时分秒格式的场景，显示 `00:00:00`。
- `none`：隐藏右侧时长，消息区域自动占满。

<demo vue="../../demos/trace/duration-format.vue" title="时长格式" description="在同一条轨迹中切换 compact、clock 和 none。" />

### 选中状态与事件

通过 `selectedId` 设置初始选中记录，调用 `select()` 和 `clearSelection()` 可以程序化切换选中状态；`onEvent` 用于监听记录选中、时间范围选中、更新和错误事件。

<demo vue="../../demos/trace/selection-events.vue" title="选中状态与事件" description="通过 selectedId 设置初始选中，并使用 select、clearSelection 和 onEvent 控制和观察选中状态。" />

### 空状态与时长

通过 `messages.empty` 自定义空列表文案，`formatDuration(durationMs, item)` 可以结合记录类型和业务状态定制时长文本；当 `durationFormat` 为 `none` 时不会调用自定义格式化函数。

<demo vue="../../demos/trace/empty-duration.vue" title="空状态与时长格式" description="切换空状态并查看业务化时长文案，演示 messages.empty 和 formatDuration。" />

### 详情数据

通过 `details` 传入状态、模型、请求、用量、计时和工具输入输出，通过 `meta` 保存请求 ID、Trace ID 等扩展字段。选中记录后，组件会在详情面板中展示 `details` 数据；`meta` 保留在记录中供宿主业务关联使用。

<demo vue="../../demos/trace/details.vue" title="详情数据" description="选中记录查看 details 中的请求信息、计时和用量。" />

### 自定义详情内容

如果不同业务需要展示不同字段，可以通过 `renderDetails` 替换选中记录的详情内容。渲染函数接收当前记录和 `document`，返回一个 DOM 节点；详情标题和关闭按钮仍由 Trace 统一提供，返回 `null` 时显示空内容。

```ts
createTrace({
  container,
  items,
  renderDetails: ({ document, item }) => {
    const content = document.createElement('div')
    content.textContent = `业务状态：${String(item.details?.status ?? '未知')}`
    return content
  },
})
```

<demo vue="../../demos/trace/details-custom.vue" title="自定义详情内容" description="使用 renderDetails 按业务字段渲染选中记录的详情面板。" />

<a id="kit-integration"></a>

### 集成 TinyRobot Kit：流式对话与接口性能诊断

Trace 不依赖 TinyRobot Kit，直接传入 `TrajectoryItem[]` 即可使用。已有 TinyRobot Kit 消息引擎的项目，可以将 `createCompletionTraceCollector()` 返回的采集器传给 Kit 的 `useMessage({ trace })`，再订阅快照调用 `createTrace` 实例的 `setItems()`，展示消息引擎实际产生的轨迹。请求、状态和计时由 Kit 维护，组件负责展示。

使用下面的 Kit 集成示例时，需要额外安装 `@opentiny/tiny-robot-kit`：

```bash
npm install @opentiny/tiny-robot-kit
```

如果项目已经在 Vue 中使用 `useMessage`，最小接线只需要共用一个采集器：把采集器传给 `useMessage`，创建 Vanilla Trace 后订阅采集器快照，再在卸载时释放订阅、Trace 和消息引擎。

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { createCompletionTraceCollector, useMessage } from '@opentiny/tiny-robot-kit'
import { createTrace, type TrajectoryInstance } from '@opentiny/tiny-robot/vanilla'
import '@opentiny/tiny-robot/vanilla/style.css'

const container = ref<HTMLElement>()
const trace = shallowRef<TrajectoryInstance>()
const collector = createCompletionTraceCollector()
const { dispose } = useMessage({ autoDispose: false, responseProvider, trace: collector })
let unsubscribe: (() => void) | undefined

onMounted(() => {
  trace.value = createTrace({ container: container.value!, items: collector.getItems() })
  unsubscribe = collector.subscribe((snapshot) => trace.value?.setItems(snapshot))
})

onBeforeUnmount(() => {
  unsubscribe?.()
  trace.value?.destroy()
  dispose()
})
</script>

<template>
  <div ref="container" />
</template>
```

上面的 `responseProvider` 替换为实际模型服务即可；如果需要工具调用，再在 `useMessage` 的 `plugins` 中注册 `toolPlugin`。下方性能诊断 Demo 是进阶示例：其中的 `trace-demo` 插件会在 `onBeforeRequest` 中写入 `trace-demo-model`，本地 `responseProvider` 也返回这个模型名；`query_observability` 的结果来自 Demo 内部 `callTool` 返回的模拟字符串。迁移到真实服务时，应将模型名改为业务模型，并把模拟 Provider 和模拟工具实现替换为真实请求与工具数据源。

下面以“订单查询接口延迟升高”为场景：用户提供接口 P95、数据库耗时和连接池使用率，助手分析可能的瓶颈并给出排查建议。示例使用本地模拟 Provider 返回预设的推理、正文分片及 Token 用量，发送、合并消息和请求指标采集均由 Kit 执行。

标签根据请求消息的实际 `role` 显示，并映射到 Trace 内置的默认颜色：`user` 使用 `info`，“助手”使用 `analysis`，`system` / `developer` 使用 `success`，`tool` 使用 `warning`，模型等待使用独立的 `model` 中性色。模型等待是独立的“模型”记录。本例首轮展示欢迎语、用户问题、模型等待、助手推理和回答，后续轮次只追加本轮输入与输出。

<demo vue="../../demos/trace/kit-message.vue" :vueFiles="['../../demos/trace/kit-message.vue', '../../demos/trace/streaming-trace.ts']" title="Kit 集成：性能诊断 Trace" description="将 TinyRobot Kit 的真实请求、工具调用和响应事件接入 Trace，展示模型等待、推理、工具执行、回复及失败和取消状态。" />

示例将对话和运行轨迹放在两个 Tab 中：对话消息区和轨迹区都有固定高度，内容较多时在各自区域内滚动，避免长对话把文档页面整体撑开。

完整实现请直接查看上方主示例的源码面板。

Kit 采集器返回的 `TraceItem` 与 Vanilla Trace 的 `TrajectoryItem` 使用相同的数据结构，可以直接传给 `setItems()`。如果应用还注册了 `toolPlugin`，采集器也会自动收集工具调用、工具结果和失败状态。

`streaming-trace.ts` 从公开的 `request.prepared` 事件读取实际输入，使用 `completionToTraceItems()` 转换消息并按角色设置标签；每次用户发送对应一次模型请求。示例还注册 `toolPlugin` 查询订单接口的监控指标，Kit 会把工具调用、工具执行结果和后续模型请求一起写入 Trace。示例分别记录欢迎语创建和用户提交的时间，并在时间轴上以点标记展示。Kit 默认从请求消息中排除 `metadata`，对于未记录创建时间的输入，示例使用首次在请求中观察到的时间，并在详情中标明时间来源。首次收到推理分片时切换到推理阶段，工具调用结束后继续下一次模型请求，首次收到正文分片时切换到回复阶段，请求结束、失败或取消时结束当前阶段。示例 Provider 固定返回 `index: 0` 的单个 choice。

这些时间表示客户端观察到的阶段边界，不代表模型服务内部的精确计算时间。示例使用默认的紧凑时间轴收起无事件的空闲间隔，时间轴因此不再全程按实际时间等比例显示；记录详情和时间范围选择仍使用实际时间。各阶段详情中的“请求汇总”保留总耗时、首个 Token 延迟及用量。

接入自己的模型服务时，替换示例的 `responseProvider` 并把 `abortSignal` 传给请求即可，返回值格式见 [useMessage 的 responseProvider](../tools/message#responseprovider)。无需在 Provider 中手工调用采集器的 `pushChunk()` 或 `complete()`。

## 可访问性与设计约束

时间范围选择使用时间轴上的点击和指针拖拽交互；需要清除范围时，可以调用 `clearRangeSelection()`。键盘操作目前用于单条记录选中，不用于创建时间范围。

### 键盘与焦点

时间轴片段和消息记录使用可聚焦按钮渲染，用户可以通过键盘聚焦并使用 Enter 或 Space 触发选中。选中状态通过 `aria-pressed` 反映。选中后组件会保留当前按钮的键盘焦点，并展开消息内容。

### 响应式与长内容

消息区域默认使用单行省略，标签根据内容自适应并限制最大宽度。点击或使用键盘选中消息后会展开完整内容，触屏设备不依赖鼠标悬停也可以查看全文。

## API

### Props

Trace 是命令式 vanilla 组件，以下 Props 对应 `createTrace(options)` 的 Options。`createTrajectory` 是 `createTrace` 的同义别名。

```ts
const trace = createTrace(options)
```

| 属性名                            | 说明                                         | 类型                                   | 默认值       | 必填 |
| --------------------------------- | -------------------------------------------- | -------------------------------------- | ------------ | ---- |
| `container`                       | 组件挂载容器。                               | `HTMLElement`                          | -            | 是   |
| [`items`](#基础用法)              | 要展示的轨迹记录数组。                       | `readonly TrajectoryItem[]`            | -            | 是   |
| [`labels`](#标签与颜色)           | 自定义标签类型、背景色和文字颜色。           | `Record<string, TrajectoryLabelStyle>` | 内置类型     | 否   |
| [`axis`](#时间轴与时长)           | 指定时间轴范围。                             | `TrajectoryAxisOptions`                | 自动计算     | 否   |
| [`durationFormat`](#时长格式)     | 时长显示格式，`none` 隐藏时长列。            | `'compact' \| 'clock' \| 'none'`       | `'compact'`  | 否   |
| [`formatDuration`](#空状态与时长) | 自定义时长文本，`none` 时不会调用。          | `(durationMs, item) => string`         | 内置格式化   | 否   |
| [`messages`](#空状态与时长)       | 空状态文案。                                 | `{ empty?: string }`                   | `'暂无轨迹'` | 否   |
| [`selectedId`](#选中状态与事件)   | 初始选中的记录 ID。                          | `string \| null`                       | `null`       | 否   |
| `renderDetails`                   | 自定义选中记录的详情内容，返回 DOM 节点。    | `TrajectoryDetailsRenderer`            | 内置详情     | 否   |
| [`onEvent`](#选中状态与事件)      | 监听记录选中、时间范围选中、更新和错误事件。 | `(event: TrajectoryEvent) => void`     | -            | 否   |

### Events

`rangeSelect` 除了在拖拽时间轴或清除范围时触发，也会在点击时间轴背景区域创建默认范围时触发。

| 事件名        | 触发时机                                                          | 回调参数                                    |
| ------------- | ----------------------------------------------------------------- | ------------------------------------------- |
| `select`      | 用户激活记录，或 `select()` / `clearSelection()` 改变选中状态时。 | `{ type: 'select', itemId, source, item? }` |
| `rangeSelect` | 用户点击时间轴背景、拖拽时间轴选择或清除时间范围时。              | `{ type: 'rangeSelect', range }`            |
| `update`      | 数据或配置更新完成时。                                            | `{ type: 'update' }`                        |
| `error`       | 实例创建成功后，更新数据、配置或重新渲染发生错误时。              | `{ type: 'error', error }`                  |

`select.source` 的值为：

| 值         | 来源             |
| ---------- | ---------------- |
| `timeline` | 点击上方时间轴。 |
| `message`  | 点击下方消息。   |
| `api`      | 调用实例方法。   |

事件行为说明：

- `onEvent` 的事件对象始终包含 `type`。
- 用户重复点击当前记录时仍会触发 `select`，用于表示一次交互激活。
- 通过 `select(id)` 选择已经选中的记录时不会重复触发事件。
- `updateOptions({ selectedId })` 属于配置更新，成功后触发 `update`，不会额外触发 `select`。
- `rangeSelect.range` 为 `null` 时表示已清除时间范围；非空时的 `startTime` 和 `endTime` 都是毫秒时间戳。
- 已选择时间范围时，点击单个时间轴片段会清除范围并切换为单条记录选中；点击消息行不会自动清除时间范围。

### 详细信息

选中时间轴片段或消息后，Trace 会在宽屏布局的右侧显示固定高度的紧凑检查器，详情内容超过面板高度时在面板内部滚动，列表不会被详情内容撑高；窄屏会自动切换为上下布局。检查器顶部展示来源、状态和 Token，中间可以展开预览，下面展示请求计时、首个 token 延迟、生成耗时和吞吐量。工具记录还会展示工具名称、输入和输出。点击详情右上角的关闭按钮可以隐藏检查器并清除当前单条记录选中状态。

通过 `details` 传入结构化数据：

```ts
{
  id: 'read-file',
  type: 'tool_call',
  message: '读取项目 README',
  startTime: 1000,
  endTime: 2250,
  details: {
    source: '请求 #1',
    status: 'success',
    preview: '读取项目 README',
    model: 'DeepSeek-V3',
    tool: {
      name: 'read_file',
      input: { path: 'README.md' },
      output: { lines: 42 },
    },
    usage: { inputTokens: 120, outputTokens: 35 },
    timing: { totalMs: 1250, ttftMs: 820, generationMs: 430, throughput: 81.4 },
  },
}
```

`details` 中的标准字段会被优先按结构化方式展示；其他字段也会自动显示。`meta` 中的字段不会在详情面板中渲染，适合放置 `requestId`、traceId 或供宿主应用关联的自定义数据。

Trace 是原生 DOM 组件，不提供 Vue Slots；需要扩展时间轴详情时使用 `renderDetails`，`meta` 仍可保存宿主应用需要关联的业务数据。

### Methods / Expose

| 方法名                | 说明                                                                                           | 签名                                         |
| --------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `setItems`            | 替换记录，并重新计算时间轴范围和每条记录的时长；如果当前选中 ID 不在新记录中，会清除选中状态。 | `(items: readonly TrajectoryItem[]) => void` |
| `select`              | 选中指定记录，传入 `null` 清除选中。                                                           | `(id: string \| null) => void`               |
| `clearSelection`      | 清除当前选中记录。                                                                             | `() => void`                                 |
| `getSelectedId`       | 获取当前选中的记录 ID。                                                                        | `() => string \| null`                       |
| `getSelectedRange`    | 获取当前选中的时间范围，返回归一化后的毫秒时间戳。                                             | `() => TrajectoryRangeSelection \| null`     |
| `clearRangeSelection` | 清除当前时间范围选中状态。                                                                     | `() => void`                                 |
| `updateOptions`       | 更新配置并重新渲染。                                                                           | `(options: TrajectoryUpdateOptions) => void` |
| `destroy`             | 移除组件创建的 DOM 和事件监听。                                                                | `() => void`                                 |

```ts
trace.select('complete')
trace.clearSelection()
trace.getSelectedRange()
trace.clearRangeSelection()
trace.setItems(nextItems)
trace.updateOptions({ durationFormat: 'clock' })
trace.destroy()
```

`setItems` 成功后会触发 `update`。宿主如果维护了选中记录详情，应在 `update` 回调中通过 `getSelectedId()` 重新读取选中 ID，并在返回 `null` 时清除详情。

`updateOptions` 中未传入的 `labels`、`axis` 和 `messages` 分组会保留原配置；传入分组会整体替换，传入空对象即可恢复该分组的默认行为。

已有时间范围时，如果新的记录或配置仍覆盖原范围，组件会保留选区；如果通过 `setItems` 或 `updateOptions({ axis })` 切换到完全不相交的时间窗口，组件会先触发 `update`，再触发 `rangeSelect`，其中 `range` 为 `null`。宿主可以在 `rangeSelect` 的空载荷中同步清除范围摘要或其他外部状态：

```ts
trace.updateOptions({ axis: { startTime: 10_000, endTime: 12_000 } })
// onEvent: { type: 'update' }
// onEvent: { type: 'rangeSelect', range: null }
```

### Types

以下类型从 `@opentiny/tiny-robot/vanilla` 导出。

```ts
type TrajectoryTime = number | Date | string

interface TrajectoryItem {
  readonly id: string
  readonly type: string
  readonly label?: unknown
  readonly message: unknown
  readonly startTime: TrajectoryTime
  readonly endTime: TrajectoryTime
  readonly color?: string
  readonly textColor?: string
  readonly details?: TrajectoryItemDetails
  readonly meta?: Record<string, unknown>
}

interface TrajectoryLabelStyle {
  readonly text?: string
  readonly color: string
  readonly textColor?: string
}

interface TrajectoryAxisOptions {
  readonly startTime?: TrajectoryTime
  readonly endTime?: TrajectoryTime
  readonly compact?: boolean
}

type TrajectoryItemStatus = 'pending' | 'running' | 'success' | 'error' | 'cancelled'

interface TrajectoryToolDetails {
  readonly name: string
  readonly input?: unknown
  readonly output?: unknown
}

interface TrajectoryItemDetails {
  readonly status?: TrajectoryItemStatus
  readonly source?: unknown
  readonly request?: unknown
  readonly model?: unknown
  readonly tool?: string | TrajectoryToolDetails
  readonly preview?: unknown
  readonly input?: unknown
  readonly output?: unknown
  readonly usage?: TrajectoryUsageDetails
  readonly timing?: TrajectoryTimingDetails
  readonly error?: unknown
  readonly [key: string]: unknown
}

interface TrajectoryUsageDetails {
  readonly inputTokens?: number
  readonly outputTokens?: number
  readonly reasoningTokens?: number
  readonly totalTokens?: number
  readonly [key: string]: unknown
}

interface TrajectoryTimingDetails {
  readonly totalMs?: number
  readonly firstTokenAt?: TrajectoryTime
  readonly completedAt?: TrajectoryTime
  readonly ttftMs?: number
  readonly generationMs?: number
  readonly throughput?: number
  readonly [key: string]: unknown
}

type TrajectoryFormatDuration = (durationMs: number, item: TrajectoryItem) => string

type TrajectoryDurationFormat = 'compact' | 'clock' | 'none'

interface TrajectoryMessages {
  readonly empty: string
}

interface TrajectoryOptions {
  readonly container: HTMLElement
  readonly items: readonly TrajectoryItem[]
  readonly labels?: Readonly<Record<string, TrajectoryLabelStyle>>
  readonly axis?: TrajectoryAxisOptions
  readonly durationFormat?: TrajectoryDurationFormat
  readonly formatDuration?: TrajectoryFormatDuration
  readonly messages?: Partial<TrajectoryMessages>
  readonly selectedId?: string | null
  readonly renderDetails?: TrajectoryDetailsRenderer
  readonly onEvent?: (event: TrajectoryEvent) => void
}

interface TrajectoryDetailsRenderContext {
  readonly document: Document
  readonly item: TrajectoryItem
}

type TrajectoryDetailsRenderer = (context: TrajectoryDetailsRenderContext) => Node | null

type TrajectoryUpdateOptions = Partial<Omit<TrajectoryOptions, 'container' | 'items'>>

type TrajectorySelectSource = 'timeline' | 'message' | 'api'

interface TrajectoryRangeSelection {
  readonly startTime: number
  readonly endTime: number
}

type TrajectoryEvent =
  | {
      readonly type: 'select'
      readonly itemId: string | null
      readonly source: TrajectorySelectSource
      readonly item?: TrajectoryItem
    }
  | { readonly type: 'rangeSelect'; readonly range: TrajectoryRangeSelection | null }
  | { readonly type: 'update' }
  | { readonly type: 'error'; readonly error: Error }

interface TrajectoryInstance {
  readonly setItems: (items: readonly TrajectoryItem[]) => void
  readonly select: (id: string | null) => void
  readonly clearSelection: () => void
  readonly getSelectedId: () => string | null
  readonly getSelectedRange: () => TrajectoryRangeSelection | null
  readonly clearRangeSelection: () => void
  readonly updateOptions: (options: TrajectoryUpdateOptions) => void
  readonly destroy: () => void
}
```

`label` 和 `message` 支持任意值。字符串、数字、布尔值和 bigint 会直接显示；其他值会优先转换为 JSON 文本。循环引用或其他无法 JSON 序列化的值会回退到 `String(value)`，如果仍无法转换则显示 `[unserializable]`。复杂工具调用结果建议由宿主先提取摘要或转换为可读文本后再传入。

### CSS Variables

| 变量名                            | 说明                                   | 默认值                         |
| --------------------------------- | -------------------------------------- | ------------------------------ |
| `--tr-trajectory-bg`              | 组件背景颜色。                         | `#ffffff`                      |
| `--tr-trajectory-text`            | 主文字颜色。                           | `#191919`                      |
| `--tr-trajectory-muted`           | 次要文字和时长颜色。                   | `#595959`                      |
| `--tr-trajectory-track`           | 时间轴轨道背景，亮色和暗色主题都生效。 | 亮色 `#eef2f7`；暗色主题边框色 |
| `--tr-trajectory-hover`           | hover 背景颜色。                       | `#f8fafc`                      |
| `--tr-trajectory-selected`        | 选中消息背景。                         | `#eff6ff`                      |
| `--tr-trajectory-selected-border` | 选中时间轴边框。                       | `#93c5fd`                      |

文字颜色默认复用项目已有的 Vanilla Theme；暗色主题下轨道、hover 和选中态也会跟随已有主题变量变化。`--tr-trajectory-track` 会覆盖对应主题的默认轨道背景，例如在挂载容器上设置 `--tr-trajectory-track: magenta`，亮色和暗色轨道都会使用 `magenta`。`--tr-trajectory-gap` 只用于片段之间的分隔线，不属于公开主题变量表；需要调整轨道背景时请使用 `--tr-trajectory-track`。

```css
#trace {
  --tr-trajectory-track: magenta;
}
```

组件会自动接入 Vanilla Theme。`configureVanillaTheme({ colorMode: 'dark' })` 的配置作用域是传入的 `Document`（省略时使用当前文档），同一文档中已接入 Vanilla Theme 的 Trace、QuickAssist 等组件都会同步切换主题；它不会只修改某一个 Trace。若只需要调整单个 Trace，请在其挂载容器上覆盖上述 CSS 变量。

## 交互与限制

- 当前版本是单轴模型；重叠记录会在同一条主时间轴内叠加显示，不支持独立的多轴时间范围。
- `endTime` 必须大于等于 `startTime`；相同时间点会使用最小可见宽度显示。
- `axis` 可以只配置 `startTime` 或 `endTime`；另一侧会根据数据范围计算。
- 记录按照传入数组顺序渲染，建议开发者按时间顺序传入数据。
- 时间轴片段颜色来自单条记录或标签类型配置。
- `none` 模式只隐藏时长列，不影响时间轴的时间计算。
- 组件不依赖任何框架，可以直接在原生 HTML、Vue、React 或其他宿主中使用。
