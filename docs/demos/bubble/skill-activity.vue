<script setup lang="ts">
import { TrBubbleList, TrBubbleProvider } from '@opentiny/tiny-robot'
import {
  sseStreamToGenerator,
  toolPlugin,
  useMessage,
  type ChatCompletion,
  type ToolCall,
} from '@opentiny/tiny-robot-kit'
import { TinyButton } from '@opentiny/vue'
import { onBeforeUnmount, ref } from 'vue'

const prompt = '查一下杭州周末的天气。'
const previewMessages = [{ role: 'user', content: prompt }]
const skillName = 'weather'

const call = (id: string, name: string, args: Record<string, unknown>): Omit<ToolCall, 'index'> => ({
  id,
  type: 'function',
  function: { name, arguments: JSON.stringify(args) },
})

const load = call('load', 'load_skills', { skillNames: [skillName, 'local-time'] })
const list = call('list', 'list_skill_files', { skillName })
const readGuide = call('guide', 'read_skill_file', { skillName, path: 'references/guide.md' })
const readSources = call('sources', 'read_skill_file', { skillName, path: 'references/sources.md' })
const search = call('search', 'get_weather', { city: '杭州' })

const toolResults: Record<string, object> = {
  load: { skills: [skillName, 'local-time'].map((name) => ({ name, status: 'loaded' })) },
  list: { files: ['references/guide.md', 'references/sources.md'].map((path) => ({ skillName, path })) },
  guide: { file: { skillName, path: 'references/guide.md' }, content: '使用城市名称与日期范围查询预报。' },
  sources: { file: { skillName, path: 'references/sources.md' }, content: '预报结果会注明来源和发布时间。' },
  search: { city: '杭州', forecast: '周六多云，周日小雨' },
}

type Round = { reasoning?: string[]; text?: string[]; calls?: Omit<ToolCall, 'index'>[] }
const scenarios: Record<'flow' | 'mixed' | 'failure', Round[]> = {
  flow: [
    { calls: [load] },
    {
      reasoning: [
        '先查看天气 Skill 的参考文件，找出查询预报时需要的参数。',
        '还要确认“周末”按杭州当地时间计算，避免跨时区查询时把周六或周日算错。',
        '找到使用指南后，再核对日期范围的格式和预报数据的更新时间。',
      ],
      calls: [list],
    },
    { reasoning: ['读取指南，', '确认日期范围的格式。'], calls: [readGuide] },
    { text: ['已确认可以用城市和日期范围', '查询预报。'] },
  ],
  mixed: [
    {
      reasoning: ['先确认查询参数，', '再查询预报并核对来源。'],
      text: ['我会查杭州周末两天的天气，', '也会核对预报来源。'],
      calls: [readGuide, search, readSources],
    },
    { text: ['周六多云，', '周日小雨。'] },
  ],
  failure: [{ calls: [readGuide] }, { text: ['未找到天气 Skill 的使用指南。'] }],
}

function* responseDeltas(round: Round) {
  yield { role: 'assistant' }
  for (const reasoning_content of round.reasoning ?? []) yield { reasoning_content }
  for (const content of round.text ?? []) yield { content }
  if (round.calls) {
    // Keep the index across chunks so Kit assembles the original JSON arguments.
    yield {
      tool_calls: round.calls.map((toolCall, index) => ({
        ...toolCall,
        index,
        function: { ...toolCall.function, arguments: toolCall.function.arguments.slice(0, -1) },
      })),
    }
    yield {
      tool_calls: round.calls.map((toolCall, index) => ({
        index,
        function: { arguments: toolCall.function.arguments.slice(-1) },
      })),
    }
  }
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function mockResponse(round: Round, index: number, signal: AbortSignal) {
  const frames = [...responseDeltas(round), {}].map((delta, i, deltas) =>
    JSON.stringify({
      id: `skill-demo-${index}`,
      object: 'chat.completion.chunk',
      created: Math.floor(Date.now() / 1000),
      model: 'mock',
      choices: [
        {
          index: 0,
          delta,
          finish_reason: i === deltas.length - 1 ? (round.calls ? 'tool_calls' : 'stop') : null,
          logprobs: null,
        },
      ],
    }),
  )
  frames.push('[DONE]')
  const encoder = new TextEncoder()
  let offset = 0
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      await wait(180)
      if (signal.aborted) return
      controller.enqueue(encoder.encode(`data: ${frames[offset++]}\n\n`))
      if (offset === frames.length) controller.close()
    },
  })
  const response = new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } })
  return sseStreamToGenerator<ChatCompletion>(response, { signal })
}

const scenario = ref<keyof typeof scenarios>('flow')
const playback = ref(0)
const { messages, sendMessage, isProcessing, canStartTurn, requestState, abortRequest } = useMessage({
  responseProvider: (request, signal) => {
    const rounds = scenarios[scenario.value]
    const index = request.messages.filter(
      (message) => message.role === 'assistant' && message.tool_calls?.length,
    ).length
    return mockResponse(rounds[index] ?? rounds[rounds.length - 1], index, signal)
  },
  plugins: [
    toolPlugin({
      getTools: () =>
        ['load_skills', 'list_skill_files', 'read_skill_file', 'get_weather'].map((name) => ({
          type: 'function' as const,
          function: { name },
        })),
      callTool: async (toolCall) => {
        await wait(800)
        if (scenario.value === 'failure' && toolCall.id === readGuide.id) {
          return JSON.stringify({ error: 'file_not_found' })
        }
        return JSON.stringify(toolResults[toolCall.id])
      },
    }),
  ],
})

async function play() {
  if (!canStartTurn.value) return
  messages.value = []
  playback.value++
  await sendMessage(prompt)
}

onBeforeUnmount(() => void abortRequest())
</script>

<template>
  <div class="skill-demo">
    <div class="controls">
      <label for="skill-demo-scenario">场景</label>
      <select id="skill-demo-scenario" v-model="scenario" :disabled="!canStartTurn" @change="messages = []">
        <option value="flow">连续调用</option>
        <option value="mixed">混合工具</option>
        <option value="failure">读取失败</option>
      </select>
      <TinyButton type="primary" size="small" :disabled="!canStartTurn" @click="play">
        {{ isProcessing ? '播放中…' : messages.length ? '重新播放' : '播放' }}
      </TinyButton>
    </div>
    <p v-if="requestState === 'error'" role="alert">回放失败，请重试。</p>
    <TrBubbleProvider :key="playback" skill-card>
      <TrBubbleList
        :messages="messages.length ? messages : previewMessages"
        :role-configs="{ user: { placement: 'end' } }"
      />
    </TrBubbleProvider>
  </div>
</template>

<style scoped>
:deep(.tr-bubble__box[data-role='assistant']) {
  box-sizing: border-box;
  width: 500px;
  max-width: 100%;
}

.controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 14px;
}

.controls select {
  appearance: auto;
  min-width: 8rem;
  padding: 4px 8px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 4px;
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-1);
}
</style>
