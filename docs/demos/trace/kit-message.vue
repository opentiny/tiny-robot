<template>
  <div class="trace-kit-demo">
    <div class="trace-kit-demo__controls">
      <button type="button" :disabled="isProcessing" @click="sendExample">发送示例问题</button>
      <button type="button" :disabled="isProcessing" @click="handleSubmit('模拟请求失败')">模拟请求失败</button>
      <button type="button" :disabled="!isProcessing" @click="abortRequest">取消请求</button>
      <button type="button" :disabled="isProcessing" @click="resetConversation">重置会话</button>
      <span aria-live="polite">{{ statusText }} · {{ items.length }} 条轨迹</span>
    </div>

    <div class="trace-kit-demo__tabs" role="tablist" aria-label="性能诊断内容">
      <button
        id="trace-kit-chat-tab"
        type="button"
        role="tab"
        :aria-selected="activePanel === 'chat'"
        :tabindex="activePanel === 'chat' ? 0 : -1"
        aria-controls="trace-kit-chat-panel"
        @click="selectPanel('chat')"
        @keydown="handleTabKeydown"
      >
        对话
      </button>
      <button
        id="trace-kit-trace-tab"
        type="button"
        role="tab"
        :aria-selected="activePanel === 'trace'"
        :tabindex="activePanel === 'trace' ? 0 : -1"
        aria-controls="trace-kit-trace-panel"
        @click="selectPanel('trace')"
        @keydown="handleTabKeydown"
      >
        运行轨迹
      </button>
    </div>

    <p v-if="errorMessage" class="trace-kit-demo__hint" role="alert">{{ errorMessage }}</p>
    <div class="trace-kit-demo__composer">
      <tr-sender
        v-model="inputMessage"
        :loading="isProcessing"
        :placeholder="isProcessing ? '正在分析性能问题...' : '描述接口耗时、数据库负载或最近的变更'"
        :clearable="true"
        @submit="handleSubmit"
        @cancel="abortRequest"
      />
    </div>
    <section
      id="trace-kit-chat-panel"
      v-show="activePanel === 'chat'"
      class="trace-kit-demo__panel trace-kit-demo__chat"
      role="tabpanel"
      aria-labelledby="trace-kit-chat-tab"
      :aria-hidden="activePanel !== 'chat'"
    >
      <div class="trace-kit-demo__chat-scroll">
        <tr-bubble-list :messages="messages" :role-configs="roles" />
      </div>
    </section>

    <section
      id="trace-kit-trace-panel"
      v-show="activePanel === 'trace'"
      class="trace-kit-demo__panel trace-kit-demo__trace-panel"
      role="tabpanel"
      aria-labelledby="trace-kit-trace-tab"
      :aria-hidden="activePanel !== 'trace'"
    >
      <div class="trace-kit-demo__trace-scroll">
        <p v-if="items.length" class="trace-kit-demo__timeline-note">
          时间轴收起空闲间隔，详情和范围选择使用实际时间。
        </p>
        <div ref="container" class="trace-kit-demo__trace" />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { TrBubbleList, TrSender, type BubbleRoleConfig } from '@opentiny/tiny-robot'
import { IconAi, IconUser } from '@opentiny/tiny-robot-svgs'
import {
  createCompletionTraceCollector,
  toolPlugin,
  type ChatCompletion,
  type MessageRequestBody,
  useMessage,
} from '@opentiny/tiny-robot-kit'
import { createTrace, type TrajectoryInstance, type TrajectoryItem } from '@opentiny/tiny-robot/vanilla'
import { computed, h, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { createStreamingTraceView } from './streaming-trace'
import '@opentiny/tiny-robot/vanilla/style.css'

const exampleQuestion = '订单查询接口的 P95 从 200ms 升到了 1.8s，数据库查询约 1.4s，连接池使用率 95%。应该先查哪里？'
const inputMessage = ref(exampleQuestion)
const container = ref<HTMLElement>()
const items = shallowRef<readonly TrajectoryItem[]>([])
const errorMessage = ref('')
const activePanel = ref<'chat' | 'trace'>('chat')
let trace: TrajectoryInstance | undefined
let requestCount = 0

const roles: Record<string, BubbleRoleConfig> = {
  assistant: { placement: 'start', avatar: h(IconAi, { style: { fontSize: '28px' } }) },
  user: { placement: 'end', avatar: h(IconUser, { style: { fontSize: '28px' } }) },
}

const initialAssistantMessage = {
  role: 'assistant' as const,
  content: '你好，我是性能诊断助手。请提供接口耗时、数据库负载和最近的变更，我会帮你梳理排查顺序。',
}
const initialTraceItem: TrajectoryItem = {
  id: 'initial-assistant-message',
  type: 'analysis',
  label: '助手',
  message: initialAssistantMessage.content,
  startTime: Date.now(),
  endTime: Date.now(),
  details: { source: 'assistant', preview: initialAssistantMessage.content, timing: { totalMs: 0 } },
  meta: { traceKind: 'input', role: 'assistant', source: 'initial-message' },
}
items.value = [initialTraceItem]

const traceCollector = createCompletionTraceCollector()
const streamingTrace = createStreamingTraceView([initialTraceItem.startTime], [initialTraceItem])

async function* mockResponseProvider(
  requestBody: MessageRequestBody,
  abortSignal: AbortSignal,
): AsyncGenerator<ChatCompletion> {
  const lastMessage = requestBody.messages.at(-1)
  const question = String(lastMessage?.content ?? '你的问题')
  const isToolResult = lastMessage?.role === 'tool'
  const id = `trace-demo-${++requestCount}`
  const created = 1_791_590_400
  const isExampleQuestion = question === exampleQuestion
  const reasoning = isToolResult
    ? [
        '监控工具已返回接口、数据库和连接池指标，我会结合三项数据判断主要瓶颈。',
        '数据库耗时占主要比例，同时需要排除连接池等待放大的影响。',
      ]
    : isExampleQuestion
      ? [
          '数据库查询耗时约 1.4s，优先检查数据库侧是否存在慢查询或连接等待。',
          '连接池使用率已达 95%，还需结合连接等待时间和长事务判断瓶颈，不能仅凭使用率确定原因。',
        ]
      : [`已收到问题：${question}。`, '需要先确认影响范围、关键性能指标和最近变更，再确定排查优先级。']
  const reply = isToolResult
    ? [
        '结合刚才的监控结果，建议先排查数据库侧，重点区分 SQL 执行慢和获取连接等待。\n\n',
        '当前接口 P95 为 1.8s，其中数据库查询约 1.4s，连接池使用率达到 95%。建议先查看慢查询和执行计划，再核对连接等待、长事务及最近发布记录。',
      ]
    : isExampleQuestion
      ? [
          '建议先排查数据库侧，重点区分 SQL 执行慢和获取连接等待。\n\n',
          '1. 查看慢查询与执行计划，检查全表扫描和索引命中情况。\n2. 检查连接等待时间、长事务以及连接是否及时释放。\n3. 对照最近发布记录核对 SQL 变更，修复后复测接口 P95。\n\n先定位瓶颈，再评估连接池容量是否需要调整。',
        ]
      : [
          '为了给出更具体的排查建议，请补充以下信息：\n\n',
          '1. 受影响的接口、异常开始时间和影响范围。\n2. 接口 P95、错误率、数据库耗时和连接池使用率。\n3. 最近是否有发布、配置调整或流量变化。\n\n有了这些数据，就可以进一步缩小排查范围。',
        ]
  const deltas = isToolResult
    ? [
        { role: 'assistant', reasoning_content: reasoning[0] },
        { reasoning_content: reasoning[1] },
        { content: reply[0] },
        { content: reply[1] },
      ]
    : [
        { role: 'assistant', reasoning_content: reasoning[0] },
        { reasoning_content: reasoning[1] },
        {
          tool_calls: [
            {
              index: 0,
              id: `metrics-call-${requestCount}`,
              type: 'function',
              function: {
                name: 'query_observability',
                arguments: JSON.stringify({ service: 'order-query', window: 'last_15m' }),
              },
            },
          ],
        },
      ]

  for (const [index, delta] of deltas.entries()) {
    await waitForChunk(abortSignal)
    if (question === '模拟请求失败' && index === 1) throw new Error('模拟服务不可用，请重新发送问题。')
    yield {
      id,
      object: 'chat.completion.chunk',
      created,
      model: 'trace-demo-model',
      system_fingerprint: null,
      choices: [
        {
          index: 0,
          message: undefined,
          delta,
          finish_reason: index === deltas.length - 1 ? (isToolResult ? 'stop' : 'tool_calls') : null,
          logprobs: null,
        },
      ],
      // 模拟服务返回的用量；Kit 会将其归一化为 details.usage。
      ...(index === deltas.length - 1
        ? { usage: { prompt_tokens: 128, completion_tokens: 192, total_tokens: 320 } }
        : {}),
    }
  }
}

// 将 AbortSignal 传给异步任务，取消和卸载时立即清理计时器。
function waitForChunk(signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const abort = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, 450)
    signal.addEventListener('abort', abort, { once: true })
  })
}

const { messages, isProcessing, requestState, sendMessage, abortRequest, dispose } = useMessage({
  autoDispose: false,
  responseProvider: mockResponseProvider,
  trace: {
    record(event) {
      // 先更新阶段，再交给 Kit 采集器，订阅回调即可同时读取最新内容与请求指标。
      streamingTrace.record(event)
      traceCollector.record(event)
    },
  },
  plugins: [
    {
      name: 'trace-demo',
      onBeforeRequest: ({ requestBody }) => {
        requestBody.model = 'trace-demo-model'
      },
    },
    toolPlugin({
      persistPausedTurn: false,
      getTools: () => [
        {
          type: 'function',
          function: {
            name: 'query_observability',
            description: '查询接口、数据库和连接池的近期性能指标',
            parameters: {
              type: 'object',
              properties: {
                service: { type: 'string' },
                window: { type: 'string' },
              },
              required: ['service', 'window'],
            },
          },
        },
      ],
      callTool: async (call, { abortSignal }) => {
        await waitForChunk(abortSignal)
        const input = JSON.parse(call.function.arguments) as { service: string; window: string }
        if (input.service !== 'order-query') throw new Error('暂不支持该服务的监控查询')
        return 'service=order-query; window=last_15m; p95=1.8s; database=1.4s; connection_pool=95%'
      },
      toolCallFailedContent: '监控查询失败',
      toolCallCancelledContent: '监控查询已取消',
    }),
  ],
  initialMessages: [initialAssistantMessage],
})

const statusText = computed(() => {
  const labels: Record<string, string> = {
    idle: '等待发送',
    processing: '生成中',
    completed: '已完成',
    aborted: '已取消',
    error: '请求失败',
  }
  return labels[requestState.value] ?? requestState.value
})

const unsubscribeTrace = traceCollector.subscribe((snapshot) => {
  items.value = toTraceItems(snapshot)
  trace?.setItems(items.value)
})

function isToolResult(item: import('@opentiny/tiny-robot-kit').TraceItem): boolean {
  return item.meta?.traceKind === 'toolResult' && item.details?.source === 'tool_result'
}

function toolExecutionId(item: import('@opentiny/tiny-robot-kit').TraceItem): string {
  return `tool-execution:${JSON.stringify([item.meta?.traceRequestId, item.meta?.toolCallId])}`
}

function toToolItems(snapshot: readonly import('@opentiny/tiny-robot-kit').TraceItem[]): TrajectoryItem[] {
  const completedTools = new Set(snapshot.filter(isToolResult).map(toolExecutionId))
  return snapshot.flatMap((item) => {
    const isCall = item.meta?.traceKind === 'toolCall' && item.details?.source === 'tool'
    const isResult = isToolResult(item)
    if (!isCall && !isResult) return []
    const id = toolExecutionId(item)
    if (isCall && completedTools.has(id)) return []
    const tool = item.details?.tool
    const output = item.details?.output ?? (typeof tool === 'object' && tool ? tool.output : undefined)
    const outputText = typeof output === 'string' ? output : ''
    const metrics = outputText.match(/p95=([^;]+);\s*database=([^;]+);\s*connection_pool=([^;]+)/iu)
    const message = isResult
      ? metrics
        ? `监控结果：P95 ${metrics[1]}，数据库查询 ${metrics[2]}，连接池使用率 ${metrics[3]}`
        : `查询监控指标：${outputText || '已返回接口性能数据'}`
      : '查询 order-query 近 15 分钟性能指标'
    return [{ ...item, id, type: 'tool_execution', label: '工具', message }]
  })
}

function timeValue(value: TrajectoryItem['startTime']): number {
  if (typeof value === 'number') return value
  if (value instanceof Date) return value.getTime()
  return Date.parse(value)
}

function toTraceItems(snapshot: readonly import('@opentiny/tiny-robot-kit').TraceItem[]): TrajectoryItem[] {
  return [...streamingTrace.getItems(snapshot), ...toToolItems(snapshot)].sort(
    (left, right) => timeValue(left.startTime) - timeValue(right.startTime),
  )
}

async function handleSubmit(content: string): Promise<void> {
  const text = content.trim()
  if (!text || isProcessing.value) return
  errorMessage.value = ''
  inputMessage.value = ''
  try {
    streamingTrace.recordUserSubmitted(Date.now())
    await sendMessage(text)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : String(error)
  }
}

function sendExample(): void {
  void handleSubmit(exampleQuestion)
}

function resetConversation(): void {
  if (isProcessing.value) return
  traceCollector.reset()
  streamingTrace.reset()
  messages.value = [{ ...initialAssistantMessage }]
  items.value = [initialTraceItem]
  errorMessage.value = ''
  inputMessage.value = exampleQuestion
  trace?.clearSelection()
  trace?.clearRangeSelection()
  trace?.setItems(items.value)
}

async function selectPanel(panel: 'chat' | 'trace'): Promise<void> {
  activePanel.value = panel
  if (panel === 'trace') {
    await nextTick()
    trace?.setItems(items.value)
  }
}

function handleTabKeydown(event: KeyboardEvent): void {
  const key = event.key
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return
  event.preventDefault()
  const panels = ['chat', 'trace'] as const
  const currentTab = (event.currentTarget as HTMLElement).id.endsWith('-trace-tab') ? 'trace' : 'chat'
  const currentIndex = panels.indexOf(currentTab)
  const nextIndex =
    key === 'Home'
      ? 0
      : key === 'End'
        ? panels.length - 1
        : (currentIndex + (key === 'ArrowRight' ? 1 : -1) + panels.length) % panels.length
  const nextPanel = panels[nextIndex]
  void selectPanel(nextPanel).then(() => {
    document.getElementById(`trace-kit-${nextPanel}-tab`)?.focus()
  })
}

onMounted(() => {
  trace = createTrace({
    container: container.value!,
    items: items.value,
    labels: {
      model: { color: '#bbf7d0', textColor: '#16a34a' },
      tool_execution: { color: '#ffedd5', textColor: '#c2410c' },
    },
    durationFormat: 'compact',
    messages: { empty: '暂无 Kit 运行轨迹' },
  })
})

onBeforeUnmount(() => {
  unsubscribeTrace()
  dispose()
  trace?.destroy()
  traceCollector.reset()
})
</script>

<style scoped>
.trace-kit-demo {
  width: 100%;
}

.trace-kit-demo__controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

.trace-kit-demo__controls button {
  padding: 5px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  cursor: pointer;
}

.trace-kit-demo__controls button:disabled {
  cursor: default;
  opacity: 0.6;
}

.trace-kit-demo__chat {
  display: flex;
  flex-direction: column;
}

.trace-kit-demo__composer {
  margin-bottom: 10px;
}

.trace-kit-demo__tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--vp-c-divider);
}

.trace-kit-demo__tabs button {
  padding: 7px 14px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--vp-c-text-2);
  cursor: pointer;
  font: inherit;
}

.trace-kit-demo__tabs button[aria-selected='true'] {
  border-bottom-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.trace-kit-demo__panel {
  height: 520px;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg);
}

.trace-kit-demo__chat-scroll {
  min-height: 0;
  height: 100%;
  overflow: auto;
  padding: 8px 0;
}

.trace-kit-demo__trace {
  width: 100%;
  height: auto;
  min-height: 0;
  flex: 1 1 auto;
  overflow: hidden;
  background: var(--vp-c-bg);
}

.trace-kit-demo__trace-panel {
  overflow: hidden;
}

.trace-kit-demo__trace-scroll {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* The demo panel owns scrolling so every trajectory row remains reachable. */
.trace-kit-demo__trace-scroll :deep(.tr-trajectory) {
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.trace-kit-demo__trace-scroll :deep(.tr-trajectory__content),
.trace-kit-demo__trace-scroll :deep(.tr-trajectory__main),
.trace-kit-demo__trace-scroll :deep(.tr-trajectory__list) {
  height: auto;
  min-height: 0;
  overflow: hidden;
  overscroll-behavior: auto;
}

.trace-kit-demo__trace-scroll :deep(.tr-trajectory__content) {
  flex: 1 1 auto;
}

.trace-kit-demo__trace-scroll :deep(.tr-trajectory__content:not(.has-details)) {
  display: flex;
  flex-direction: column;
}

.trace-kit-demo__trace-scroll :deep(.tr-trajectory__main) {
  flex: 1 1 auto;
}

.trace-kit-demo__trace-scroll :deep(.tr-trajectory__list) {
  flex: 1 1 auto;
  overflow: auto;
  overscroll-behavior: contain;
}

.trace-kit-demo__trace-scroll :deep(.tr-trajectory__content.has-details) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
  grid-template-rows: auto minmax(0, 1fr);
  height: auto;
}

.trace-kit-demo__trace-scroll :deep(.tr-trajectory__content.has-details > .tr-trajectory__main) {
  display: contents;
}

.trace-kit-demo__trace-scroll :deep(.tr-trajectory__content.has-details > .tr-trajectory__main > .tr-trajectory__axis) {
  grid-column: 1 / -1;
  grid-row: 1;
}

.trace-kit-demo__trace-scroll :deep(.tr-trajectory__content.has-details > .tr-trajectory__main > .tr-trajectory__list) {
  grid-column: 1;
  grid-row: 2;
  overflow: auto;
}

.trace-kit-demo__trace-scroll :deep(.tr-trajectory__details) {
  grid-column: 2;
  grid-row: 2;
  width: auto;
  border-left: 1px solid var(--tr-trajectory-border);
}

@media (max-width: 720px) {
  .trace-kit-demo__trace-scroll :deep(.tr-trajectory__content.has-details) {
    display: flex;
    flex-direction: column;
    overflow: auto;
  }

  .trace-kit-demo__trace-scroll :deep(.tr-trajectory__content.has-details > .tr-trajectory__main) {
    display: flex;
    flex: 0 0 auto;
    flex-direction: column;
  }

  .trace-kit-demo__trace-scroll
    :deep(.tr-trajectory__content.has-details > .tr-trajectory__main > .tr-trajectory__list) {
    flex: 0 0 auto;
    height: auto;
    overflow: visible;
  }

  .trace-kit-demo__trace-scroll :deep(.tr-trajectory__details) {
    flex: 0 0 auto;
    height: auto;
    max-height: 360px;
    border-top: 1px solid var(--tr-trajectory-border);
    border-left: 0;
  }
}

.trace-kit-demo__timeline-note {
  flex: 0 0 auto;
  margin: 0;
  padding: 8px 12px 0;
  color: var(--vp-c-text-2);
  font-size: 12px;
}

.trace-kit-demo__hint {
  display: flex;
  gap: 8px;
  margin: 10px 0 0;
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 13px;
}
</style>
