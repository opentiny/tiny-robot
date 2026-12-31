<template>
  <tiny-button :disabled="!canStartTurn" @click="start">{{ messages.length ? '再次巡检' : '开始巡检' }}</tiny-button>
  <tr-bubble-provider collapse-intermediate-steps>
    <tr-bubble-list :messages="messages" group-strategy="divider" />
  </tr-bubble-provider>
</template>

<script setup lang="ts">
import { TrBubbleList, TrBubbleProvider } from '@opentiny/tiny-robot'
import { toolPlugin, useMessage, type ChatCompletion } from '@opentiny/tiny-robot-kit'
import { TinyButton } from '@opentiny/vue'

const tools = ['list_instances', 'read_metrics', 'check_alerts']
const results = [{ instances: 12 }, { highCpu: 2 }, { openAlerts: 0 }]
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
let round = 0
let turn = 0

// 仅模拟模型响应和本地工具数据，消息的合并与完成状态由 Kit 管理。
async function* responseProvider(): AsyncGenerator<ChatCompletion> {
  const index = round++
  const name = tools[index]
  const id = 'inspection-' + turn + '-' + index
  const chunk = (
    delta: NonNullable<ChatCompletion['choices'][number]['delta']>,
    reason: string | null = null,
  ): ChatCompletion => ({
    id,
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    model: 'mock',
    system_fingerprint: null,
    choices: [{ index: 0, delta, finish_reason: reason, logprobs: null, message: undefined }],
  })
  if (name) {
    yield chunk({ reasoning_content: ['确认巡检范围。', '逐台查询 CPU 使用率。', '核对高负载实例的告警记录。'][index] })
    await delay(550)
    if (index === 2) {
      yield chunk({ content: '发现 2 台高负载实例，正在核对告警记录。' })
      await delay(800)
    }
    yield chunk({ tool_calls: [{ id, index: 0, type: 'function', function: { name, arguments: '{}' } }] }, 'tool_calls')
    return
  }
  for (const text of [
    '已检查 12 台实例。',
    '其中 2 台 CPU 使用率偏高，',
    '目前没有未处理的告警。',
    '建议观察这两台实例的负载趋势。',
  ]) {
    await delay(500)
    yield chunk({ content: text })
  }
  await delay(400)
  yield chunk({}, 'stop')
}

const { messages, sendMessage, canStartTurn } = useMessage({
  responseProvider,
  plugins: [
    toolPlugin({
      getTools: () =>
        tools.map((name) => ({
          type: 'function' as const,
          function: { name, parameters: { type: 'object', properties: {} } },
        })),
      callTool: async (call) => {
        await delay(700)
        return JSON.stringify(results[tools.indexOf(call.function.name)])
      },
    }),
  ],
})
function start() {
  round = 0
  turn++
  void sendMessage('请检查实例负载和告警。')
}
</script>
