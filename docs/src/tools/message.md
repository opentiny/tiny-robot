---
outline: [1, 4]
---

# useMessage 消息数据管理

## 概览

`useMessage` 是管理单个 AI 消息流的 Vue Composable。它持有消息和请求状态，调用应用提供的 `responseProvider`，消费完整或流式响应，并通过插件扩展请求、消息与工具调用生命周期。

### 适用场景

- 管理单个对话中的消息发送、流式合并、错误和取消状态；
- 将自定义后端或 OpenAI 兼容响应适配到 TinyRobot 消息组件；
- 使用插件注入请求参数、处理响应块或执行工具调用；
- 需要把消息状态与 `tr-bubble-list`、`tr-sender` 等界面组件自由组合。

`useMessage` 不负责持久化多个会话。需要创建、切换和恢复会话时，使用 [`useConversation`](./conversation)，由它为每个会话管理一个 `useMessage` 引擎。

## 用法示例

### 发送并接收流式消息

提供 `responseProvider`，再把 `messages`、`isProcessing`、`sendMessage` 和 `abortRequest` 连接到消息列表与输入组件，即可形成完整交互。示例使用本地 AsyncGenerator 返回固定内容，不依赖真实服务。

<DocsDemo
  entry="tools/message/MockStream.vue"
  files="tools/message/MockStream.ts"
  title="基础流式消息"
  description="使用本地模拟响应展示发送、增量更新和取消。"
/>

同一时刻只能运行一个用户回合。界面应使用 `canStartTurn` 或 `isProcessing` 控制重复提交；`sendMessage` 本身也会在当前回合不能开始时直接短路。

### 接入响应服务

`responseProvider` 可以返回单个结果，也可以返回 AsyncGenerator。TinyRobot 负责消费响应和更新消息，但请求 URL、鉴权、协议映射、服务端密钥和 HTTP 错误仍由应用负责。

#### SSE 流式响应

下面的集成示例请求文档站的 `/api/chat/completions`，并使用 `sseStreamToGenerator` 把 SSE `Response` 转成 AsyncGenerator。在 Playground 中，响应由本地模拟生成。接入自己的服务时，应在服务端保存密钥，并把非 OpenAI 兼容数据映射为 `ChatCompletion`。

<DocsDemo
  entry="tools/message/Basic.vue"
  files="tools/message/Basic.ts, tools/message/demoResponseProvider.ts, chat/shared/demoChatReply.ts"
  title="接入 SSE 服务"
  description="通过站点 API 获取流式响应；部署时需要提供对应的服务端接口。"
/>

#### 非流式响应

返回 `Promise<ChatCompletion>` 时，`useMessage` 会一次性合并完整响应，适合不支持 SSE 的后端。

<DocsDemo
  entry="tools/message/NonStreaming.vue"
  files="tools/message/NonStreaming.ts, tools/message/demoResponseProvider.ts, chat/shared/demoChatReply.ts"
  title="非流式响应"
  description="等待完整响应后一次性更新助手消息。"
/>

### 呈现请求状态

`requestState` 描述整个回合，`processingState` 细分正在请求还是正在合并响应。界面可以用这些状态显示进度、禁用输入并提供取消操作。

<DocsDemo
  entry="tools/message/RequestState.vue"
  files="tools/message/RequestState.ts, tools/message/demoResponseProvider.ts, chat/shared/demoChatReply.ts"
  title="请求状态"
  description="观察请求、响应合并、完成和取消阶段。"
/>

### 处理错误

`responseProvider` 或会向外传播的生命周期钩子抛错时，当前回合进入 `error`，调用 `sendMessage` / `send` 得到的 Promise 会拒绝。`onFinally` 是例外：其同步异常只会记录到控制台，不会改变回合状态或拒绝发送 Promise。插件的 `onError` 可以追加可见错误消息，但不会吞掉原始错误；调用方仍应捕获 Provider 和可传播钩子的错误。

<DocsDemo
  entry="tools/message/ErrorHandling.vue"
  files="tools/message/ErrorHandling.ts, tools/message/demoResponseProvider.ts, chat/shared/demoChatReply.ts"
  title="错误处理"
  description="通过 onError 把请求失败转成对话内可见反馈。"
/>

### 调整请求与响应

#### 修改请求参数

`onBeforeRequest` 在消息清洗和请求发送前运行，可以注入 system 消息、模型参数或工具定义。`requestBody.messages` 中的消息、普通对象和数组都是当次请求的副本，改写 `content` 或其中的内容项不会写回历史。示例会显示收到的请求，便于验证。

<DocsDemo
  entry="tools/message/OnBeforeRequest.vue"
  files="tools/message/OnBeforeRequest.ts, tools/message/demoResponseProvider.ts, chat/shared/demoChatReply.ts"
  title="修改请求参数"
  description="在请求前注入额外消息与参数。"
/>

#### 自定义响应块处理

顶层 `onCompletionChunk` 会取代默认合并入口。需要保留默认消息合并时，必须调用 `runDefault()`；插件中的同名钩子则在顶层处理之后继续运行。

顶层钩子按选定 choice 的分片顺序触发。首次选定时，会先重放该候选之前暂存的角色声明、工具 ID 等分片，再处理当前分片；每次回调中的 `choice` 和 `chunk` 都对应同一个原始分片，`runDefault()` 只合并本次分片。自定义合并可以逐次处理 `choice.delta`，保留工具 `id` 等标识字段，并追加正文和工具参数。插件钩子接收当前处理的原始响应块，暂存分片重放不会额外触发插件钩子；未选定时 `choice` 为 `undefined`。

取消或销毁引擎后，会停止分片重放和消息合并；取消后到达的延迟分片也会被忽略。配置默认 Trace 采集器后，取消前已写入消息的正文、推理内容和工具调用会保留在 Trace 中，并以取消状态结束正在进行的模型请求。配置方式见 [Trace](#trace)。

下方示例统计本回合已处理的选定 choice 分片数，包含首次选定时重放的暂存分片；`choices: []` 的用量分片不会触发顶层钩子。插件中的 `onCompletionChunk` 可统计实际进入该钩子的原始响应块数。取消或销毁可能发生在 Provider 产出之后、插件处理之前，因此该计数可能少于 Provider 的实际产出数。若需精确统计 Provider 实际产出的块数，应在 Provider 返回的流中计数。

<DocsDemo
  entry="tools/message/CustomChunk.vue"
  files="tools/message/CustomChunk.ts, tools/message/demoResponseProvider.ts, chat/shared/demoChatReply.ts"
  title="自定义响应块处理"
  description="统计已处理的选定 choice 分片数，并继续执行默认消息合并。"
/>

### 执行工具调用

`toolPlugin` 把工具 schema 写入请求，在模型返回 `tool_calls` 后执行工具、追加 tool 消息并继续请求。工具执行、审批、权限和副作用由应用负责；`useMessage` 只协调回合状态和消息链。

<DocsDemo
  entry="tools/message/ToolCall.vue"
  files="tools/message/ToolCall.ts"
  title="工具调用"
  description="使用本地模拟工具完成声明、执行和结果回传。"
/>

## API

`useMessage`、插件和 Types 小节列出的类型均从 `@opentiny/tiny-robot-kit` 导入。

```typescript
const message = useMessage(options: UseMessageOptions): UseMessageReturn
```

### 配置

| 配置项                        | 类型                            | 必填 | 默认值                             | 说明                                                                                                     |
| ----------------------------- | ------------------------------- | ---- | ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `responseProvider`            | `ResponseProvider`              | 是   | —                                  | 接收清洗后的请求体与 `AbortSignal`，返回完整或流式响应。初始化后也可通过返回对象中的同名 Ref 动态替换。  |
| `initialMessages`             | `ChatMessage[]`                 | 否   | `[]`                               | 创建引擎时读取并转为响应式消息；后续替换原数组不会同步。                                                 |
| `autoDispose`                 | `boolean`                       | 否   | `true`                             | 是否在当前 Vue scope 销毁时自动释放引擎。由 `useConversation` 创建的会话引擎由 conversation owner 管理。 |
| `requestMessageFields`        | `string[]`                      | 否   | `[]`（保留所有字段）               | 请求消息字段白名单。非空时先选择这些字段。                                                               |
| `requestMessageFieldsExclude` | `string[]`                      | 否   | `['state', 'metadata', 'loading']` | 在白名单处理后排除字段，避免把界面状态发给模型。                                                         |
| `plugins`                     | `UseMessagePlugin[]`            | 否   | `[]`                               | 在默认插件之后安装的插件。配置只在初始化时读取；同名插件以后者覆盖前者。                                 |
| `trace`                       | `TraceSink`                     | 否   | —                                  | 接收模型请求与工具运行事件；默认采集器同时提供 `getItems()`、`subscribe()` 和 `clearHistory()`。         |
| `onCompletionChunk`           | `(context, runDefault) => void` | 否   | —                                  | 顶层响应块处理入口；提供后不会自动执行默认合并。                                                         |

#### ResponseProvider

```typescript
type ResponseProvider<T = ChatCompletion> = (
  requestBody: MessageRequestBody,
  abortSignal: AbortSignal,
) => Promise<T> | AsyncGenerator<T> | Promise<AsyncGenerator<T>>
```

每次请求都会创建新的 `AbortSignal`。Provider 应把它传给 `fetch` 或自己的异步任务，并在取消后停止继续产出响应块。返回结果需要符合 `ChatCompletion` 的完整响应或流式 chunk 结构。

引擎按每次 Provider 请求选择并保持一个 choice，默认 Trace 使用相同规则。首次出现有效输出（正文、推理内容或工具函数名、参数等）时，优先选择同一分片中有有效输出的 `index: 0`，否则选择第一个有有效输出的候选。选定后只合并该索引的后续分片，即使后来收到其他索引的输出也不会切换。只有角色声明、空内容或工具调用 ID 的分片不会提前锁定索引；工具结构分片会按 choice 暂存，选定后再合并对应候选的数据。若响应结束时始终没有有效输出，则优先采用 `index: 0`，否则采用最先出现的候选，并将其结束原因传给 `onAfterRequest`，以保留 `length` 自动续写等行为。

#### Trace

```typescript
import { createCompletionTraceCollector, useMessage } from '@opentiny/tiny-robot-kit'
import { onScopeDispose, shallowRef } from 'vue'

const trace = createCompletionTraceCollector()
const message = useMessage({ responseProvider, trace })

const items = shallowRef(trace.getItems())
onScopeDispose(
  trace.subscribe((snapshot) => {
    items.value = snapshot
  }),
)

function clearTraceHistory() {
  trace.clearHistory()
}
```

在 `<script setup>` 或其他 Vue effect scope 中使用上述示例，调试面板可绑定 `items`。`trace` 接收消息引擎与工具运行时产生的类型化事件，开始时间、结束状态和耗时由运行时记录。注册 `toolPlugin` 后，工具调用、等待确认、工具结果和工具失败也会自动收集。

本节示例展示轨迹数据的订阅和读取。`@opentiny/tiny-robot/vanilla` 已导出 `createTrace`，可以将采集器快照直接传给 Trace 的 `setItems()`；完整的对话接入示例见 [Trace 的 Kit 集成示例](../components/trace#kit-integration)。

默认采集器实现 `TraceSink`，同时提供快照与订阅；读取与订阅共享不可变条目以复用历史数据，条目及其嵌套字段在类型上只读。包含二进制视图、`ArrayBuffer`、`SharedArrayBuffer`、`Map`、`Set` 或 `Date` 等可变内部状态的条目会为每位读取者单独复制。Vue 响应式对象中的类型化数组和 `DataView` 也会保留视图类型、偏移及长度，并独立复制底层字节；共享缓冲区的副本不与原输入或其他读取者共用内存。同一快照中的其他不可变条目仍会复用。`clearHistory()` 只清除已结束的轮次，保留流式请求、工具执行及等待确认的整个回合，后续事件继续归入原请求并保留开始时间。`reset()` 则清空全部状态，不用于清理活跃回合的历史。

待审批工具的 Trace 关联保存在工具消息的内部 `metadata` 中，持久化会话消息时需要保留该字段。重建引擎后，工具的开始和结束事件继续关联原请求，后续模型请求使用新的请求 ID；恢复后直接调用 `message.abortRequest()` 也会记录工具与回合的终止事件。多个引擎先后使用同一个 `TraceSink` 实例恢复同一回合时，最新引擎接管该回合的 Trace 上报，旧引擎的延迟回调及销毁不会覆盖恢复后的记录。旧消息若没有保存该关联，恢复时会使用新引擎的关联标识。

恢复待审批回合时，会发送 `turn.paused`，并为尚未上报的待审批工具发送 `tool.pending`；这两类恢复初始化事件都带有 `restored: true`。复用同一个 `TraceSink` 且该回合仍有活跃 Trace 状态时，每次重建仍会收到 `turn.paused`；具有相同请求 ID 和工具调用 ID、且已上报的 `tool.pending` 才会去重。若使用全新的接收端，或先销毁原引擎、释放该回合的 Trace 状态后再复用同一个接收端，则会重新收到带有 `restored: true` 的 `tool.pending`。按事件统计新增暂停次数或新增工具等待次数时，应跳过 `event.restored === true` 的事件。

引擎销毁时，未结束的模型请求和工具调用会被标记为 `cancelled`。工具准备阶段抛错时，会发出 `tool.preparation.ended` 并生成失败工具结果；该事件表示工具尚未开始执行。自定义接收端或订阅者的同步异常、异步拒绝不会中断消息发送及工具执行。

直接使用 `@opentiny/tiny-robot-kit/core` 的消息引擎时，可以通过 `trace` 选项接入同一套自动追踪：

```typescript
import {
  createMessageEngine,
  createNativeMessageAdapter,
  createCompletionTraceCollector,
} from '@opentiny/tiny-robot-kit/core'

const trace = createCompletionTraceCollector()
const engine = createMessageEngine(createNativeMessageAdapter(), {
  responseProvider,
  trace,
})
```

Core 引擎通过 `engine.abort()` 取消当前回合；Vue 的 `useMessage()` 返回对象使用 `message.abortRequest()`。

接入应用已有的 `telemetryQueue` 时，只需实现 `record(event)`，Core 和 Vue 使用相同的 `TraceSink` 接口：

```typescript
const engine = createMessageEngine(createNativeMessageAdapter(), {
  responseProvider,
  trace: {
    record(event) {
      if (event.type === 'request.ended') {
        telemetryQueue.enqueue({
          turnId: event.turnId,
          requestId: event.requestId,
          status: event.status,
          durationMs: event.durationMs,
        })
      }
    },
  },
})
```

上传与持久化由应用负责。所有事件携带 `turnId`、`requestId` 和毫秒时间戳；`request.ended`、`tool.ended` 额外提供结束状态、开始时间、结束时间与 `durationMs`。`request.chunk` 对应进入 Trace 处理阶段的原始响应块，取消时不保证收到 Provider 的全部产出。

`record()` 可以返回 Promise，引擎会捕获拒绝但不会等待完成。需要异步上传时，接收端应自行保持事件队列的顺序。

已有的完整响应或有序分片数组可以直接转换为展示项：

```typescript
import { completionToTraceItems } from '@opentiny/tiny-robot-kit'

const items = completionToTraceItems({ completion: savedCompletion })
```

转换器接受 OpenAI SDK、Kit Core 和 Vue 的响应类型。转换可恢复模型回复和工具调用意图；实际工具执行的状态和耗时来自运行时事件。

### 状态

| 返回字段           | 类型                                         | 写入方      | 说明                                                                                                       |
| ------------------ | -------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------- |
| `messages`         | `Ref<ChatMessage[]>`                         | 引擎 / 应用 | 当前消息列表。引擎追加用户、助手和工具消息；应用可以用于初始化后的界面调整，但应避免在请求中重排当前回合。 |
| `requestState`     | `Ref<RequestState>`                          | 引擎        | 当前回合状态。                                                                                             |
| `processingState`  | `Ref<RequestProcessingState \| undefined>`   | 引擎        | 仅在 `requestState === 'processing'` 时有值。                                                              |
| `responseProvider` | `Ref<UseMessageOptions['responseProvider']>` | 应用        | 修改 `.value` 后，后续请求使用新的 Provider；正在执行的请求仍使用回合开始时的 Provider。                   |

### 派生状态

| 返回字段       | 类型                   | 说明                                                       |
| -------------- | ---------------------- | ---------------------------------------------------------- |
| `isProcessing` | `ComputedRef<boolean>` | 当前是否正在请求或合并响应；暂停等待外部确认时为 `false`。 |
| `isPaused`     | `ComputedRef<boolean>` | 当前回合是否暂停。                                         |
| `canStartTurn` | `ComputedRef<boolean>` | 是否允许开始新回合。处理或暂停期间为 `false`。             |

### 动作

| 动作              | 签名                                                              | 短路、错误与副作用                                                                                                                                                             |
| ----------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sendMessage`     | `(content: string) => Promise<void>`                              | 去除首尾空白后追加一条 user 消息并运行回合。空文本或 `canStartTurn === false` 时警告并直接完成；请求错误会拒绝 Promise。                                                       |
| `send`            | `(...messages: ChatMessage[]) => Promise<void>`                   | 原样追加一组消息并运行回合。当前不能开始回合时警告并直接完成；请求错误会拒绝 Promise。                                                                                         |
| `abortRequest`    | `() => Promise<void>`                                             | 取消正在处理的 Provider 并等待回合离开 processing；暂停时执行插件清理并转为 aborted；没有活动回合时直接完成。                                                                  |
| `dispatchCommand` | `<Result>(command: string, payload?: unknown) => Promise<Result>` | 调用注册该命令的插件。未知、禁用或当前状态不允许的命令会拒绝 Promise；命令可以追加消息、恢复暂停回合或请求下一轮。                                                             |
| `dispose`         | `() => void`                                                      | 永久停止消息引擎并发起插件清理；同步返回，不等待异步清理完成，清理失败会被捕获并记录。默认在 Vue effect scope 销毁时自动调用；设置 `autoDispose: false` 后需由调用方显式调用。 |

### 请求状态

| `requestState` | 含义                                     | 可开始新回合 |
| -------------- | ---------------------------------------- | ------------ |
| `idle`         | 引擎刚创建，尚未运行回合。               | 是           |
| `processing`   | 正在执行钩子、请求 Provider 或合并响应。 | 否           |
| `paused`       | 当前回合等待工具确认或其他外部恢复。     | 否           |
| `completed`    | 当前回合正常结束。                       | 是           |
| `aborted`      | 当前回合已取消。                         | 是           |
| `error`        | Provider 或生命周期抛错。                | 是           |

`processingState` 的内置值包括：

- `requesting`：准备请求、等待首个有效响应块或发起后续请求；
- `completing`：已经收到响应块并正在合并；
- `pausing`：插件正在把当前回合转换为暂停状态；
- 插件也可以通过 `setRequestState` 使用自定义字符串。

### 插件

默认安装 `thinkingPlugin()` 和 `lengthPlugin()`。传入同名插件可以覆盖默认实例，例如使用 `thinkingPlugin({ disabled: true })` 禁用思考状态处理。`toolPlugin` 不会默认安装。

#### 生命周期

| 钩子                           | 时机与执行规则                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| `onInit`                       | 引擎创建时同步执行；必须通过初始化上下文的 setter 修改状态，不能返回 Promise 或其他值。    |
| `onTurnStart`                  | 新用户回合开始后、首个请求前，按插件顺序等待执行。恢复暂停回合时不重复调用。               |
| `onBeforeRequest`              | 每次请求发送前按插件顺序等待执行，包括插件触发的后续请求。                                 |
| `onRequestPrepared`            | 请求 finalizer 和消息字段清洗完成后、Provider 调用前执行；每个钩子接收独立的只读请求快照。 |
| `onCompletionChunk`            | 顶层响应块处理完成后同步调用；是否已经执行默认合并取决于顶层处理是否调用 `runDefault()`。  |
| `onAfterRequest`               | 一次 Provider 响应消费完成后并行执行；可以追加消息或请求下一轮。                           |
| `onTurnPause` / `onTurnResume` | 回合进入暂停状态后 / 从暂停状态恢复请求前，按插件顺序等待执行。                            |
| `onTurnAbort`                  | 处理或暂停回合被外部取消时按插件顺序等待执行。                                             |
| `onTurnEnd`                    | 回合正常完成后按插件顺序等待执行。取消回合不调用。                                         |
| `onError`                      | 回合出错后按插件顺序等待执行；钩子错误会记录但不替换原始错误。                             |
| `onFinally`                    | 每次回合结束时同步执行；钩子错误只记录。                                                   |
| `onDispose`                    | 永久销毁时调用一次，可返回 Promise；同步异常和异步拒绝会记录，`dispose()` 不等待清理完成。 |
| `commands`                     | 注册供 `dispatchCommand` 调用的命令。命令名全局重复会在初始化时抛错。                      |

`BasePluginContext` 提供当前消息、回合 ID、请求状态、`AbortSignal`、插件列表和 `customContext`。`customContext` 只在当前回合内共享；新回合会重置，暂停与恢复期间保留。

#### lengthPlugin

模型以 `finish_reason: 'length'` 结束时，`lengthPlugin` 追加一条 user 消息并自动请求下一段。它默认启用。

| 配置项            | 类型     | 默认值                                         | 说明                             |
| ----------------- | -------- | ---------------------------------------------- | -------------------------------- |
| `continueContent` | `string` | `'Please continue with your previous answer.'` | 自动续写时追加的 user 消息内容。 |

#### thinkingPlugin

`thinkingPlugin` 根据 `reasoning_content` 更新助手消息的 `state.thinking` 和 `state.open`。收到思考内容时展开，收到正文或回合正常完成时收起。

用户取消请求或 Provider 以 `AbortError` 中止时，插件会结束仍在进行的思考。回合结束时，保留了正文的消息会收起思考内容并显示「已思考」，包括取消后仍写入消息的缓冲正文。尚无正文的消息写入 `state.thinkingAborted`，内置气泡显示「停止思考」，并保留已有的思考内容和展开状态。

插件默认启用，其他配置来自通用插件字段。

#### skillPlugin

使用 Skill 时，在 `plugins` 中注册 `skillPlugin`。采用 [会话级接入](./skill#skill-session) 时，Kit 维护 Skill 目录和加载记录，并组装发给模型的上下文。已有 [按轮接入](./skill#skill-turn) 的应用继续读取当前轮的 instructions，并决定如何传给 Provider。

#### toolPlugin

`toolPlugin` 需要显式传入 `plugins`。`getTools` 提供工具 schema，`callTool` 执行没有本地 handler 的 function tool。会话级 `skillPlugin` 可提供 `load_skills` 和资源工具。

`onToolCallPending` 在工具标记为等待确认后、回合实际暂停前触发。它是观察通知，同步抛错或异步拒绝不会中断暂停与后续审批流程；需要在回合暂停后执行逻辑时，使用 `onTurnPause`。

| 配置项                            | 类型                                                                              | 必填 | 默认值                               | 说明                                                                                       |
| --------------------------------- | --------------------------------------------------------------------------------- | ---- | ------------------------------------ | ------------------------------------------------------------------------------------------ |
| `getTools`                        | `(context) => MaybePromise<ToolProviderItem[]>`                                   | 是   | —                                    | 返回当前请求可用的 OpenAI tool schema 或带本地 handler 的 runtime tool。                   |
| `callTool`                        | `(toolCall, context) => MaybeStreamableResult<string \| Record<string, unknown>>` | 是   | —                                    | 执行普通 function tool。结果写入对应 tool 消息；上下文包含 `toolMessage` 和 `toolSource`。 |
| `beforeCallTools`                 | `(toolCalls, context) => Promise<void>`                                           | 否   | —                                    | 执行一批工具前进行校验、鉴权或遥测。                                                       |
| `shouldPauseToolCall`             | `(toolCall, context) => boolean \| Promise<boolean>`                              | 否   | —                                    | 返回 `true` 时暂停当前工具；AskUser 只暂停对应调用，同批其他工具仍按普通流程执行。         |
| `maxToolRounds`                   | `number`                                                                          | 否   | 不限制                               | 单个用户回合允许的工具调用批次数；必须为非负整数，`0` 表示不执行工具。                     |
| `onLimitExceeded`                 | `(toolCalls, context) => MaybePromise<void>`                                      | 否   | —                                    | 下一批超过轮次上限时调用；不能放行超限工具。                                               |
| `onToolCallStart`                 | `(toolCall, context) => void`                                                     | 否   | —                                    | tool 消息已追加、实际执行前调用。                                                          |
| `onToolCallEnd`                   | `(toolCall, context) => void`                                                     | 否   | —                                    | 工具以 `success`、`failed`、`cancelled` 或 `denied` 结束时调用。                           |
| `toolCallAwaitingApprovalContent` | `string`                                                                          | 否   | `'Tool call awaiting confirmation.'` | 等待确认时写入 tool 消息的内容。                                                           |
| `toolCallCancelledContent`        | `string`                                                                          | 否   | `'Tool call cancelled.'`             | 取消或补齐缺失 tool 消息时使用的内容。                                                     |
| `toolCallFailedContent`           | `string`                                                                          | 否   | `'Tool call failed.'`                | 执行失败或拒绝时使用的内容。                                                               |
| `persistPausedTurn`               | `boolean`                                                                         | 否   | `true`                               | 是否把暂停回合快照写入浏览器 LocalStorage，以便重建引擎后恢复。                            |
| `autoFillMissingToolMessages`     | `boolean`                                                                         | 否   | `false`                              | 下一轮请求前是否为历史中缺失的 tool 结果补充取消消息。                                     |
| `askUser`                         | `boolean`                                                                         | 否   | `false`                              | 是否启用 `ask_user` 工具。启用后会自动注册工具、暂停对应调用，并在恢复时返回结构化答案。   |
| `askUserPrompt`                   | `string`                                                                          | 否   | 使用默认提示词                       | 启用 `askUser` 时提供给模型的自定义提示词。                                                |

启用 `askUser` 后，模型可以通过结构化表单向用户收集信息。界面层可使用 `useAskUserRuntime` 处理表单状态变化和提交事件，提交成功后会恢复对应的工具调用；普通工具仍通过 `getTools` 和 `callTool` 接入。

#### AskUser 协议

默认提示词要求模型在每次调用中生成顶层字段 `heading`，作为整张卡片的标题。即使只有一道题，也应使用用户的语言简短概括需要确认的内容，例如「选择团建方案」。为兼容已有调用，Kit 仍接受省略 `heading` 的参数。

`ask_user` 用于描述要向用户提出的问题、候选答案和回答约束。一次调用使用统一的 `questions` 结构：每题使用唯一的 `id` 和完整的 `question`；可选的 `summary` 用作多题表单的步骤条短标题，不参与结果返回。没有 `options` 的问题收集文本；有 `options` 的问题通过 `multiSelect` 区分单选和多选，`allowCustom` 决定是否允许用户输入候选项之外的答案。选项的 `label` 同时是用户看到的文字和返回给模型的值，`description` 只用于补充说明。

```json
{
  "name": "ask_user",
  "arguments": {
    "heading": "生产发布确认",
    "questions": [
      {
        "id": "environment",
        "summary": "发布环境",
        "question": "本次变更发布到哪个环境？",
        "options": [
          { "label": "预发布环境", "description": "先完成验证" },
          { "label": "生产环境", "description": "直接面向线上用户" }
        ],
        "multiSelect": false,
        "allowCustom": true
      },
      {
        "id": "services",
        "summary": "涉及服务",
        "question": "本次发布涉及哪些服务？",
        "options": [{ "label": "订单服务" }, { "label": "库存服务" }],
        "multiSelect": true,
        "allowCustom": true
      },
      { "id": "summary", "summary": "变更说明", "question": "请简要说明本次变更内容。" }
    ]
  }
}
```

工具结果包含交互级的 `outcome` 和按问题 ID 索引的 `answers`。交互完成时 `outcome` 为 `completed`；取消或失败时返回对应状态。文本和单选返回字符串，多选返回字符串数组；确认类问题使用单选问题表达，返回被选中的 option label，不返回布尔值。所有问题都可以跳过，并使用显式的 `skipped` 状态：

文本和自定义答案最多 4000 个字符，多选最多包含 50 个值，单次提交的所有答案合计最多 20,000 个字符；超出任一限制的提交会作为可重试的答案校验错误处理。

```json
{
  "outcome": "completed",
  "answers": {
    "environment": { "status": "answered", "value": "生产环境" },
    "services": { "status": "answered", "value": ["订单服务", "会员服务"] },
    "summary": { "status": "skipped" }
  }
}
```

外层工具消息仍通过标准的 `tool_call_id` 关联本次调用，不需要在参数或结果中重复生成交互 ID。`outcome` 的含义如下：`completed` 表示交互已完成，即使所有问题都被跳过也成立；`cancelled` 表示用户取消、拒绝或回合中止；`failed` 表示参数、答案或交互状态校验失败，或发生内部错误。取消结果可包含 `reason`；失败结果包含 `error.code`、`error.message` 和 `error.retryable`。错误码为 `invalid_arguments`、`invalid_answer`、`invalid_state` 或 `internal_error`；`retryable` 表示模型是否可以修正问题并重新发起一次 AskUser 调用，不表示可以恢复同一个已结束的表单。

失败结果示例：`{ "outcome": "failed", "error": { "code": "invalid_arguments", "message": "ask_user arguments must be valid JSON", "retryable": true } }`。

同一次调用中的问题必须彼此独立，并且即使其他问题被跳过也仍然有意义；依赖先前答案的追问应放到后续调用。不要并行调用多个 `ask_user`。依赖 AskUser 答案的普通工具必须等结果返回后再调用；与所有可能答案都无关的工具可以和 `ask_user` 并行执行。Kit 不会推断普通工具是否依赖用户答案，模型应根据工具参数和任务语义判断调用顺序；若答案被跳过，不要发起依赖该答案的追问或工具调用。

`askUserPrompt` 用于替代默认的 AskUser 提示词并注入 system message，不会替换应用已有的其他 system instructions。自定义内容必须保留上述输入、输出、跳过和执行顺序规则，否则模型可能生成无法解析或执行顺序错误的调用。

界面层可以向 `useAskUserRuntime` 发送 `ask-user:cancel` 事件取消当前表单；runtime 会调用 `TOOL_REJECT_COMMAND`，并将结果返回为 `outcome: "cancelled"`。

工具审批通过插件命令完成：

```typescript
await message.dispatchCommand(TOOL_RESUME_COMMAND, { toolCallId: 'call-123' })
await message.dispatchCommand(TOOL_REJECT_COMMAND, {
  toolCallId: 'call-456',
  reason: '用户拒绝执行该工具',
})
```

两个命令每次只处理一个 `toolCallId`，并返回 `ToolCallCommandResult`。拒绝会把该工具标记为 `denied`，回合可以继续处理其他调用。恢复时会重新检查工具是否可用。若工具已不可用，命令仍可返回 `resumed`，工具状态则是 `denied`。从发起调用的 assistant 消息读取 `state.toolCall[toolCallId].status`，可查看实际执行结果。

Vue 的 `useMessage` 通过 `toolPlugin` 的 `getTools` 和 `callTool` 接入应用工具。直接使用 `@opentiny/tiny-robot-kit/core` 的消息引擎时，也可以在 `plugins` 中注册实现了 `ToolProvider` 的插件。需要在重建引擎后继续审批时，请为提供方设置稳定的 `name`，并在恢复时注册同名提供方。匿名提供方的待审批调用只能在原引擎中继续，并且工具仍须由原提供方提供。重建引擎后，已保存的匿名调用会被拒绝，需要发起新的调用并重新审批。

本轮工具插件被禁用、原提供方不可用、来源发生变化或无法核对时，Tool 消息会返回 `Tool call disabled.`。原来的 runtime tool 不可用时，审批不会改用应用的 `callTool`。Kit 在 Tool 消息的 metadata 中保存来源信息，应用持久化待审批消息时应保留该 metadata，以便 Kit 恢复时校验来源。

一个工具调用轮次是一条包含一个或多个 `tool_calls` 的 assistant 响应。同一响应中的多个调用只计一轮。下一批超过 `maxToolRounds` 时，该批工具不会执行；插件补充取消结果后发起不允许再次调用工具的关闭请求。

### Types

| 类型名                                                  | 类别 / 用途 | 说明                                                           |
| ------------------------------------------------------- | ----------- | -------------------------------------------------------------- |
| `UseMessageOptions`                                     | 配置        | `useMessage` 初始化配置。                                      |
| `UseMessageReturn`                                      | 返回值      | 响应式状态、派生状态和动作。                                   |
| `CompletionTraceCollector`                              | Trace 状态  | 收集模型请求、流式响应、工具调用和生命周期结果。               |
| `TraceSink` / `TraceEvent`                              | Trace 事件  | 运行事件接收接口与带有关联标识、时间信息的类型化事件。         |
| `TraceItem`                                             | Trace 数据  | 用于订阅、持久化和应用渲染的轨迹数据结构。                     |
| `createCompletionTracePlugin`                           | Trace 工厂  | 创建将 MessageEngine 模型与工具生命周期写入 TraceSink 的插件。 |
| `ResponseProvider<T>`                                   | 回调        | 完整或流式响应提供者。                                         |
| `MessageRequestBody`                                    | 请求模型    | 至少包含 `messages`，并允许 Provider 所需的其他字段。          |
| `ChatMessage`                                           | 数据模型    | 消息对象；包含角色、内容、元数据和可选工具字段。               |
| `ChatCompletion` / `CompletionChoice`                   | 响应模型    | Provider 返回的完整或增量响应结构。                            |
| `RequestState` / `RequestProcessingState`               | 状态        | 回合状态和处理子状态。                                         |
| `UseMessagePlugin`                                      | 扩展接口    | Vue 消息引擎插件及生命周期。                                   |
| `UseMessagePluginCommandHandler`                        | 扩展接口    | 插件命令处理函数。                                             |
| `BasePluginContext`                                     | 插件上下文  | 插件读取状态、共享回合数据和响应取消信号的上下文。             |
| `UseMessagePluginInitContext`                           | 插件上下文  | `onInit` 专用的同步初始化上下文。                              |
| `UseMessageErrorContext`                                | 插件上下文  | `onError` 上下文，额外提供错误和追加消息动作。                 |
| `UseMessageToolActionContext`                           | 工具上下文  | 批量工具执行前的上下文，包含 assistant 消息。                  |
| `UseMessageCallToolContext`                             | 工具上下文  | `callTool` 上下文，额外包含 tool 消息和工具来源。              |
| `UseMessageToolLimitExceededContext`                    | 工具上下文  | 工具轮次超限上下文。                                           |
| `UseMessageToolCallContext`                             | 工具上下文  | 单个工具开始、结束与暂停判断的上下文。                         |
| `ToolCallCommandPayload` / `ToolCallCommandResult`      | 命令        | 工具确认和拒绝命令的参数与结果。                               |
| `UseMessageSkillPluginOptions`                          | Skill 配置  | Vue 按轮 Skill 配置，保留 interface 扩展能力。                 |
| `UseMessageSessionSkillPluginOptions`                   | Skill 配置  | Vue 会话级 Skill 配置。                                        |
| `SkillRequestContext` / `SkillSelection`                | Skill 状态  | 当前请求的 Skill 解析结果和选择模式。                          |
| `Tool` / `ToolCall`                                     | 工具模型    | 请求工具定义和消息中的工具调用结构。                           |
| `Choice` / `DeltaChoice` / `Usage`                      | 响应模型    | 完整选择、增量选择和 token 使用量。                            |
| `AsyncStreamableResult<T>` / `MaybeStreamableResult<T>` | 工具类型    | 描述 Promise、AsyncGenerator 和同步工具结果。                  |

`toolPlugin` 的工具项与工具来源当前没有从包根导出独立的命名类型；调用 `toolPlugin` 时应依靠参数推断。插件只为 function tool 建立名称去重、来源记录和 runtime handler 路由。OpenAI `custom` tool 可以保留在请求体中，但不会进入这套本地执行流程。

## 迁移与弃用

本页描述当前公开 API。仍在使用 `client`、`messageState` 或旧事件入口的项目，可参考 [useMessage 迁移](../migration/v0.4/use-message) 进入以 `responseProvider`、请求状态和插件为核心的当前架构；迁移后请以本页 API 为准。
