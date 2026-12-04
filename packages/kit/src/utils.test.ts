import { describe, expect, it, vi } from 'vitest'
import { handleSSEStream, sseStreamToGenerator } from './utils'
import type { ChatCompletionStreamResponse } from './types'

const firstChunk: ChatCompletionStreamResponse = {
  id: 'chunk-1',
  object: 'chat.completion.chunk',
  created: 1,
  model: 'test-model',
  choices: [{ index: 0, delta: { content: 'hello' }, finish_reason: null }],
}

const finalChunk: ChatCompletionStreamResponse = {
  id: 'chunk-2',
  object: 'chat.completion.chunk',
  created: 2,
  model: 'test-model',
  choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
}

function sseResponse(body: string) {
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } })
}

describe('SSE data line parsing', () => {
  it('parses data lines with and without a space and stops at [DONE]', async () => {
    const body = [
      `data: ${JSON.stringify(firstChunk)}\n\n`,
      `data:${JSON.stringify(finalChunk)}\n\n`,
      'data:[DONE]\n\n',
    ].join('')
    const chunks = []

    for await (const chunk of sseStreamToGenerator<ChatCompletionStreamResponse>(sseResponse(body))) {
      chunks.push(chunk)
    }

    expect(chunks).toEqual([firstChunk, finalChunk])
  })

  it('passes data lines with and without a space to the stream handler', async () => {
    const body = [
      `data: ${JSON.stringify(firstChunk)}\n\n`,
      `data:${JSON.stringify(finalChunk)}\n\n`,
      'data:[DONE]\n\n',
    ].join('')
    const handler = {
      onData: vi.fn(),
      onError: vi.fn(),
      onDone: vi.fn(),
    }

    await handleSSEStream(sseResponse(body), handler)

    expect(handler.onData).toHaveBeenNthCalledWith(1, firstChunk)
    expect(handler.onData).toHaveBeenNthCalledWith(2, finalChunk)
    expect(handler.onDone).toHaveBeenCalledWith('stop')
  })
})
