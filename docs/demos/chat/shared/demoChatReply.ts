import type { ChatCompletion, MessageRequestBody } from '@opentiny/tiny-robot-kit'

export async function* demoChatReply(request: MessageRequestBody, signal: AbortSignal): AsyncGenerator<ChatCompletion> {
  const lastUserMessage = request.messages.filter((message) => message.role === 'user').at(-1)
  const parts = ['Playground 模拟回复：', String(lastUserMessage?.content ?? '')]
  const created = Math.floor(Date.now() / 1000)
  for (const [index, content] of parts.entries()) {
    await new Promise((resolve) => setTimeout(resolve, 250))
    if (signal.aborted) return
    yield {
      id: 'playground-demo-reply',
      object: 'chat.completion.chunk',
      created,
      model: 'playground-demo',
      system_fingerprint: null,
      choices: [
        {
          index: 0,
          message: undefined,
          delta: { role: 'assistant', content },
          finish_reason: index === parts.length - 1 ? 'stop' : null,
          logprobs: null,
        },
      ],
    }
  }
}
