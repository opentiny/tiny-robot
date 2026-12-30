import type { ConversationStorageStrategy, ConversationInfo, ChatMessage } from '@opentiny/tiny-robot-kit'

export function createSessionStorage(): ConversationStorageStrategy {
  const conversations = new Map<string, ConversationInfo>()
  const messages = new Map<string, ChatMessage[]>()
  return {
    loadConversations: () => [...conversations.values()],
    loadMessages: (id) => messages.get(id) ?? [],
    saveConversation: (conversation) => {
      conversations.set(conversation.id, conversation)
    },
    saveMessages: (id, items) => {
      messages.set(id, items)
    },
    deleteConversation: (id) => {
      conversations.delete(id)
      messages.delete(id)
    },
  }
}
