import { beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  ChatCompletion,
  ChatMessage,
  ConversationInfo,
  ConversationStorageStrategy,
  MessageRequestBody,
} from '@opentiny/tiny-robot-kit'
import { createWebMcpAdapter } from './mcp/createWebMcpAdapter'
import { useChatRuntime } from './useChatRuntime'

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  listTools: vi.fn(),
}))

vi.mock('@modelcontextprotocol/sdk/client', () => ({
  Client: class {
    serverId: string

    constructor(info: { name: string }) {
      this.serverId = info.name.replace('tiny-robot-chat-', '')
    }

    connect = () => mocks.connect(this.serverId)
    listTools = () => mocks.listTools(this.serverId)
    close = async () => undefined
  },
}))

vi.mock('@modelcontextprotocol/sdk/client/sse.js', () => ({ SSEClientTransport: class {} }))
vi.mock('@modelcontextprotocol/sdk/client/streamableHttp.js', () => ({ StreamableHTTPClientTransport: class {} }))

function createMemoryStorage(): ConversationStorageStrategy {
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

function completion(content: string): ChatCompletion {
  return {
    id: 'response',
    object: 'chat.completion',
    created: 0,
    model: 'test',
    choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
  } as ChatCompletion
}

describe('useChatRuntime MCP discovery recovery', () => {
  beforeEach(() => {
    mocks.connect.mockReset().mockResolvedValue(undefined)
    mocks.listTools.mockReset().mockResolvedValue({ tools: [{ name: 'search' }] })
  })

  it.each([
    { errorKind: 'Error', offlineError: new Error('Streamable HTTP error: Error POSTing to endpoint:') },
    { errorKind: 'plain object', offlineError: { message: 'offline' } },
  ])(
    'calls page tools on the first turn after a remote discovery $errorKind and waits for healthy discovery',
    async ({ offlineError }) => {
      let waitForPage = Promise.resolve()
      const callPageTool = vi.fn().mockResolvedValue('M07-REGION-01')
      const webmcp = createWebMcpAdapter({
        source: {
          listTools: async () => {
            await waitForPage
            return [{ name: 'get-page-info' }]
          },
          callTool: callPageTool,
        },
        server: { id: 'page-webmcp' },
      })
      await vi.waitFor(() => expect(webmcp.runtime.tools.value['page-webmcp']).toHaveLength(1))

      const responseProvider = vi.fn(async (_requestBody: MessageRequestBody) => {
        if (responseProvider.mock.calls.length > 1) return completion('M07-REGION-01')
        const response = completion('')
        response.choices[0].message!.tool_calls = [
          {
            index: 0,
            id: 'read-page',
            type: 'function',
            function: { name: 'page-webmcp__get-page-info', arguments: '{}' },
          },
        ]
        response.choices[0].finish_reason = 'tool_calls'
        return response
      })
      const runtime = useChatRuntime({
        mcp: {
          servers: ['offline', 'healthy'].map((id) => ({
            id,
            name: id,
            baseUrl: `https://${id}.example.com/mcp`,
          })),
          adapters: [webmcp],
        },
        conversation: { storage: createMemoryStorage(), useMessageOptions: { responseProvider } },
      })
      await runtime.composer.mcp?.addServer('offline')
      await runtime.composer.mcp?.addServer('healthy')
      mocks.connect.mockImplementation(async (serverId: string) => {
        if (serverId === 'offline') throw offlineError
      })

      let releasePage!: () => void
      waitForPage = new Promise<void>((resolve) => {
        releasePage = resolve
      })
      const sent = runtime.actions.send({ text: '读取当前区域' })
      // Observe rejection immediately so a regression cannot cause an unhandled rejection.
      const outcome = sent.then(
        (value) => value,
        (error: unknown) => error,
      )
      await vi.waitFor(() => expect(runtime.composer.mcp?.servers.value[0].error).toEqual(offlineError))
      expect(responseProvider).not.toHaveBeenCalled()
      releasePage()

      await expect(outcome).resolves.toBe(true)
      expect(responseProvider).toHaveBeenCalledTimes(2)
      const request = responseProvider.mock.calls[0][0]
      expect(
        request.tools?.map((tool: { type: string; function?: { name: string } }) =>
          tool.type === 'function' ? tool.function?.name : '',
        ),
      ).toEqual(['healthy__search', 'page-webmcp__get-page-info'])
      expect(callPageTool).toHaveBeenCalledWith('get-page-info', {})
      expect(runtime.composer.mcp?.servers.value[0]).toMatchObject({
        installed: true,
        enabled: false,
        error: offlineError,
      })
      expect(runtime.composer.mcp?.tools.value.offline).toBeUndefined()
      expect(runtime.activeConversation.value?.messages.at(-1)?.state?.error).toBeUndefined()

      mocks.connect.mockResolvedValue(undefined)
      await runtime.composer.mcp?.setServerEnabled('offline', true)
      expect(runtime.composer.mcp?.servers.value[0]).toMatchObject({ enabled: true, error: undefined })
      expect(runtime.composer.mcp?.tools.value.offline).toEqual([expect.objectContaining({ enabled: true })])
      await webmcp.close?.()
    },
  )

  it.each(['streamableHttp', 'sse'] as const)(
    'continues ordinary chat when the only %s server disconnects',
    async (type) => {
      const responseProvider = vi.fn(async () => completion('ok'))
      const runtime = useChatRuntime({
        mcp: { servers: [{ id: 'offline', name: 'Offline', type, baseUrl: 'https://offline.example.com/mcp' }] },
        conversation: { storage: createMemoryStorage(), useMessageOptions: { responseProvider } },
      })
      await runtime.composer.mcp?.addServer('offline')
      mocks.connect.mockRejectedValue(new Error('offline'))

      await expect(runtime.actions.send({ text: 'hello' })).resolves.toBe(true)
      expect(responseProvider).toHaveBeenCalledOnce()
      expect(runtime.composer.mcp?.servers.value[0]).toMatchObject({ enabled: false, error: new Error('offline') })
      expect(runtime.activeConversation.value?.messages.at(-1)?.content).toBe('ok')
    },
  )
})
