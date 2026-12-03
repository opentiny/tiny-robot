---
outline: [1, 3]
pageClass: demo-container-page-bg
---

# MCP Adapter 与 WebMCP

WebMCP 让网页把自己的功能提供为可调用的工具。例如，页面可以提供“读取当前区域”和“切换到详情区域”两个工具，让聊天助手读取并更新页面状态。

通过 OpenTiny WebMCP SDK 注册页面工具，再使用 WebMCP Adapter 将它们接入 TinyRobot。你可以使用完整 Chat 组件，也可以使用组件与 Kit 组合自己的聊天界面；两种接法使用同一组页面工具。

接入过程中将完成以下任务：

- 页面注册 `get-page-info`，读取当前页面标题和区域；
- 页面注册 `set-page-section`，切换当前区域，例如切换到 `details`；
- 在工具列表中观察工具发现、启停和动态变化；
- 让 Kit 或 Chat 使用真实模型调用页面工具，并观察页面状态变化。

`createWebMcpAdapter` 不负责初始化 WebMCP Polyfill，也不负责注册页面工具。页面应用负责工具注册、权限校验、用户确认和业务副作用；Adapter 负责工具发现、状态同步和调用转发。

开始前，请按接入方式安装依赖：Chat 路径使用 `@opentiny/tiny-robot-chat` 和 `@opentiny/tiny-robot`；组件 + Kit 路径使用 `@opentiny/tiny-robot` 和 `@opentiny/tiny-robot-kit`，复制 Kit Demo 的图标代码时还需 `@opentiny/tiny-robot-svgs`；WebMCP SDK 示例使用 `@opentiny/next-sdk@0.4.11`。安装方式和样式引入见 [Chat 快速上手](../suites/quick-start#安装)。

## 先体验页面工具

Demo 使用 `@opentiny/next-sdk@0.4.11` 初始化 WebMCP Polyfill，并注册上面两个页面工具。打开后，可以先观察以下行为：

1. 页面工具出现在 MCP 工具列表中；
2. 关闭 Server 或单个工具后，它们不再参与工具发现和调用；
3. 保持 Server 启用，注册或注销动态工具后，工具列表会通过 `toolchange` 自动同步；如果刚刚关闭 Server，请先重新启用；
4. 页面区域状态由页面工具维护，而不是由 Chat 组件直接修改。

<demo
  vue="../../demos/best-practices/webmcp-chat-integration/basic.vue"
  :vueFiles="[
    '../../demos/best-practices/webmcp-chat-integration/basic.vue',
    '../../demos/best-practices/webmcp-chat-integration/sdk-page-tools.ts',
  ]"
  title="Chat 接入 WebMCP"
  description="查看页面工具发现、启停和动态同步效果，再了解 Chat 的接入方式。"
/>

文档站的模型接口是演示用 Mock，默认只返回文本，不保证返回真实 `tool_calls`。因此可以在 Demo 中验证工具发现、启停和动态同步；要验证真实模型调用，请在自己的 Vue 应用中配置支持 Tool Calling 的模型服务，见[模型服务配置](../suites/chat-runtime#模型服务)。

## 注册工具并创建 Adapter

### 注册页面工具

先初始化 WebMCP Context，再注册页面工具。`AbortController` 由应用创建，注册时传入它的 `signal`；页面卸载或工具不再可用时，由应用调用 `abort()` 注销工具。

下面的代码放在 Vue SFC 的 `<script setup lang="ts">` 中；`onBeforeUnmount` 需要在组件 setup 生命周期内调用。

```ts
import { initializeBuiltinWebMCP } from '@opentiny/next-sdk'
import { onBeforeUnmount, ref } from 'vue'
import type { WebMcpContext } from '@opentiny/tiny-robot'

type SdkToolContext = WebMcpContext & {
  registerTool: (
    definition: {
      name: string
      description?: string
      inputSchema?: unknown
      execute: (args: Record<string, unknown>) => Promise<unknown>
    },
    options?: { signal?: AbortSignal },
  ) => unknown
}

initializeBuiltinWebMCP()
const context = (document as Document & { modelContext?: SdkToolContext }).modelContext
if (!context) throw new Error('WebMCP modelContext is unavailable')
const controller = new AbortController()
const section = ref('overview')

context.registerTool(
  {
    name: 'get-page-info',
    description: '读取当前页面标题和页面区域。',
    inputSchema: { type: 'object', properties: {} },
    execute: async () => ({
      content: [{ type: 'text', text: JSON.stringify({ title: document.title, section: section.value }) }],
    }),
  },
  { signal: controller.signal },
)

context.registerTool(
  {
    name: 'set-page-section',
    description: '切换当前页面展示区域。',
    inputSchema: {
      type: 'object',
      properties: { section: { type: 'string' } },
      required: ['section'],
    },
    execute: async (args) => {
      if (typeof args.section !== 'string' || !args.section.trim()) throw new Error('section is required')
      section.value = args.section
      return {
        content: [{ type: 'text', text: `页面区域已切换为：${section.value}` }],
      }
    },
  },
  { signal: controller.signal },
)

onBeforeUnmount(() => controller.abort())
```

将 `section` 绑定到 Vue 模板即可让工具调用产生可观察的页面变化：

```vue
<span>当前页面区域：{{ section }}</span>
```

真实页面应在工具实现中读取和更新自己的响应式状态，并在更新页面前完成权限校验。可运行 Demo 将共享状态、动态工具和错误处理封装在 `sdk-page-tools.ts` 中，并在 Demo 源码展开区域提供完整实现。

### 创建 WebMCP Adapter

Context 可用后，创建 Adapter 并为页面工具配置稳定且唯一的 Server ID：

```ts
import { createWebMcpAdapter } from '@opentiny/tiny-robot'

const webmcpAdapter = createWebMcpAdapter({
  server: {
    id: 'page-webmcp',
    name: '页面工具',
    description: '当前页面提供的 WebMCP 工具',
  },
})
```

省略 `getContext` 时，Adapter 会读取 `document.modelContext`。如果 WebMCP Context 的初始化是异步的，应等待初始化完成并注册页面工具后，再创建 Adapter 和挂载 Chat。应用也可以传入 `getContext`；如果工具源不是 WebMCP Context，则传入实现了 `WebMcpToolSource` 的 `source`。

## 选择接入方式

页面工具注册和 Adapter 创建方式相同，区别只在聊天界面的接线方式。

### 组件 + Kit

组件 + Kit 适合需要自己组织聊天界面、消息状态或工具面板的应用。将 Adapter 的状态接到组件，将 `listTools` 和 `callTool` 接到 Kit 的 `toolPlugin`：

先配置 `responseProvider`。下面示例请求文档站的 SSE 接口；接入自己的模型服务时，替换请求地址，并由服务端负责凭证、协议转换以及对 `tools` 和流式 `choices[].delta.tool_calls` 的支持。

```ts
import { sseStreamToGenerator, toolPlugin, useMessage, type MessageRequestBody } from '@opentiny/tiny-robot-kit'

const responseProvider = async (requestBody: MessageRequestBody, abortSignal: AbortSignal) => {
  const response = await fetch(`${import.meta.env.BASE_URL}api/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...requestBody, stream: true }),
    signal: abortSignal,
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`)
  return sseStreamToGenerator(response, { signal: abortSignal })
}

const message = useMessage({
  responseProvider,
  plugins: [
    toolPlugin({
      getTools: async () => {
        await webmcpAdapter.refresh?.()
        const server = webmcpAdapter.runtime.servers.value.find((item) => item.id === 'page-webmcp')
        const tools = webmcpAdapter.runtime.tools.value['page-webmcp'] ?? []
        if (!server?.enabled) return []

        const definitions = await webmcpAdapter.listTools(['page-webmcp'], {
          'page-webmcp': tools.filter((tool) => tool.enabled).map((tool) => tool.id),
        })

        return definitions.map((tool) => ({
          type: 'function' as const,
          function: {
            name: tool.name,
            description: tool.description ?? '',
            parameters: tool.inputSchema ?? { type: 'object', properties: {} },
          },
        }))
      },
      callTool: async (toolCall) => {
        const definitions = await webmcpAdapter.listTools(['page-webmcp'], {
          'page-webmcp': (webmcpAdapter.runtime.tools.value['page-webmcp'] ?? [])
            .filter((tool) => tool.enabled)
            .map((tool) => tool.id),
        })
        const definition = definitions.find((tool) => tool.name === toolCall.function?.name)
        if (!definition) throw new Error(`Tool is not enabled: ${toolCall.function?.name ?? ''}`)

        const args = JSON.parse(toolCall.function?.arguments || '{}') as Record<string, unknown>
        return webmcpAdapter.callTool(definition.serverId, definition.originalName, args)
      },
    }),
  ],
})
```

`responseProvider` 负责请求模型，格式见 [ResponseProvider](../tools/message#responseprovider)；`toolPlugin` 负责把模型返回的工具调用交给 Adapter，并把工具结果追加回请求流程。完整的组件、工具面板和清理代码见 Kit Demo 的展开源码。

在自己的 Vue 应用中，可以将上例的请求地址替换为项目后端代理，例如 `POST /api/assistant/chat`。请求体至少保留 `messages`、`tools` 和 `stream: true`；后端负责选择支持 Tool Calling 的模型、保存模型凭证，并以 OpenAI 兼容的 SSE 返回结果，其中工具调用通过 `choices[].delta.tool_calls` 传回。若模型由前端选择，可额外在请求体中传递 `model`，由后端校验允许使用的模型。

<demo
  vue="../../demos/best-practices/webmcp-chat-integration/kit.vue"
  :vueFiles="[
    '../../demos/best-practices/webmcp-chat-integration/kit.vue',
    '../../demos/best-practices/webmcp-chat-integration/sdk-page-tools.ts',
  ]"
  title="组件 + Kit 接入 WebMCP"
  description="使用公共 Adapter、组件和 Kit 完成工具发现、启停与调用链接入。"
/>

### Chat

完整 Chat 页面只需要把 Adapter 放入 `useChatRuntime` 的 `mcp.adapters`：

```ts
import { TrChat, useChatRuntime } from '@opentiny/tiny-robot-chat'

const runtime = useChatRuntime({
  // 使用支持 Tool Calling 的模型配置，见模型服务配置。
  modelProviders,
  mcp: {
    adapters: [webmcpAdapter],
  },
})
```

```vue
<TrChat :runtime="runtime" />
```

Chat Runtime 会发现工具、把工具 Schema 放入模型请求，并路由模型返回的工具调用。应用仍负责页面工具的注册、权限和业务副作用；Chat 样式按 [Chat 快速上手](../suites/quick-start#引入样式) 引入。

`modelProviders` 的服务类型、地址和模型配置见[模型服务](../suites/chat-runtime#模型服务)。

<demo
  vue="../../demos/best-practices/webmcp-chat-integration/basic.vue"
  :vueFiles="[
    '../../demos/best-practices/webmcp-chat-integration/basic.vue',
    '../../demos/best-practices/webmcp-chat-integration/sdk-page-tools.ts',
  ]"
  title="Chat 接入 WebMCP"
  description="使用完整 Chat 页面查看相同页面工具的发现和接入效果。"
/>

## 让模型调用工具

使用真实模型前，确认以下条件：

- Kit 已配置支持 Tool Calling 的 `responseProvider`，或 Chat 已配置 `modelProviders`；
- 模型服务支持请求中的 `tools`，并能在流式响应的 `choices[].delta.tool_calls` 中返回工具调用；
- `document.modelContext` 已初始化，且 Adapter 创建时页面工具已经注册；
- 页面工具的 Server 和 Tool 已启用。

在输入框发送以下请求：

1. `读取当前页面区域`；
2. `切换到 details 区域`。

预期结果是：

- 第一个请求选择 `get-page-info`，工具结果包含当前 `section`；
- 第二个请求选择 `set-page-section`，页面状态变为 `details`，工具结果说明区域已切换；
- UI 工具列表通常显示页面工具的原始名称 `get-page-info` 和 `set-page-section`；发给模型的工具定义通常使用 `page-webmcp__get-page-info` 和 `page-webmcp__set-page-section`；
- 工具名超过模型 API 限制或包含不支持的字符时，Adapter 会生成稳定别名，但调用仍使用页面工具的原始名称。

文档站的 Mock 接口不保证产生真实工具调用。若模型没有调用工具，先检查请求是否包含 `tools`，以及 SSE 响应是否包含 `choices[].delta.tool_calls`；不要把 Mock 返回的普通文本当作 WebMCP 调用成功。

## 页面清理与进一步使用

### 页面卸载时清理

页面工具的注销和 Adapter 的关闭是两个不同动作：

```ts
import { onBeforeUnmount } from 'vue'

onBeforeUnmount(() => {
  // 注销 SDK 注册的页面工具。
  controller.abort()
  // 解除 Adapter 的监听并清理本地工具状态。
  void webmcpAdapter.close?.()
})
```

对于 WebMCP Adapter 和静态配置的 Server，`removeServer(id)` 会卸载 Server、清空工具并停止监听，之后可以通过 `addServer(id)` 重新安装；它不会注销 `document.modelContext` 中的页面工具。页面卸载时仍需由应用调用 `AbortController.abort()`。

内置 Adapter 通过 `runtime.registerMcpServer(config)` 创建的动态 URL 型 MCP Server，在 `removeServer(id)` 后会同时删除运行时配置，不能再用 `addServer(id)` 恢复，必须再次调用 `registerMcpServer(config)`。详细的 Adapter 生命周期见 [MCP Adapter 公共 API](../components/mcp-extension#mcp-adapter-公共-api)。

### WebMCP 与外部 MCP 共存

页面工具和外部 MCP 可以接入同一个 Chat Runtime：

```ts
import type { ChatMcpServers } from '@opentiny/tiny-robot-chat'

const externalMcpServers: ChatMcpServers = [
  {
    id: 'project-knowledge',
    name: '项目知识库',
    type: 'streamableHttp',
    baseUrl: 'https://your-service.example.com/mcp',
    installed: false,
  },
]

const runtime = useChatRuntime({
  modelProviders,
  mcp: {
    servers: externalMcpServers,
    adapters: [webmcpAdapter],
  },
})
```

<demo
  vue="../../demos/best-practices/webmcp-chat-integration/combined.vue"
  :vueFiles="[
    '../../demos/best-practices/webmcp-chat-integration/combined.vue',
    '../../demos/best-practices/webmcp-chat-integration/sdk-page-tools.ts',
  ]"
  title="WebMCP 与外部 MCP 共存"
  description="页面工具通过 adapters 接入，外部 MCP Server 通过 servers 接入；真实服务地址需要替换 Demo 中的占位地址。"
/>

`mcp.servers` 用于静态配置外部 MCP Server，`mcp.adapters` 用于 WebMCP、业务或 SDK Adapter。上例使用 Streamable HTTP；如果实际服务使用 SSE，将 `type` 改为 `'sse'`。接入真实服务时请替换地址，并确保浏览器 CORS、服务端代理、认证和权限策略已配置。

示例中的外部 Server 初始设置为 `installed: false`，因此不会立即参与工具调用。用户需要在 Chat 的 MCP 面板中点击安装，或由应用调用 `runtime.composer.mcp?.addServer('project-knowledge')`；安装并启用后，才能在工具列表中看到并使用它提供的工具。

### 什么时候使用自定义 Tool Source

只要业务使用 `document.modelContext`，通常不需要实现 `WebMcpToolSource`。以下情况才考虑传入自定义 `source`：

- 项目没有 `document.modelContext`，但已有兼容的工具目录和调用接口；
- 需要把多个非浏览器工具源组合成一个页面 Server；
- 需要自定义工具发现、调用结果或订阅变化。

自定义 Source 至少需要实现 `listTools` 和 `callTool`；如果工具列表会变化，还应实现 `subscribe`。工具变化后由 Source 通知 Adapter，Adapter 再同步运行时工具状态。

公共参数、组合 Adapter 和状态操作见 [MCP Adapter 公共 API](../components/mcp-extension#mcp-adapter-公共-api)；Chat 的配置和动态服务注册见 [Chat Runtime](../suites/chat-runtime#接入-mcp-工具)。
