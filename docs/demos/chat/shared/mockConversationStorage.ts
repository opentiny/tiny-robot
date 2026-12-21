import {
  localStorageStrategyFactory,
  type ChatMessage,
  type ConversationInfo,
  type ConversationStorageStrategy,
} from '@opentiny/tiny-robot-kit'

export const isIsolatedPreview = typeof window !== 'undefined' && window.origin === 'null'

export function createDemoConversationStorage(key?: string): ConversationStorageStrategy {
  if (!isIsolatedPreview) return localStorageStrategyFactory({ key })

  const conversations = new Map<string, ConversationInfo>()
  const messages = new Map<string, ChatMessage[]>()
  return {
    loadConversations: () => [...conversations.values()],
    loadMessages: (id) => messages.get(id) ?? [],
    saveConversation: (conversation) => {
      conversations.set(conversation.id, { ...conversation })
    },
    saveMessages: (id, items) => {
      messages.set(id, [...items])
    },
    deleteConversation: (id) => {
      conversations.delete(id)
      messages.delete(id)
    },
  }
}

export interface MockConversationSeed {
  title: string
  metadata?: Record<string, unknown>
  messages: readonly ChatMessage[]
}

export function createMockConversationStorage(
  storageKey: string,
  seeds: readonly MockConversationSeed[],
): ConversationStorageStrategy {
  const storage = createDemoConversationStorage(storageKey)
  const initializedKey = `${storageKey}:initialized`
  let initializedInMemory = false

  return {
    async loadConversations() {
      const conversations = await storage.loadConversations()
      let initialized = initializedInMemory

      try {
        if (!isIsolatedPreview) initialized = localStorage.getItem(initializedKey) === 'true'
      } catch {
        return conversations
      }

      const markInitialized = () => {
        if (isIsolatedPreview) {
          initializedInMemory = true
          return
        }
        try {
          localStorage.setItem(initializedKey, 'true')
        } catch {
          // The marker is best effort.
        }
      }

      if (conversations.length && !initialized) {
        markInitialized()
      }

      if (initialized || conversations.length || !seeds.length) {
        return conversations
      }

      const now = Date.now()
      const seededConversations: ConversationInfo[] = seeds.map((seed, index) => ({
        id: `tiny-robot-mock-conversation-${index + 1}`,
        title: seed.title,
        createdAt: now - (seeds.length - index) * 1000,
        updatedAt: now - (seeds.length - index) * 1000,
        metadata: seed.metadata,
      }))

      for (const [index, conversation] of seededConversations.entries()) {
        await storage.saveConversation(conversation)
        await storage.saveMessages(conversation.id, [...seeds[index].messages])
      }

      markInitialized()

      return seededConversations
    },
    loadMessages: (conversationId) => storage.loadMessages(conversationId),
    saveConversation: (conversation) => storage.saveConversation(conversation),
    saveMessages: (conversationId, messages) => storage.saveMessages(conversationId, messages),
    deleteConversation: (conversationId) => storage.deleteConversation?.(conversationId),
  }
}
