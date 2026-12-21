import { ref } from 'vue'
import { useMessage } from '@opentiny/tiny-robot-kit'
import { demoStreamingResponse } from './demoResponseProvider'

/**
 * useMessage 自定义 Chunk 处理：顶层 onCompletionChunk 统计已处理的选定 choice 分片数，调用 runDefault() 执行默认合并
 */
export function useMessageCustomChunk() {
  const chunkCount = ref(0)

  const result = useMessage({
    responseProvider: demoStreamingResponse,
    onCompletionChunk(_context, runDefault) {
      chunkCount.value += 1
      runDefault()
    },
    initialMessages: [
      {
        content: '上方会统计本回合已处理的选定 choice 分片数，可用顶层 onCompletionChunk 做日志或自定义合并。',
        role: 'assistant',
      },
    ],
  })

  return { ...result, chunkCount }
}
