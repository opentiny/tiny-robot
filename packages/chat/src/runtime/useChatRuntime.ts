import { useConversation, type UseConversationOptions, type UseMessagePlugin } from '@opentiny/tiny-robot-kit'
import { toRaw } from 'vue'
import type { ChatBeforeSend, ChatComposerRuntime } from '../types'
import { useChatRuntimeFromConversation } from './useChatRuntimeFromConversation'
import {
  createProviderModelRuntime,
  createProviderRequestPlugin,
  createProviderResponseProvider,
  resolveProviderModels,
  type ChatProviderConfig,
} from './provider'
import { createRunConfigContextPlugin } from './plugins/runConfigContextPlugin'
import { errorStatePlugin } from './plugins/errorStatePlugin'
import { createMcpToolPlugin } from './plugins/mcpToolPlugin'
import { resolveMcpRunConfig } from './runConfig'
import { createDefaultMcpAdapter } from './mcp/createDefaultMcpAdapter'
import { createCompositeMcpAdapter, type ChatMcpAdapter } from './mcp/compositeMcpAdapter'
import type { ChatMcpServers } from './mcp/types'
import { createDefaultChatTitle } from './defaults'
import { getCurrentScope, onScopeDispose } from 'vue'
import { createChatActionStatePlugin } from './plugins/chatActionStatePlugin'

export type UseChatRuntimeMcpAdapter = ChatMcpAdapter

export interface UseChatRuntimeMcpOptions {
  servers?: ChatMcpServers
  adapters?: readonly UseChatRuntimeMcpAdapter[]
}

export type UseChatRuntimeMcp = UseChatRuntimeMcpAdapter | UseChatRuntimeMcpOptions

export interface UseChatRuntimeOptions {
  conversation?: Omit<UseConversationOptions, 'useMessageOptions'> & {
    useMessageOptions?: Partial<UseConversationOptions['useMessageOptions']>
  }
  titleGenerator?: (text: string) => string
  beforeSend?: ChatBeforeSend
  composer?: Pick<ChatComposerRuntime, 'disabled' | 'submitDisabled'>
  modelProviders?: readonly ChatProviderConfig[]
  /**
   * Unified MCP configuration.
   *
   * Passing a single adapter directly is retained for compatibility but is deprecated;
   * use `{ adapters: [adapter] }` instead.
   */
  mcp?: UseChatRuntimeMcp
  /**
   * @deprecated Use `mcp.servers` instead. This option remains for backward compatibility.
   */
  mcpServers?: ChatMcpServers
}

function isChatMcpAdapter(value: UseChatRuntimeMcp): value is UseChatRuntimeMcpAdapter {
  return 'runtime' in value && 'listTools' in value && 'callTool' in value
}

function hasMcpRegistration(adapter: ChatMcpAdapter) {
  return Boolean(adapter.runtime.registerMcpServer ?? adapter.registerMcpServer)
}

async function refreshMcpServers(adapters: readonly ChatMcpAdapter[], serverIds: readonly string[]) {
  async function refresh(adapter: ChatMcpAdapter, ids: readonly string[], task: () => Promise<void> | void) {
    try {
      await task()
    } catch (error) {
      // Only suppress the error reported by a disabled server. A bulk refresh may leave other servers healthy.
      const reported = ids.some((id) => {
        const server = adapter.runtime.servers.value.find((item) => item.id === id)
        return server && !server.enabled && server.error !== undefined && Object.is(toRaw(server.error), toRaw(error))
      })
      if (!reported) throw error
    }
  }

  await Promise.all(
    adapters.flatMap((adapter) => {
      const ids = serverIds.filter((id) => adapter.runtime.servers.value.some((server) => server.id === id))
      if (!ids.length) return []
      if (adapter.refreshServer) {
        return ids.map((id) => refresh(adapter, [id], () => adapter.refreshServer!(id)))
      }
      return [refresh(adapter, ids, () => adapter.refresh?.())]
    }),
  )
}

export function useChatRuntime(options: UseChatRuntimeOptions) {
  const owned = createChatRuntimeResources(options)
  if (getCurrentScope())
    onScopeDispose(() => {
      void owned.dispose().catch((error) => console.error('Runtime disposal failed:', error))
    })
  return owned.runtime
}

/** Internal resource owner used by both Vue and framework-independent entry points. */
export function createChatRuntimeResources(options: UseChatRuntimeOptions) {
  const lifetime = new AbortController()
  const conversationOptions: NonNullable<UseChatRuntimeOptions['conversation']> = options.conversation ?? {}
  const resolveTitle = options.titleGenerator ?? createDefaultChatTitle
  const userUseMessageOptions = conversationOptions.useMessageOptions
  const userResponseProvider = userUseMessageOptions?.responseProvider

  if (options.modelProviders?.length && userResponseProvider) {
    throw new Error('useChatRuntime: modelProviders and responseProvider cannot be configured at the same time.')
  }

  const providerModels = options.modelProviders ? resolveProviderModels(options.modelProviders) : []
  const providerRuntime = providerModels.length > 0 ? createProviderModelRuntime(providerModels) : null
  if (!providerRuntime && !userResponseProvider) {
    throw new Error('useChatRuntime requires conversation.useMessageOptions.responseProvider or modelProviders.')
  }
  const mcpOptions = options.mcp
    ? isChatMcpAdapter(options.mcp)
      ? { adapters: [options.mcp] }
      : options.mcp
    : undefined

  if (options.mcpServers !== undefined && mcpOptions?.servers !== undefined) {
    throw new Error('useChatRuntime: mcp.servers and mcpServers cannot be configured at the same time.')
  }

  const configuredServers = mcpOptions?.servers ?? options.mcpServers
  const customMcpAdapters = mcpOptions?.adapters ?? []
  const hasMcp = options.mcp !== undefined || options.mcpServers !== undefined
  const registryAdapter = hasMcp ? createDefaultMcpAdapter(configuredServers ?? []) : undefined
  const mcpAdapters = [registryAdapter, ...customMcpAdapters].filter(
    (adapter): adapter is ChatMcpAdapter => adapter !== undefined,
  )
  const registrationAdapter = customMcpAdapters.find(hasMcpRegistration) ?? registryAdapter
  const resolvedMcp =
    mcpAdapters.length > 1 ? createCompositeMcpAdapter({ adapters: mcpAdapters, registrationAdapter }) : mcpAdapters[0]
  const composerOptions = options.composer ?? {}
  const builtInPlugins: UseMessagePlugin[] = [
    errorStatePlugin(),
    createChatActionStatePlugin(),
    createRunConfigContextPlugin(providerRuntime?.resolveModel),
  ]

  if (providerRuntime) {
    builtInPlugins.push(createProviderRequestPlugin(providerRuntime.resolveModel))
  }

  if (resolvedMcp) {
    builtInPlugins.push(
      createMcpToolPlugin(resolvedMcp.listTools, resolvedMcp.callTool, {
        refresh: (serverIds) => refreshMcpServers(mcpAdapters, serverIds),
        resolveRunConfig: (runConfig) => {
          if (!runConfig?.mcp) return runConfig
          const mcp = resolveMcpRunConfig(resolvedMcp.runtime)
          return { ...runConfig, mcp }
        },
      }),
    )
  }

  const useMessageOptions = {
    ...userUseMessageOptions,
    plugins: [...builtInPlugins, ...(userUseMessageOptions?.plugins ?? [])],
    responseProvider: providerRuntime
      ? createProviderResponseProvider(providerRuntime.resolveModel)
      : userResponseProvider,
  }

  if (!useMessageOptions.responseProvider) {
    throw new Error('useChatRuntime requires conversation.useMessageOptions.responseProvider or modelProviders.')
  }

  let conversation: ReturnType<typeof useConversation>
  try {
    conversation = useConversation({
      autoSaveMessages: true,
      ...conversationOptions,
      useMessageOptions: useMessageOptions as UseConversationOptions['useMessageOptions'],
    })
  } catch (error) {
    void registryAdapter?.dispose().catch((disposeError) => console.error('MCP disposal failed:', disposeError))
    throw error
  }

  const runtime = useChatRuntimeFromConversation({
    signal: lifetime.signal,
    conversation,
    titleGenerator: resolveTitle,
    beforeSend: options.beforeSend,
    composer: {
      ...composerOptions,
      model: providerRuntime?.model,
      mcp: resolvedMcp?.runtime,
    },
  })
  let closing: Promise<void> | undefined
  return {
    runtime,
    dispose() {
      if (closing) return closing
      lifetime.abort()
      closing = Promise.allSettled([conversation.dispose(), registryAdapter?.dispose()]).then((results) => {
        const failures = results.flatMap((result) => (result.status === 'rejected' ? [result.reason] : []))
        if (failures.length) throw Object.assign(new Error('Runtime disposal failed.'), { errors: failures })
      })
      return closing
    },
  }
}
