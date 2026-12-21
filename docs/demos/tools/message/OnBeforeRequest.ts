import type { UseMessagePlugin } from '@opentiny/tiny-robot-kit'
import { useMessage } from '@opentiny/tiny-robot-kit'
import { ref } from 'vue'
import { demoStreamingResponse } from './demoResponseProvider'

const lastRequestSummary = ref('尚未发送请求')

// 插件：在 onBeforeRequest 中修改 requestBody，注入 system 消息和 temperature
const modifyRequestPlugin: UseMessagePlugin = {
  name: 'modifyRequest',
  onBeforeRequest({ requestBody }) {
    requestBody.messages = [
      { role: 'system', content: '你是一个简洁的助手，请用简短的话回复。' },
      ...requestBody.messages,
    ]
    ;(requestBody as Record<string, unknown>).temperature = 0.7
    lastRequestSummary.value = `已注入 system 消息；temperature = 0.7；消息数 = ${requestBody.messages.length}`
  },
}

/**
 * useMessage onBeforeRequest：插件在请求前修改 requestBody（注入 system、追加参数等）
 */
export function useMessageOnBeforeRequest() {
  const message = useMessage({
    responseProvider: demoStreamingResponse,
    plugins: [modifyRequestPlugin],
    initialMessages: [
      {
        content: '本示例通过 onBeforeRequest 插件在请求前注入 system 消息和 temperature 参数。',
        role: 'assistant',
      },
    ],
  })

  return { ...message, lastRequestSummary }
}
