<template>
  <div class="trace-event-types-demo">
    <div class="trace-event-types-demo__controls">
      <button type="button" :disabled="visibleRoundCount >= rounds.length" @click="advanceRound">
        {{ visibleRoundCount >= rounds.length ? '会话已完成' : '新增一轮对话' }}
      </button>
      <button type="button" @click="restart">重新开始</button>
      <span>已完成 {{ visibleRoundCount }} / {{ rounds.length }} 轮对话</span>
    </div>

    <div ref="container" class="trace-event-types-demo__trace" />

    <p class="trace-event-types-demo__active" aria-live="polite">
      当前模拟：{{ labels[activeItem.type]?.text ?? activeItem.type }} · {{ activeItem.message }}
    </p>

    <div v-if="selectedItem" class="trace-event-types-demo__detail" aria-live="polite">
      <strong>{{ labels[selectedItem.type]?.text ?? selectedItem.type }}</strong>
      <span>{{ selectedItem.message }}</span>
    </div>
    <p v-else class="trace-event-types-demo__hint">点击记录查看完整的 Agent 事件内容。</p>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createTrace, type TrajectoryInstance, type TrajectoryItem } from '@opentiny/tiny-robot/vanilla'
import '@opentiny/tiny-robot/vanilla/style.css'

const container = ref<HTMLElement>()
const selectedItem = ref<TrajectoryItem>()
const visibleRoundCount = ref(0)
let trace: TrajectoryInstance | undefined

const labels = {
  session_status: {
    text: 'session_status',
    color: '#e0f2fe',
    textColor: '#0369a1',
  },
  message: {
    text: 'message',
    color: '#dcfce7',
    textColor: '#15803d',
  },
  model_request_start: {
    text: 'model_request_start',
    color: 'linear-gradient(90deg, #dbeafe 0%, #e0e7ff 100%)',
    textColor: '#4338ca',
  },
  reasoning: {
    text: 'reasoning',
    color: 'linear-gradient(90deg, #ede9fe 0%, #fce7f3 100%)',
    textColor: 'linear-gradient(90deg, #7c3aed 0%, #db2777 100%)',
  },
  tool_call: {
    text: 'tool_call',
    color: 'linear-gradient(90deg, #ffedd5 0%, #fef3c7 100%)',
    textColor: '#c2410c',
  },
  tool_call_output: {
    text: 'tool_call_output',
    color: 'linear-gradient(90deg, #cffafe 0%, #dbeafe 100%)',
    textColor: '#0369a1',
  },
  Agent: {
    text: 'Agent',
    color: 'linear-gradient(90deg, #dcfce7 0%, #d1fae5 100%)',
    textColor: '#047857',
  },
}

const sessionItem: TrajectoryItem = {
  id: 'session-start',
  type: 'session_status',
  message: 'Session started · timezone=America/Los_Angeles · workspace and tools are ready',
  startTime: 0,
  endTime: 180,
  details: {
    status: 'success',
    model: 'DeepSeek-V3',
    usage: { inputTokens: 48, outputTokens: 12 },
  },
}

const rounds: TrajectoryItem[][] = [
  [
    {
      id: 'round-1-message',
      type: 'message',
      message: '你好',
      startTime: 180,
      endTime: 520,
    },
    {
      id: 'round-1-model-request',
      type: 'model_request_start',
      message: 'model request started · turn=1 · no tool call required',
      startTime: 520,
      endTime: 760,
      details: {
        status: 'success',
        model: 'DeepSeek-V3',
        usage: { inputTokens: 86, outputTokens: 24, reasoningTokens: 8 },
      },
    },
    {
      id: 'round-1-reasoning',
      type: 'reasoning',
      message: 'The user said hello, so I will send a short greeting and wait for the next request.',
      startTime: 760,
      endTime: 1260,
    },
    {
      id: 'round-1-tool-call',
      type: 'tool_call',
      message: 'session_context {}',
      startTime: 1260,
      endTime: 1660,
      details: {
        status: 'success',
        tool: { name: 'session_context', input: {}, output: { tools: 'ready' } },
      },
    },
    {
      id: 'round-1-tool-output',
      type: 'tool_call_output',
      message: 'session_context → timezone=America/Los_Angeles · tools=ready',
      startTime: 1660,
      endTime: 1840,
      details: {
        status: 'success',
        tool: { name: 'session_context', output: { timezone: 'America/Los_Angeles', tools: 'ready' } },
      },
    },
    {
      id: 'round-1-agent',
      type: 'Agent',
      message: '你好！有什么可以帮你？我可以帮你处理代码、文件、文档或数据分析等任务。',
      startTime: 1840,
      endTime: 2140,
      details: {
        source: 'request #1',
        status: 'success',
        preview: 'Hello! How can I help you today?',
        usage: { totalTokens: 28, outputTokens: 28 },
        timing: { totalMs: 1440, ttftMs: 1290, generationMs: 157, throughput: 178.3 },
      },
    },
  ],
  [
    {
      id: 'round-2-message',
      type: 'message',
      message: '今天天气怎么样',
      startTime: 2140,
      endTime: 2440,
    },
    {
      id: 'round-2-model-request',
      type: 'model_request_start',
      message: 'model request started · turn=2 · location is not available',
      startTime: 2440,
      endTime: 2660,
    },
    {
      id: 'round-2-reasoning',
      type: 'reasoning',
      message: 'I do not know the user location yet, so I need to ask for a city before searching the weather.',
      startTime: 2660,
      endTime: 3040,
    },
    {
      id: 'round-2-tool-call',
      type: 'tool_call',
      message:
        'ask_user_question {"questions":[{"id":"location","header":"城市","question":"你想查询哪个城市的天气？"}]}',
      startTime: 3040,
      endTime: 3900,
      details: {
        status: 'success',
        tool: {
          name: 'ask_user_question',
          input: { questions: [{ id: 'location', header: 'location' }] },
          output: { waitingFor: 'location' },
        },
      },
    },
    {
      id: 'round-2-tool-output',
      type: 'tool_call_output',
      message: 'ask_user_question → waiting for the user to provide a city',
      startTime: 3900,
      endTime: 4100,
      details: {
        status: 'success',
        tool: { name: 'ask_user_question', output: { waitingFor: 'location' } },
      },
    },
    {
      id: 'round-2-agent',
      type: 'Agent',
      message: '你想查询哪个城市的天气？',
      startTime: 4100,
      endTime: 4460,
    },
  ],
  [
    {
      id: 'round-3-message',
      type: 'message',
      message: '西安',
      startTime: 4460,
      endTime: 4620,
    },
    {
      id: 'round-3-model-request',
      type: 'model_request_start',
      message: 'model request started · turn=3 · location=西安',
      startTime: 4620,
      endTime: 4840,
    },
    {
      id: 'round-3-reasoning',
      type: 'reasoning',
      message: '用户已提供城市。我会先搜索西安今天的天气，再抓取可靠来源核对温度和降水信息。',
      startTime: 4840,
      endTime: 5200,
    },
    {
      id: 'round-3-agent',
      type: 'Agent',
      message: 'User said 西安 (Xi’an). Let me search the web for Xi’an weather today.',
      startTime: 5200,
      endTime: 5480,
    },
    {
      id: 'round-3-search-call',
      type: 'tool_call',
      message: 'web_search {"queries":["西安 今天 天气 预报","Xi\'an weather today"]}',
      startTime: 5480,
      endTime: 5900,
      details: {
        status: 'success',
        tool: {
          name: 'web_search',
          input: { queries: ['Xi-an weather today'] },
          output: { resultCount: 7 },
        },
      },
    },
    {
      id: 'round-3-search-output',
      type: 'tool_call_output',
      message: 'web_search → found weather.com.cn and local meteorological results',
      startTime: 5900,
      endTime: 6120,
      details: {
        status: 'success',
        tool: { name: 'web_search', output: { resultCount: 7, sources: ['weather.com.cn'] } },
      },
    },
    {
      id: 'round-3-fetch-call',
      type: 'tool_call',
      message: 'web_fetch {"url":"https://www.weather.com.cn/weather1d/101110101.shtml"}',
      startTime: 6120,
      endTime: 6560,
      details: {
        status: 'success',
        tool: {
          name: 'web_fetch',
          input: { url: 'https://www.weather.com.cn/weather1d/101110101.shtml' },
          output: { status: 200, contentType: 'text/html' },
        },
      },
    },
    {
      id: 'round-3-fetch-output',
      type: 'tool_call_output',
      message: 'web_fetch → 西安：晴间多云，3°C–12°C，西北风 3 级；来源时间：今日 08:00',
      startTime: 6560,
      endTime: 6760,
      details: {
        status: 'success',
        tool: { name: 'web_fetch', output: { temperature: '3C-12C', wind: 'NW 3' } },
      },
    },
    {
      id: 'round-3-final-agent',
      type: 'Agent',
      message:
        '西安今天以晴间多云为主，气温约 3°C–12°C，西北风 3 级。早晚温差较大，建议分层穿衣；外出前可再确认实时降水信息。',
      startTime: 6760,
      endTime: 7240,
    },
  ],
]

const conversationStart = Date.parse('2026-11-18T22:00:00.000-08:00')

const visibleItems = (): TrajectoryItem[] =>
  [sessionItem, ...rounds.slice(0, visibleRoundCount.value).flat()].map((item) => ({
    ...item,
    startTime: conversationStart + Number(item.startTime),
    endTime: conversationStart + Number(item.endTime),
  }))

const activeItem = ref<TrajectoryItem>(sessionItem)

function updateVisibleRounds(nextCount: number): void {
  visibleRoundCount.value = nextCount
  const nextItems = visibleItems()
  activeItem.value = nextItems[nextItems.length - 1] ?? sessionItem
  trace?.setItems(nextItems)
}

function advanceRound(): void {
  if (visibleRoundCount.value < rounds.length) updateVisibleRounds(visibleRoundCount.value + 1)
}

function restart(): void {
  selectedItem.value = undefined
  updateVisibleRounds(0)
}

onMounted(() => {
  trace = createTrace({
    container: container.value!,
    durationFormat: 'none',
    labels,
    items: visibleItems(),
    onEvent: (event) => {
      if (event.type === 'select') selectedItem.value = event.item
    },
  })
})

onBeforeUnmount(() => trace?.destroy())
</script>

<style scoped>
.trace-event-types-demo {
  width: 100%;
}

.trace-event-types-demo__trace {
  width: 100%;
  height: 300px;
  overflow: hidden;
  overscroll-behavior: contain;
  background: var(--vp-c-bg);
}

.trace-event-types-demo__controls {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

.trace-event-types-demo__controls button {
  padding: 5px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  cursor: pointer;
}

.trace-event-types-demo__controls button:disabled {
  cursor: default;
  opacity: 0.6;
}

.trace-event-types-demo__active {
  margin: 10px 0 0;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

.trace-event-types-demo__detail,
.trace-event-types-demo__hint {
  display: flex;
  gap: 8px;
  margin: 12px 0 0;
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 13px;
}

.trace-event-types-demo__detail strong {
  color: var(--vp-c-text-1);
  white-space: nowrap;
}
</style>
