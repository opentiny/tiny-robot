import type { ChatProviderConfig } from '@opentiny/tiny-robot-chat'

const runtimeOrigin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin

export const modelProviders: ChatProviderConfig[] = [
  {
    type: 'openai',
    label: 'Tool Calling 服务',
    // 文档站使用模拟接口；复制到自己的项目后，替换为后端代理的绝对地址。
    apiUrl: new URL(`${import.meta.env.BASE_URL}api`, runtimeOrigin).toString(),
    // 替换为服务支持的模型 ID，模型需支持 Tool Calling。
    models: [{ id: 'webmcp-demo', label: 'WebMCP Demo' }],
  },
]
