import { useMessage } from '@opentiny/tiny-robot-kit'
import { demoStreamingResponse } from './demoResponseProvider'

/**
 * useMessage 请求状态：responseProvider 加延迟，便于观察 processingState 从 requesting 变为 completing
 */
export function useMessageRequestState() {
  return useMessage({
    responseProvider: async (requestBody, abortSignal) => {
      // 延迟 1.5s 再发起请求，便于观察 processingState 从 requesting 变为 completing
      await new Promise((resolve) => setTimeout(resolve, 1500))
      return demoStreamingResponse(requestBody, abortSignal)
    },
    initialMessages: [
      {
        content: '发送消息后观察状态条：先为 requesting，收到首包后变为 completing，结束后为 completed。',
        role: 'assistant',
      },
    ],
  })
}
