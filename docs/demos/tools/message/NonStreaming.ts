import { useMessage } from '@opentiny/tiny-robot-kit'
import { demoNonStreamingResponse } from './demoResponseProvider'

/**
 * useMessage 非流式：responseProvider 返回 Promise<ChatCompletion>，一次性得到完整结果
 */
export function useMessageNonStreaming() {
  return useMessage({
    responseProvider: demoNonStreamingResponse,
    initialMessages: [
      {
        content: '本示例使用非流式接口（stream: false），一次性返回完整结果。',
        role: 'assistant',
      },
    ],
  })
}
