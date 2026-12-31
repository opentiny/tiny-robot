import type { BubbleMessage } from '../index.type'
import type { BubblePartContext } from './types'

function finishReason(message: BubbleMessage) {
  const choices = message.metadata?.choices
  if (!Array.isArray(choices)) return
  return (choices.find((choice) => choice?.index === 0) ?? choices[0])?.finish_reason
}

/** Kit 只在整轮正常结束后写入 completedAt。stop 本身不能排除后续插件请求。 */
export function finalAnswerStart({ messages, parts }: BubblePartContext): number | undefined {
  let index = messages.length - 1
  const last = messages[index]
  if (
    !last ||
    (last.role && last.role !== 'assistant') ||
    last.loading ||
    last.tool_calls?.length ||
    last.state?.error != null ||
    !Number.isFinite(last.metadata?.completedAt) ||
    finishReason(last) !== 'stop'
  )
    return
  if (!parts.some((part) => part.messageIndex === index && part.type === 'content' && part.content.type === 'text'))
    return

  // 同一气泡可能包含多次 length 续写。保留整个连续答案，不跨越普通用户消息或工具调用。
  while (index > 0) {
    let previous = index - 1
    if (messages[previous].role === 'user' && messages[previous].metadata?.autoContinuation === true) previous--
    const message = messages[previous]
    if (
      !message ||
      (message.role && message.role !== 'assistant') ||
      message.tool_calls?.length ||
      finishReason(message) !== 'length'
    )
      break
    index = previous
  }
  return index
}
