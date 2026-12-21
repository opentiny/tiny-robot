import { useMessage } from '@opentiny/tiny-robot-kit'
import { demoStreamingResponse } from './demoResponseProvider'

/**
 * useMessage 基础用法：responseProvider 发起流式请求，initialMessages 展示欢迎语
 */
export function useMessageBasic() {
  return useMessage({
    responseProvider: demoStreamingResponse,
    initialMessages: [
      {
        content: '你好！我是AI助手，有什么可以帮助你的吗？',
        role: 'assistant',
      },
    ],
  })
}
