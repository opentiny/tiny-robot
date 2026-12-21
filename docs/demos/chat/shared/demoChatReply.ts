import type { ChatCompletion, MessageRequestBody } from '@opentiny/tiny-robot-kit'

function replyParts(request: MessageRequestBody) {
  const lastUserMessage = request.messages.filter((message) => message.role === 'user').at(-1)
  return ['Playground 模拟回复：', String(lastUserMessage?.content ?? '')]
}

export function demoChatCompletion(request: MessageRequestBody): ChatCompletion {
  return {
    id: 'playground-demo-reply',
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model: 'playground-demo',
    system_fingerprint: null,
    choices: [
      {
        index: 0,
        message: { role: 'assistant', content: replyParts(request).join('') },
        delta: undefined,
        finish_reason: 'stop',
        logprobs: null,
      },
    ],
  }
}

export async function* demoChatReply(request: MessageRequestBody, signal: AbortSignal): AsyncGenerator<ChatCompletion> {
  const parts = replyParts(request)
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
