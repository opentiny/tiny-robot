import { useChatRuntime } from '@opentiny/tiny-robot-chat'
import { demoChatReply } from './demoChatReply'
import { createDemoConversationStorage, isIsolatedPreview } from './mockConversationStorage'

export function useDemoChatRuntime(options: Parameters<typeof useChatRuntime>[0]) {
  if (!isIsolatedPreview) return useChatRuntime(options)

  const conversation = options.conversation
  return useChatRuntime({
    ...options,
    modelProviders: undefined,
    conversation: {
      ...conversation,
      storage: conversation?.storage ?? createDemoConversationStorage(),
      useMessageOptions: { ...conversation?.useMessageOptions, responseProvider: demoChatReply },
    },
  })
}
