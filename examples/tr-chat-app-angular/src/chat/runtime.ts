import { createSessionStorage } from './session-storage'
import { createChatRuntime, type ChatRuntimeHandle } from '@opentiny/tiny-robot-chat'
import { localStorageStrategyFactory } from '@opentiny/tiny-robot-kit'
import type { ChatAppConfig } from './config'
import { createLocalDemoResponseProvider } from './local-demo-provider'

export type RuntimeMode = 'live' | 'demo'

export interface AppRuntimeHandle extends ChatRuntimeHandle {
  readonly mode: RuntimeMode
}

// Live requests may target different providers/accounts between launches. Never
// hydrate unchosen history (including old mixed-mode storage) into a live runtime.
export function createAppRuntime(config: ChatAppConfig): AppRuntimeHandle {
  if (config.modelProviders.length > 0) {
    const owned = createChatRuntime({
      modelProviders: config.modelProviders,
      mcpServers: config.mcpServers,
      conversation: { storage: createSessionStorage() },
    })
    return { ...owned, mode: 'live' }
  }

  const owned = createChatRuntime({
    conversation: {
      storage: localStorageStrategyFactory({ key: 'tiny-robot-ai-demo-conversations-v2' }),
      useMessageOptions: {
        responseProvider: createLocalDemoResponseProvider(),
      },
    },
  })
  return { ...owned, mode: 'demo' }
}
