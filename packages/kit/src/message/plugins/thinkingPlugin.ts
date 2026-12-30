import type { BasePluginContext, MessageEnginePlugin } from '../types'

const settleStoppedThinking = ({ currentTurn, mutate }: BasePluginContext) => {
  const thinkingMessages = currentTurn.flatMap((message) => {
    const { role, state, content, reasoning_content } = message
    if (role !== 'assistant') return []

    const hasAnswer = Boolean(content?.length)
    const uninitializedThinking =
      state?.thinking === undefined && typeof reasoning_content === 'string' && reasoning_content.trim().length > 0
    const stoppedThinkingWithAnswer = state?.thinkingAborted === true && hasAnswer
    return state?.thinking === true || uninitializedThinking || stoppedThinkingWithAnswer
      ? [{ message, hasAnswer }]
      : []
  })
  if (thinkingMessages.length === 0) return

  mutate('messages', () => {
    for (const { message, hasAnswer } of thinkingMessages) {
      const state = (message.state ??= {})
      state.thinking = false
      if (hasAnswer) {
        state.open = false
        delete state.thinkingAborted
      } else {
        state.thinkingAborted = true
      }
    }
  })
}

export const thinkingPlugin = (options: MessageEnginePlugin = {}): MessageEnginePlugin => {
  const stateShouldUpdate = (state: Record<string, unknown>, thinking: boolean) => {
    return Boolean(state.thinking) !== thinking || Boolean(state.open) !== thinking
  }

  return {
    name: 'thinking',
    ...options,
    onCompletionChunk(context) {
      if (context.abortSignal.aborted) return options.onCompletionChunk?.(context)

      const { choice, currentMessage, updateCurrentMessage } = context
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const c = choice as any
      const reasoning_content = c?.message?.reasoning_content || c?.delta?.reasoning_content
      const thinking = typeof reasoning_content === 'string' && reasoning_content.length > 0

      if (thinking) {
        if (currentMessage.state && typeof currentMessage.state === 'object') {
          if (stateShouldUpdate(currentMessage.state, thinking)) {
            updateCurrentMessage((message) => {
              message.state!.thinking = true
              message.state!.open = true
            })
          }
        } else {
          updateCurrentMessage((message) => {
            message.state = { thinking, open: thinking }
          })
        }
      } else if (
        currentMessage.state &&
        typeof currentMessage.state === 'object' &&
        'thinking' in currentMessage.state &&
        stateShouldUpdate(currentMessage.state, thinking)
      ) {
        updateCurrentMessage((message) => {
          message.state!.thinking = false
          message.state!.open = false
        })
      }

      return options.onCompletionChunk?.(context)
    },
    onTurnAbort(context) {
      settleStoppedThinking(context)
      return options.onTurnAbort?.(context)
    },
    onTurnEnd(context) {
      const { currentTurn, mutate } = context

      // 回合可能以推理片段结束，需在正常完成时收起推理。
      const lastMessage = currentTurn.at(-1)

      if (
        lastMessage?.state &&
        typeof lastMessage.state === 'object' &&
        'thinking' in lastMessage.state &&
        stateShouldUpdate(lastMessage.state, false)
      ) {
        mutate('messages', () => {
          lastMessage.state!.thinking = false
          lastMessage.state!.open = false
        })
      }

      return options.onTurnEnd?.(context)
    },
    onFinally(context) {
      // Provider 可能自行中止，取消后也可能保留已缓冲的正文片段。
      if (context.getState().requestState === 'aborted') settleStoppedThinking(context)
      return options.onFinally?.(context)
    },
  }
}
