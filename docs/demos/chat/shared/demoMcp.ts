import { createWebMcpAdapter } from '@opentiny/tiny-robot'
import type { ChatMcpServers, UseChatRuntimeMcpOptions } from '@opentiny/tiny-robot-chat'
import { onScopeDispose } from 'vue'
import { isIsolatedPreview } from './mockConversationStorage'

const localTools = {
  'project-knowledge': { name: 'search_project_knowledge', result: '模拟项目知识库：发布前请完成回归验证。' },
  'release-calendar': { name: 'list_release_windows', result: '模拟发布日历：常规发布窗口为周三下午。' },
}

export type DemoMcpServers = readonly (ChatMcpServers[number] & { id: keyof typeof localTools })[]

export function demoMcpOptions(
  servers: DemoMcpServers,
  adapters: NonNullable<UseChatRuntimeMcpOptions['adapters']> = [],
): UseChatRuntimeMcpOptions {
  if (!isIsolatedPreview) return { servers, adapters }

  const localAdapters = servers.map(({ id, name, description, installed }) => {
    const tool = localTools[id]
    const adapter = createWebMcpAdapter({
      server: { id, name, description, installed },
      source: {
        listTools: async () => [{ name: tool.name, description, inputSchema: { type: 'object', properties: {} } }],
        callTool: async () => ({ content: [{ type: 'text', text: tool.result }] }),
      },
    })
    onScopeDispose(() => void adapter.close?.())
    return adapter
  })
  return { adapters: [...localAdapters, ...adapters] }
}
