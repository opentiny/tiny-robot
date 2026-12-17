import { describe, expect, it } from 'vitest'
import {
  completionToTraceItems,
  createCompletionTraceAdapter,
  createCompletionTraceAccumulator,
  hasMeaningfulCompletionChoice,
  resolveCompletionChoiceIndex,
} from './completionTraceAdapter'
import type { CompletionLike } from './completionTraceTypes'

describe('createCompletionTraceAccumulator', () => {
  it('replays structural fragments only for the choice that first produces output', () => {
    const accumulator = createCompletionTraceAccumulator()
    accumulator.push({
      choices: [
        { index: 0, delta: { tool_calls: [{ index: 0, id: 'discarded', type: 'function' }] } },
        { index: 2, delta: { tool_calls: [{ index: 0, id: 'call_lookup', type: 'function' }] } },
      ],
    })
    expect(accumulator.getChoiceIndex()).toBeUndefined()
    expect(accumulator.getCompletion()?.choices?.[0]?.message).toBeUndefined()

    accumulator.push({
      choices: [{ index: 2, delta: { tool_calls: [{ index: 0, function: { name: 'lookup', arguments: '{}' } }] } }],
    })
    accumulator.push({ choices: [{ index: 0, delta: { content: 'other answer' }, finish_reason: 'stop' }] })

    expect(accumulator.getCompletion()?.choices).toEqual([
      expect.objectContaining({
        index: 2,
        message: {
          tool_calls: [
            { index: 0, id: 'call_lookup', type: 'function', function: { name: 'lookup', arguments: '{}' } },
          ],
        },
      }),
    ])
  })

  it.each([
    { laterIndex: 0, expectedIndex: 0, expectedReason: 'stop' },
    { laterIndex: 1, expectedIndex: 2, expectedReason: 'length' },
  ])(
    'retains empty fallback choice $expectedIndex and its finish reason',
    ({ laterIndex, expectedIndex, expectedReason }) => {
      const chunks: CompletionLike[] = [
        { choices: [{ index: 2, delta: {}, finish_reason: 'length' }] },
        { choices: [{ index: laterIndex, delta: {}, finish_reason: 'stop' }] },
        { choices: [{ index: 2, delta: {}, finish_reason: null }] },
        { choices: [], usage: { completion_tokens: 0 } },
      ]
      const accumulator = createCompletionTraceAccumulator()
      for (const chunk of chunks) accumulator.push(chunk)

      expect(accumulator.getChoiceIndex()).toBeUndefined()
      expect(accumulator.getCompletion()?.choices).toEqual([
        expect.objectContaining({ index: expectedIndex, finish_reason: expectedReason }),
      ])
      expect(resolveCompletionChoiceIndex(chunks)).toBe(expectedIndex)
    },
  )

  it('retains structural IDs when an explicit choice is configured', () => {
    const accumulator = createCompletionTraceAccumulator(2)
    accumulator.push({ choices: [{ index: 0, delta: { content: 'other answer' } }] })
    accumulator.push({ choices: [{ index: 2, delta: { tool_calls: [{ index: 0, id: 'call_lookup' }] } }] })
    accumulator.push({ choices: [{ index: 2, delta: { tool_calls: [{ index: 0, function: { name: 'lookup' } }] } }] })

    expect(accumulator.getCompletion()?.choices?.[0]).toMatchObject({
      index: 2,
      message: { tool_calls: [{ id: 'call_lookup', function: { name: 'lookup' } }] },
    })
  })
})

describe('completionToTraceItems', () => {
  it('ignores role-only and structural tool-call fragments when detecting choice output', () => {
    expect(
      hasMeaningfulCompletionChoice({
        index: 1,
        delta: {
          role: 'assistant',
          tool_calls: [{ index: 0, function: { arguments: '' } }],
        },
      }),
    ).toBe(false)
    expect(
      hasMeaningfulCompletionChoice({
        index: 0,
        delta: { content: [{ type: 'image_url', image_url: { url: 'https://example.test/image.png' } }] },
      }),
    ).toBe(true)
    expect(
      hasMeaningfulCompletionChoice({
        index: 0,
        delta: { tool_calls: [{ index: 0, function: { name: 'lookup' } }] },
      }),
    ).toBe(true)
  })

  it('converts request, response, usage, reasoning and tool calls into trace items', () => {
    const items = completionToTraceItems({
      requestId: 'req-1',
      model: 'gpt-test',
      startedAt: 1_000,
      firstTokenAt: 1_250,
      completedAt: 2_000,
      messages: [
        {
          id: 'user-1',
          role: 'user',
          content: 'Check the weather',
          metadata: { createdAt: 1 },
        },
      ],
      completion: {
        id: 'completion-1',
        created: 1,
        model: 'gpt-test',
        choices: [
          {
            index: 0,
            finish_reason: 'stop',
            message: {
              role: 'assistant',
              content: 'It is sunny.',
              reasoning_content: 'I checked the forecast.',
              tool_calls: [
                {
                  id: 'call-1',
                  type: 'function',
                  function: { name: 'weather', arguments: '{"city":"Xiâ€™an"}' },
                },
              ],
            },
          },
        ],
        usage: { prompt_tokens: 12, completion_tokens: 8, total_tokens: 20 },
      },
    })

    expect(items.map((item) => item.type)).toEqual(['model_request', 'message', 'message', 'analysis', 'tool_call'])
    expect(items[0]).toMatchObject({
      id: 'req-1:request',
      startTime: 1_000,
      endTime: 2_000,
      details: {
        model: 'gpt-test',
        usage: { inputTokens: 12, outputTokens: 8, totalTokens: 20 },
        timing: { totalMs: 1_000, ttftMs: 250, generationMs: 750 },
      },
    })
    expect(items[1]).toMatchObject({
      id: 'user-1',
      startTime: 1_000,
      endTime: 1_000,
    })
    expect(items[3]).toMatchObject({
      message: 'I checked the forecast.',
      details: { source: 'assistant' },
    })
    expect(items[4]).toMatchObject({
      details: {
        tool: { name: 'weather', input: { city: 'Xiâ€™an' } },
      },
    })
  })

  it('aggregates streaming chunks and preserves partial tool arguments', () => {
    const adapter = createCompletionTraceAdapter({ idPrefix: 'stream', includeRequest: false })
    const items = adapter.convert({
      startedAt: 10,
      completedAt: 30,
      completion: [
        {
          id: 'stream-1',
          created: 2,
          model: 'gpt-test',
          choices: [{ index: 0, delta: { role: 'assistant', content: 'hel' }, finish_reason: null }],
        },
        {
          id: 'stream-1',
          created: 2,
          choices: [
            {
              index: 0,
              delta: {
                content: 'lo',
                tool_calls: [{ index: 0, id: 'call-1', function: { name: 'lookup', arguments: '{"q":' } }],
              },
              finish_reason: null,
            },
          ],
        },
        {
          id: 'stream-1',
          created: 2,
          choices: [
            {
              index: 0,
              delta: { tool_calls: [{ index: 0, function: { arguments: '"docs"}' } }] },
              finish_reason: 'tool_calls',
            },
          ],
        },
      ],
    })

    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ message: 'hello', startTime: 10, endTime: 30 })
    expect(items[1]).toMatchObject({
      type: 'tool_call',
      details: { tool: { name: 'lookup', input: { q: 'docs' } } },
    })
  })

  it('keeps an in-progress stream running when finish_reason is null', () => {
    const items = completionToTraceItems({
      startedAt: 10,
      completion: {
        object: 'chat.completion.chunk',
        choices: [{ delta: { content: 'still streaming' }, finish_reason: null }],
      },
    })

    expect(items[0]).toMatchObject({
      type: 'model_request',
      details: { status: 'running' },
    })
  })

  it('normalizes Chat Completions created seconds while keeping explicit timings in milliseconds', () => {
    const items = completionToTraceItems({
      startedAt: 420,
      completion: {
        created: 1_700_000_000,
        choices: [{ message: { role: 'assistant', content: 'ok' } }],
      },
    })

    expect(items[0]).toMatchObject({ startTime: 420, endTime: 420 })
    expect(items[1]).toMatchObject({ startTime: 420, endTime: 420 })
  })

  it('converts useChatRuntime-style messages without requiring a response object', () => {
    const items = completionToTraceItems({
      messages: [
        { role: 'user', content: 'hello', metadata: { createdAt: 10, updatedAt: 11 } },
        {
          role: 'assistant',
          content: 'hi',
          metadata: {
            createdAt: 10,
            completedAt: 12,
            model: 'gpt-test',
            usage: { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 },
          },
        },
      ],
    })

    expect(items[0]).toMatchObject({ startTime: 10_000, endTime: 12_000 })
    expect(items[1]).toMatchObject({ startTime: 10_000, endTime: 11_000 })
    expect(items[2]).toMatchObject({
      startTime: 10_000,
      endTime: 12_000,
      details: { model: 'gpt-test', usage: { inputTokens: 3, outputTokens: 2, totalTokens: 5 } },
    })
  })

  it('falls back to delta when a non-standard response includes an empty message', () => {
    const items = completionToTraceItems({
      completion: {
        choices: [
          {
            message: {},
            delta: { role: 'assistant', content: 'from delta' },
            finish_reason: 'stop',
          },
        ],
      },
    })

    expect(items.find((item) => item.type === 'message')).toMatchObject({ message: 'from delta' })
  })

  it('merges message fields when delta only contains role metadata', () => {
    const items = completionToTraceItems({
      completion: {
        choices: [
          {
            delta: { role: 'assistant' },
            message: { role: 'assistant', content: 'from message' },
            finish_reason: 'stop',
          },
        ],
      },
    })

    expect(items.find((item) => item.type === 'message')).toMatchObject({ message: 'from message' })
  })

  it('merges tool calls from message and delta by id or index', () => {
    const items = completionToTraceItems({
      completion: {
        choices: [
          {
            delta: {
              tool_calls: [{ index: 0, function: { arguments: '{}' } }],
            },
            message: {
              role: 'assistant',
              tool_calls: [
                { index: 0, id: 'first', function: { name: 'first', arguments: '{}' } },
                { index: 1, id: 'second', function: { name: 'second', arguments: '{}' } },
              ],
            },
            finish_reason: 'tool_calls',
          },
        ],
      },
    })

    expect(items.filter((item) => item.type === 'tool_call')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          details: expect.objectContaining({ tool: expect.objectContaining({ name: 'first' }) }),
        }),
        expect.objectContaining({
          details: expect.objectContaining({ tool: expect.objectContaining({ name: 'second' }) }),
        }),
      ]),
    )
  })

  it('joins split tool arguments when both message and delta carry the same call', () => {
    const items = completionToTraceItems({
      completion: {
        choices: [
          {
            delta: {
              tool_calls: [{ index: 0, function: { arguments: '"docs"}' } }],
            },
            message: {
              role: 'assistant',
              tool_calls: [{ index: 0, id: 'lookup', function: { name: 'lookup', arguments: '{"q":' } }],
            },
            finish_reason: 'tool_calls',
          },
        ],
      },
    })

    expect(items.find((item) => item.type === 'tool_call')).toMatchObject({
      details: { tool: { input: { q: 'docs' } } },
    })
  })

  it('matches tool calls by id before falling back to position', () => {
    const items = completionToTraceItems({
      completion: {
        choices: [
          {
            message: {
              role: 'assistant',
              tool_calls: [
                { id: 'first', function: { name: 'first', arguments: '{}' } },
                { id: 'second', function: { name: 'second', arguments: '{}' } },
              ],
            },
            delta: { tool_calls: [{ id: 'second', function: { name: 'updated-second', arguments: '{}' } }] },
            finish_reason: 'tool_calls',
          },
        ],
      },
    })

    expect(items.filter((item) => item.type === 'tool_call').map((item) => item.details?.tool)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'first' }),
        expect.objectContaining({ name: 'updated-second' }),
      ]),
    )
  })

  it('does not merge a chunk from a different choice into the selected choice', () => {
    const items = completionToTraceItems({
      completion: [
        { choices: [{ index: 0, delta: { content: 'choice zero' }, finish_reason: null }] },
        { choices: [{ index: 1, delta: { content: 'choice one' }, finish_reason: 'stop' }] },
      ],
    })

    expect(items.find((item) => item.type === 'message')).toMatchObject({ message: 'choice zero' })
  })

  it('uses the engine fallback choice when the response has no index zero', () => {
    const completion = {
      choices: [{ index: 2, message: { role: 'assistant', content: 'visible answer' }, finish_reason: 'stop' }],
    }

    const items = completionToTraceItems({ completion })
    const explicitlySelectedZero = completionToTraceItems({ completion }, { choiceIndex: 0 })

    expect(items.find((item) => item.type === 'message')).toMatchObject({ message: 'visible answer' })
    expect(explicitlySelectedZero.some((item) => item.type === 'message')).toBe(false)
  })

  it('merges streamed tool calls by id when indexes are omitted', () => {
    const items = completionToTraceItems({
      completion: [
        { choices: [{ delta: { tool_calls: [{ id: 'first', function: { name: 'first', arguments: '{}' } }] } }] },
        { choices: [{ delta: { tool_calls: [{ id: 'second', function: { name: 'second', arguments: '{}' } }] } }] },
      ],
    })

    expect(items.filter((item) => item.type === 'tool_call')).toHaveLength(2)
  })

  it('allows an explicit index to add an id to an existing id-less call', () => {
    const items = completionToTraceItems({
      completion: [
        { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '{"q":' } }] } }] },
        {
          choices: [
            {
              delta: {
                tool_calls: [{ index: 0, id: 'lookup', function: { name: 'lookup', arguments: '"docs"}' } }],
              },
            },
          ],
        },
      ],
    })

    expect(items.filter((item) => item.type === 'tool_call')).toHaveLength(1)
    expect(items.find((item) => item.type === 'tool_call')).toMatchObject({
      meta: { toolCallId: 'lookup' },
      details: { tool: { input: { q: 'docs' } } },
    })
  })

  it('preserves the existing index when an id-matched update omits it', () => {
    const items = completionToTraceItems({
      completion: [
        {
          choices: [
            {
              delta: {
                tool_calls: [
                  { index: 0, id: 'first', function: { name: 'first', arguments: '{}' } },
                  { index: 1, id: 'second', function: { name: 'second', arguments: '{"q":' } },
                ],
              },
            },
          ],
        },
        { choices: [{ delta: { tool_calls: [{ id: 'second', function: { arguments: '"docs"}' } }] } }] },
        { choices: [{ delta: { tool_calls: [{ index: 1, function: { arguments: '' } }] } }] },
      ],
    })

    expect(items.filter((item) => item.type === 'tool_call')).toHaveLength(2)
    expect(items.find((item) => item.meta?.toolCallId === 'second')).toMatchObject({
      details: { tool: { input: { q: 'docs' } } },
    })
  })

  it('prefers an explicit index from an id-matched update', () => {
    const items = completionToTraceItems({
      completion: [
        { choices: [{ delta: { tool_calls: [{ id: 'lookup', function: { name: 'lookup', arguments: '{"q":' } }] } }] },
        { choices: [{ delta: { tool_calls: [{ id: 'lookup', index: 1, function: { arguments: '"docs"}' } }] } }] },
        { choices: [{ delta: { tool_calls: [{ index: 1, function: { arguments: '' } }] } }] },
      ],
    })

    expect(items.filter((item) => item.type === 'tool_call')).toHaveLength(1)
    expect(items.find((item) => item.type === 'tool_call')).toMatchObject({
      details: { tool: { input: { q: 'docs' } } },
    })
  })

  it('keeps id-less delta calls away from indexed message calls with a stable fallback index', () => {
    const items = completionToTraceItems({
      completion: [
        {
          choices: [
            {
              message: {
                role: 'assistant',
                tool_calls: [{ id: 'message-call', index: 0, function: { name: 'message', arguments: '{}' } }],
              },
              delta: { tool_calls: [{ function: { name: 'delta', arguments: '{"q":' } }] },
            },
          ],
        },
        { choices: [{ delta: { tool_calls: [{ function: { arguments: '"docs"}' } }] } }] },
      ],
    })

    expect(items.filter((item) => item.type === 'tool_call')).toHaveLength(2)
    const messageCall = items.find(
      (item) => item.details && typeof item.details.tool === 'object' && item.details.tool.name === 'message',
    )
    const deltaCall = items.find(
      (item) => item.details && typeof item.details.tool === 'object' && item.details.tool.name === 'delta',
    )
    expect(messageCall?.details?.tool).toMatchObject({ input: {} })
    expect(deltaCall?.details?.tool).toMatchObject({
      input: { q: 'docs' },
    })
  })
})
