import type { BasePluginContext, MessageEnginePlugin } from '../types'

const settleStoppedThinking = ({ currentTurn, mutate }: BasePluginContext) => {
  const thinkingMessages = currentTurn.flatMap(({ role, state, content }) =>
    role === 'assistant' && state?.thinking === true ? [{ state, hasAnswer: Boolean(content?.length) }] : [],
  )
  if (thinkingMessages.length === 0) return

  mutate('messages', () => {
    for (const { state, hasAnswer } of thinkingMessages) {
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
      // Provider 自行抛出 AbortError 时，回合会中止，但不会触发 onTurnAbort。
      if (context.getState().requestState === 'aborted') settleStoppedThinking(context)
      return options.onFinally?.(context)
    },
  }
}
