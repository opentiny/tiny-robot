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

  it('skips empty data lines before the JSON payload', async () => {
    const body = `data:\ndata: ${JSON.stringify(firstChunk)}\n\ndata:[DONE]\n\n`
    const handler = {
      onData: vi.fn(),
      onError: vi.fn(),
      onDone: vi.fn(),
    }

    await handleSSEStream(sseResponse(body), handler)

    expect(handler.onData).toHaveBeenCalledExactlyOnceWith(firstChunk)
    expect(handler.onDone).toHaveBeenCalled()
  })

  it('skips whitespace-only data lines before the JSON payload', async () => {
    const body = `data:\t\ndata: ${JSON.stringify(firstChunk)}\n\ndata:[DONE]\n\n`
    const handler = {
      onData: vi.fn(),
      onError: vi.fn(),
      onDone: vi.fn(),
    }

    await handleSSEStream(sseResponse(body), handler)

    expect(handler.onData).toHaveBeenCalledExactlyOnceWith(firstChunk)
  })

  it('handles an unspaced [DONE] marker at EOF without a final blank line', async () => {
    const body = `data: ${JSON.stringify(finalChunk)}\n\ndata:[DONE]`
    const handler = {
      onData: vi.fn(),
      onError: vi.fn(),
      onDone: vi.fn(),
    }

    await handleSSEStream(sseResponse(body), handler)

    expect(handler.onData).toHaveBeenCalledExactlyOnceWith(finalChunk)
    expect(handler.onDone).toHaveBeenCalledExactlyOnceWith('stop')
  })

  it('ignores empty and whitespace-only payloads in the stream generator', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const body = `data:\n\ndata:\t\n\ndata:${JSON.stringify(firstChunk)}\n\n`
    const chunks = []

    for await (const chunk of sseStreamToGenerator<ChatCompletionStreamResponse>(sseResponse(body))) {
      chunks.push(chunk)
    }

    expect(chunks).toEqual([firstChunk])
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('preserves the finish reason when a later completion chunk has no choices', async () => {
    const body = `data: ${JSON.stringify(finalChunk)}\n\ndata:{"choices":[]}\n\ndata:[DONE]\n\n`
    const handler = {
      onData: vi.fn(),
      onError: vi.fn(),
      onDone: vi.fn(),
    }

    await handleSSEStream(sseResponse(body), handler)

    expect(handler.onDone).toHaveBeenCalledExactlyOnceWith('stop')
  })

  it('preserves the finish reason when a later empty chunk precedes EOF [DONE]', async () => {
    const body = `data: ${JSON.stringify(finalChunk)}\n\ndata:{"choices":[]}\n\ndata:[DONE]`
    const handler = {
      onData: vi.fn(),
      onError: vi.fn(),
      onDone: vi.fn(),
    }

    await handleSSEStream(sseResponse(body), handler)

    expect(handler.onDone).toHaveBeenCalledExactlyOnceWith('stop')
  })
})
