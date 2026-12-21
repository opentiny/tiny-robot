import {
  BaseModelProvider,
  type AIModelConfig,
  type ChatCompletionRequest,
  type StreamHandler,
} from '@opentiny/tiny-robot-kit'

export function withDemoProvider(config: AIModelConfig): AIModelConfig {
  // The static docs' service worker cannot control an opaque Playground preview.
  if (window.origin !== 'null') return config
  const mockConfig: AIModelConfig = { ...config, provider: 'custom' }
  return { ...mockConfig, providerImplementation: new PlaygroundDemoProvider(mockConfig) }
}

class PlaygroundDemoProvider extends BaseModelProvider {
  async chat(request: ChatCompletionRequest) {
    const reply = this.reply(request)
    return {
      id: 'playground-demo',
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: this.config.defaultModel ?? '',
      choices: [{ index: 0, message: { role: 'assistant' as const, content: reply.join('') }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
    }
  }

  async chatStream(request: ChatCompletionRequest, handler: StreamHandler) {
    const reply = this.reply(request)
    const created = Math.floor(Date.now() / 1000)
    for (const part of reply) {
      await new Promise((resolve) => setTimeout(resolve, 200))
      if (request.options?.signal?.aborted) return
      handler.onData({
        id: 'playground-demo',
        object: 'chat.completion.chunk',
        created,
        model: this.config.defaultModel ?? '',
        choices: [{ index: 0, delta: { content: part }, finish_reason: null }],
      })
    }
    handler.onDone('stop')
  }

  private reply(request: ChatCompletionRequest) {
    this.validateRequest(request)
    return ['Playground 模拟回复：', request.messages.at(-1)!.content]
  }
}
