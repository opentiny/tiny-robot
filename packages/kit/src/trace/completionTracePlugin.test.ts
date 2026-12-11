import type { ChatCompletion } from 'openai/resources'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createNativeMessageAdapter } from '../message/adapters/native'
import { createMessageEngine } from '../message/core/engine'
import { lengthPlugin, thinkingPlugin, toolPlugin } from '../message/plugins'
import { combineDeltaData } from '../message/utils'
import { createCompletionTraceCollector } from './completionTraceCollector'
import { createCompletionTracePlugin } from './completionTracePlugin'
import type { TraceEvent } from './completionTraceTypes'

const silentPlugins = [thinkingPlugin({ disabled: true }), lengthPlugin({ disabled: true })]

describe('createCompletionTracePlugin', () => {
  afterEach(() => vi.restoreAllMocks())
  it('automatically traces model requests when passed to the message engine', async () => {
    const trace = createCompletionTraceCollector({ now: () => 1_000 })
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: [
        ...silentPlugins,
        {
          onBeforeRequest: ({ requestBody }) => {
            requestBody.model = 'resolved-model'
          },
        },
      ],
      responseProvider: async () =>
        ({
          id: 'completion-1',
          object: 'chat.completion',
          created: 1,
          choices: [{ index: 0, message: { role: 'assistant', content: 'done' }, finish_reason: 'stop' }],
        }) as ChatCompletion,
    })

    await engine.sendMessage('hello')

    expect(trace.getItems()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'model_request',
          details: expect.objectContaining({ status: 'success', model: 'resolved-model' }),
        }),
        expect.objectContaining({ type: 'message', message: 'done' }),
      ]),
    )
  })

  it('keeps the engine response and default trace on the same choice across chunks', async () => {
    const trace = createCompletionTraceCollector({ now: () => 1_250 })
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: silentPlugins,
      responseProvider: async function* () {
        yield {
          id: 'choice-stream',
          object: 'chat.completion.chunk',
          choices: [{ index: 2, delta: { role: 'assistant', content: 'selected' }, finish_reason: null }],
        } as ChatCompletion
        yield {
          id: 'choice-stream',
          object: 'chat.completion.chunk',
          choices: [
            { index: 0, delta: { content: 'wrong choice' }, finish_reason: 'stop' },
            { index: 2, delta: { content: ' answer' }, finish_reason: 'stop' },
          ],
        } as ChatCompletion
      },
    })

    await engine.sendMessage('which choice?')

    expect(engine.getState().messages.at(-1)?.content).toBe('selected answer')
    expect(trace.getItems().some((item) => item.type === 'message' && item.message === 'selected answer')).toBe(true)
  })

  it('does not lock a role-only choice before the first response content', async () => {
    const trace = createCompletionTraceCollector({ now: () => 1_250 })
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: silentPlugins,
      responseProvider: async function* () {
        yield {
          id: 'role-only-choice',
          object: 'chat.completion.chunk',
          choices: [{ index: 1, delta: { role: 'assistant' }, finish_reason: null }],
        } as ChatCompletion
        yield {
          id: 'role-only-choice',
          object: 'chat.completion.chunk',
          choices: [
            { index: 0, delta: { content: 'primary answer' }, finish_reason: 'stop' },
            { index: 1, delta: { content: 'other answer' }, finish_reason: 'stop' },
          ],
        } as ChatCompletion
      },
    })

    await engine.sendMessage('choose the response')

    expect(engine.getState().messages.at(-1)?.content).toBe('primary answer')
    expect(trace.getItems().some((item) => item.type === 'message' && item.message === 'primary answer')).toBe(true)
    expect(trace.getItems().some((item) => item.type === 'message' && item.message === 'other answer')).toBe(false)
  })

  it.each(
    [0, 2].flatMap((index) =>
      [false, true].flatMap((repeatId) =>
        ['default', 'custom', 'delegate'].map((mergeMode) => ({ index, repeatId, mergeMode })),
      ),
    ),
  )(
    'preserves tool IDs with $mergeMode merging on choice $index (repeat ID: $repeatId)',
    async ({ index, repeatId, mergeMode }) => {
      const trace = createCompletionTraceCollector()
      let requestCount = 0
      let calledToolId: string | undefined
      let nextRequestToolId: string | undefined
      const callbacks: Array<{ chunkId?: string; index: number; matchingChoice: boolean }> = []
      const pluginChunks: Array<string | undefined> = []
      const tools = toolPlugin({
        getTools: () => [
          { type: 'function', function: { name: 'lookup', parameters: { type: 'object', properties: {} } } },
        ],
        callTool: async (tool) => {
          calledToolId = tool.id
          return 'ok'
        },
      })
      const engine = createMessageEngine(createNativeMessageAdapter(), {
        trace,
        plugins: [
          ...silentPlugins,
          tools,
          {
            onCompletionChunk: ({ chunk }) => {
              pluginChunks.push(chunk.id)
            },
          },
        ],
        onCompletionChunk:
          mergeMode === 'default'
            ? undefined
            : ({ choice, chunk, updateCurrentMessage }, runDefault) => {
                callbacks.push({
                  chunkId: chunk.id,
                  index: choice.index,
                  matchingChoice: chunk.choices.includes(choice),
                })
                if (mergeMode === 'delegate') {
                  runDefault()
                } else if ('delta' in choice && choice.delta) {
                  updateCurrentMessage((message) => combineDeltaData(message, choice.delta))
                }
              },
        responseProvider: async function* (requestBody) {
          requestCount += 1
          if (requestCount === 1) {
            const pendingChoice = {
              index,
              delta: { role: 'assistant', tool_calls: [{ index: 0, id: 'call_lookup', type: 'function' }] },
            }
            yield {
              id: 'tool-id',
              choices: [
                {
                  index: index === 0 ? 2 : 0,
                  delta: { tool_calls: [{ index: 0, id: 'discarded_call', type: 'function' }] },
                },
                pendingChoice,
              ],
            } as ChatCompletion
            // Providers may reuse their chunk objects after yielding them.
            pendingChoice.delta.tool_calls[0].id = 'mutated_after_yield'
            yield {
              id: 'tool-name',
              choices: [
                {
                  index,
                  delta: {
                    tool_calls: [
                      {
                        index: 0,
                        ...(repeatId ? { id: 'call_lookup' } : {}),
                        type: 'function',
                        function: { name: 'lookup', arguments: '{"q":' },
                      },
                    ],
                  },
                },
              ],
            } as ChatCompletion
            yield {
              id: 'tool-args',
              choices: [
                {
                  index,
                  delta: {
                    tool_calls: [
                      { index: 0, ...(repeatId ? { id: 'call_lookup' } : {}), function: { arguments: '"docs"}' } },
                    ],
                  },
                },
              ],
            } as ChatCompletion
            yield { id: 'tool-finish', choices: [{ index, delta: {}, finish_reason: 'tool_calls' }] } as ChatCompletion
          } else {
            nextRequestToolId = requestBody.messages.find((message) => message.role === 'tool')?.tool_call_id
            yield {
              id: 'answer',
              choices: [{ index: 0, delta: { content: 'done' }, finish_reason: 'stop' }],
            } as ChatCompletion
          }
        },
      })

      await engine.sendMessage('lookup')

      expect(requestCount).toBe(2)
      expect(calledToolId).toBe('call_lookup')
      expect(nextRequestToolId).toBe('call_lookup')
      expect(engine.getState().messages.find((message) => message.tool_calls?.length)?.tool_calls).toEqual([
        expect.objectContaining({ id: 'call_lookup', function: { name: 'lookup', arguments: '{"q":"docs"}' } }),
      ])
      expect(trace.getItems().filter((item) => item.type === 'tool_call')).toEqual([
        expect.objectContaining({
          meta: expect.objectContaining({ toolCallId: 'call_lookup' }),
          details: expect.objectContaining({ input: { q: 'docs' } }),
        }),
      ])
      expect(JSON.stringify(trace.getItems())).not.toContain('discarded_call')
      expect(JSON.stringify(trace.getItems())).not.toContain('mutated_after_yield')
      const chunkIds = ['tool-id', 'tool-name', 'tool-args', 'tool-finish', 'answer']
      expect(pluginChunks).toEqual(chunkIds)
      if (mergeMode !== 'default') {
        expect(callbacks.map((item) => item.chunkId)).toEqual(chunkIds)
        expect(callbacks.slice(0, 4).map((item) => item.index)).toEqual([index, index, index, index])
        expect(callbacks.every((item) => item.matchingChoice)).toBe(true)
      }
      engine.dispose()
    },
  )

  it('lets custom callbacks skip both buffered and current fragments', async () => {
    const received: unknown[] = []
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      plugins: silentPlugins,
      onCompletionChunk: ({ choice }) => {
        received.push(choice)
      },
      responseProvider: async function* () {
        yield { choices: [{ index: 0, delta: { tool_calls: [{ index: 0, id: 'call_lookup' }] } }] } as ChatCompletion
        yield {
          choices: [
            {
              index: 0,
              delta: { tool_calls: [{ index: 0, function: { name: 'lookup', arguments: '{}' } }] },
              finish_reason: 'tool_calls',
            },
          ],
        } as ChatCompletion
      },
    })

    await engine.sendMessage('lookup')

    expect(received).toHaveLength(2)
    expect(engine.getState().messages.at(-1)?.tool_calls).toBeUndefined()
    engine.dispose()
  })

  it('stops replaying buffered fragments if a custom callback disposes the engine', async () => {
    let callbacks = 0
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      plugins: silentPlugins,
      onCompletionChunk: () => {
        callbacks += 1
        engine.dispose()
      },
      responseProvider: async function* () {
        yield { choices: [{ index: 0, delta: { role: 'assistant' } }] } as ChatCompletion
        yield { choices: [{ index: 0, delta: { content: 'answer' }, finish_reason: 'stop' }] } as ChatCompletion
      },
    })

    await engine.sendMessage('hello')

    expect(callbacks).toBe(1)
    expect(engine.getState().requestState).toBe('aborted')
    expect(engine.getState().messages.at(-1)?.content).toBe('')
  })

  it.each(['replay', 'runDefault', 'custom-update'])(
    'stops callbacks and message updates after cancellation from %s',
    async (mode) => {
      const trace = createCompletionTraceCollector()
      let callbacks = 0
      let afterRequests = 0
      let streamClosed = false
      let abortTask: Promise<void> | undefined
      const engine = createMessageEngine(createNativeMessageAdapter(), {
        trace,
        plugins: [
          ...silentPlugins,
          {
            onAfterRequest: () => {
              afterRequests += 1
            },
          },
        ],
        onCompletionChunk: ({ updateCurrentMessage }, runDefault) => {
          callbacks += 1
          if (callbacks === 1) {
            abortTask = engine.abort()
            if (mode === 'runDefault') runDefault()
            if (mode === 'custom-update')
              updateCurrentMessage((message) => {
                message.content = 'late update'
              })
          } else {
            runDefault()
          }
        },
        responseProvider: async function* (_body, signal) {
          try {
            if (mode === 'replay') {
              yield { choices: [{ index: 0, delta: { role: 'assistant' } }] } as ChatCompletion
            }
            if (signal.aborted) return
            yield {
              choices: [{ index: 0, delta: { content: 'late answer' }, finish_reason: 'stop' }],
            } as ChatCompletion
          } finally {
            streamClosed = true
          }
        },
      })

      await engine.sendMessage('hello')
      await abortTask

      expect(callbacks).toBe(1)
      expect(afterRequests).toBe(0)
      expect(streamClosed).toBe(true)
      expect(engine.getState().requestState).toBe('aborted')
      expect(engine.getState().messages.at(-1)?.content).toBe('')
      expect(trace.getItems().find((item) => item.type === 'model_request')?.details?.status).toBe('cancelled')
      expect(trace.getItems().some((item) => item.message === 'late answer')).toBe(false)
      engine.dispose()
    },
  )

  it('stops default replay when a message subscriber cancels on a buffered fragment', async () => {
    const trace = createCompletionTraceCollector()
    let afterRequests = 0
    let streamClosed = false
    let abortRequested = false
    let abortTask: Promise<void> | undefined
    const pluginChunks: Array<string | undefined> = []
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: [
        ...silentPlugins,
        {
          onCompletionChunk: ({ chunk }) => {
            pluginChunks.push(chunk.id)
          },
          onAfterRequest: () => {
            afterRequests += 1
          },
        },
      ],
      responseProvider: async function* (_body, signal) {
        try {
          yield { id: 'buffered-role', choices: [{ index: 0, delta: { role: 'assistant' } }] } as ChatCompletion
          if (signal.aborted) return
          yield {
            id: 'answer',
            choices: [{ index: 0, delta: { content: 'late answer' }, finish_reason: 'stop' }],
          } as ChatCompletion
        } finally {
          streamClosed = true
        }
      },
    })
    engine.subscribe('messages', (state) => {
      if (!abortRequested && state.messages.at(-1)?.metadata?.id === 'buffered-role') {
        abortRequested = true
        abortTask = engine.abort()
      }
    })

    await engine.sendMessage('hello')
    await abortTask

    expect(abortRequested).toBe(true)
    expect(afterRequests).toBe(0)
    expect(streamClosed).toBe(true)
    expect(pluginChunks).toEqual(['buffered-role'])
    expect(engine.getState().requestState).toBe('aborted')
    expect(engine.getState().messages.at(-1)?.content).toBe('')
    expect(trace.getItems().find((item) => item.type === 'model_request')?.details?.status).toBe('cancelled')
    expect(trace.getItems().some((item) => item.message === 'late answer')).toBe(false)
    engine.dispose()
  })

  it.each([
    { mode: 'subscriber', index: 0, prefix: '' },
    { mode: 'callback', index: 0, prefix: '' },
    { mode: 'subscriber', index: 2, prefix: 'visible ' },
    { mode: 'callback', index: 2, prefix: 'visible ' },
    { mode: 'custom', index: 2, prefix: 'visible ' },
    { mode: 'dispose', index: 2, prefix: 'visible ' },
    { mode: 'manual', index: 2, prefix: 'visible ' },
  ])('retains committed output when $mode stops choice $index', async ({ mode, index, prefix }) => {
    let timestamp = 1_000
    vi.spyOn(Date, 'now').mockImplementation(() => timestamp)
    const trace = createCompletionTraceCollector({ now: () => timestamp })
    let abortTask: Promise<void> | undefined
    let stopped = false
    let afterRequests = 0
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace: mode === 'manual' ? undefined : trace,
      plugins: [
        ...silentPlugins,
        {
          onAfterRequest: () => {
            afterRequests += 1
          },
        },
        ...(mode === 'manual' ? [createCompletionTracePlugin(trace)] : []),
      ],
      onCompletionChunk:
        mode === 'callback' || mode === 'custom'
          ? ({ choice, updateCurrentMessage, currentMessage }, runDefault) => {
              if (mode === 'custom' && 'delta' in choice && choice.delta) {
                updateCurrentMessage((message) => combineDeltaData(message, choice.delta))
              } else runDefault()
              if (currentMessage.content === 'visible answer') abortTask = engine.abort()
            }
          : undefined,
      responseProvider: async function* (_body, signal) {
        timestamp = 1_100
        yield { model: 'trace-model', choices: [{ index, delta: { role: 'assistant' } }] } as ChatCompletion
        if (prefix) {
          timestamp = 1_200
          yield { choices: [{ index, delta: { content: prefix } }] } as ChatCompletion
        }
        timestamp = 1_300
        yield {
          choices: [{ index, delta: { content: prefix ? 'answer' : 'visible answer' }, finish_reason: null }],
          usage: { completion_tokens: 4 },
        } as unknown as ChatCompletion
        if (signal.aborted) return
        yield { choices: [{ index, delta: { content: ' too late' }, finish_reason: 'stop' }] } as ChatCompletion
      },
    })
    if (mode === 'subscriber' || mode === 'dispose' || mode === 'manual')
      engine.subscribe('messages', (state) => {
        if (!stopped && state.messages.at(-1)?.content === 'visible answer') {
          stopped = true
          if (mode === 'dispose') engine.dispose()
          else abortTask = engine.abort()
        }
      })

    await engine.sendMessage('hello')
    await abortTask

    expect(engine.getState().requestState).toBe('aborted')
    expect(engine.getState().messages.at(-1)?.content).toBe('visible answer')
    expect(afterRequests).toBe(0)
    expect(trace.getItems().filter((item) => item.label === 'assistant')).toEqual([
      expect.objectContaining({ message: 'visible answer', details: expect.objectContaining({ status: 'cancelled' }) }),
    ])
    expect(trace.getItems().find((item) => item.type === 'model_request')).toMatchObject({
      details: {
        status: 'cancelled',
        model: 'trace-model',
        usage: { outputTokens: 4 },
        timing: { ttftMs: prefix ? 200 : 300 },
      },
    })
    engine.dispose()
  })

  it('retains committed output before an asynchronous abort hook finishes', async () => {
    let releaseAbort!: () => void
    const abortBlocked = new Promise<void>((resolve) => {
      releaseAbort = resolve
    })
    let abortTask: Promise<void> | undefined
    const trace = createCompletionTraceCollector()
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: [
        ...silentPlugins,
        {
          onTurnAbort: async () => {
            await abortBlocked
          },
        },
      ],
      onCompletionChunk: (_context, runDefault) => {
        runDefault()
        abortTask = engine.abort()
      },
      responseProvider: async function* () {
        yield { choices: [{ index: 0, delta: { content: 'visible answer' } }] } as ChatCompletion
      },
    })

    try {
      await engine.sendMessage('hello')
      expect(trace.getItems().find((item) => item.label === 'assistant')).toMatchObject({
        message: 'visible answer',
        details: { status: 'cancelled' },
      })
    } finally {
      releaseAbort()
      await abortTask
      engine.dispose()
    }
  })

  it.each([0, 2])('continues an empty length response on choice %i', async (index) => {
    const trace = createCompletionTraceCollector()
    let requestCount = 0
    const finishReasons: Array<string | null | undefined> = []
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: [
        thinkingPlugin({ disabled: true }),
        {
          onAfterRequest: ({ lastChoice }) => {
            finishReasons.push(lastChoice?.finish_reason)
          },
        },
      ],
      responseProvider: async function* () {
        requestCount += 1
        if (requestCount === 1) {
          yield { choices: [{ index, delta: {}, finish_reason: 'length' }] } as ChatCompletion
          yield { choices: [], usage: { completion_tokens: 0 } } as unknown as ChatCompletion
        } else {
          yield { choices: [{ index, delta: { content: 'continued' }, finish_reason: 'stop' }] } as ChatCompletion
        }
      },
    })

    await engine.sendMessage('answer')

    expect(requestCount).toBe(2)
    expect(finishReasons).toEqual(['length', 'stop'])
    expect(engine.getState().messages.at(-1)?.content).toBe('continued')
    expect(trace.getItems().filter((item) => item.type === 'model_request')).toHaveLength(2)
    expect(trace.getItems().some((item) => item.type === 'message' && item.message === 'continued')).toBe(true)
    engine.dispose()
  })

  it.each([
    { laterIndex: 0, expectedIndex: 0, expectedReason: 'stop' },
    { laterIndex: 1, expectedIndex: 2, expectedReason: 'content_filter' },
  ])(
    'passes the empty response fallback to hooks: $expectedIndex',
    async ({ laterIndex, expectedIndex, expectedReason }) => {
      let terminalChoice: unknown
      const engine = createMessageEngine(createNativeMessageAdapter(), {
        plugins: [
          ...silentPlugins,
          {
            onAfterRequest: ({ lastChoice }) => {
              terminalChoice = lastChoice
            },
          },
        ],
        responseProvider: async function* () {
          yield { choices: [{ index: 2, delta: {}, finish_reason: 'content_filter' }] } as ChatCompletion
          yield { choices: [{ index: laterIndex, delta: {}, finish_reason: 'stop' }] } as ChatCompletion
        },
      })

      await engine.sendMessage('answer')

      expect(terminalChoice).toMatchObject({ index: expectedIndex, finish_reason: expectedReason })
      engine.dispose()
    },
  )

  it('traces the sanitized request messages sent to the provider', async () => {
    const trace = createCompletionTraceCollector({ now: () => 1_500 })
    const snapshots: Array<ReturnType<typeof trace.getItems>> = []
    trace.subscribe((items) => snapshots.push(items))
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      requestMessageFields: ['role', 'content'],
      plugins: silentPlugins,
      responseProvider: async () =>
        ({
          id: 'sanitized-request',
          object: 'chat.completion',
          choices: [{ index: 0, message: { role: 'assistant', content: 'done' }, finish_reason: 'stop' }],
        }) as ChatCompletion,
    })

    await engine.send({ role: 'user', content: 'hello', metadata: { internal: true } })

    const request = trace.getItems().find((item) => item.type === 'model_request')
    expect(request?.details?.request).toEqual([{ role: 'user', content: 'hello' }])
    const publishedRequests = snapshots
      .flat()
      .filter((item) => item.type === 'model_request')
      .map((item) => item.details?.request)
      .filter((request) => request !== undefined)
    expect(publishedRequests.length).toBeGreaterThan(0)
    for (const publishedRequest of publishedRequests) {
      expect(publishedRequest).toEqual([{ role: 'user', content: 'hello' }])
    }
    expect(JSON.stringify(snapshots)).not.toContain('internal')
  })

  it('automatically traces tool calls from the tool plugin', async () => {
    let requestCount = 0
    const trace = createCompletionTraceCollector({ now: () => 2_000 })
    const tools = toolPlugin({
      getTools: () => [
        {
          type: 'function',
          function: { name: 'lookup', parameters: { type: 'object', properties: {} } },
        },
      ],
      callTool: async () => 'ok',
    })
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: [...silentPlugins, tools],
      responseProvider: async () => {
        requestCount += 1
        if (requestCount === 1) {
          return {
            id: 'tool-call',
            object: 'chat.completion',
            created: 2,
            choices: [
              {
                index: 0,
                message: {
                  role: 'assistant',
                  content: '',
                  tool_calls: [{ id: 'lookup-1', type: 'function', function: { name: 'lookup', arguments: '{}' } }],
                },
                finish_reason: 'tool_calls',
              },
            ],
          } as ChatCompletion
        }

        return {
          id: 'tool-result',
          object: 'chat.completion',
          created: 2,
          choices: [{ index: 0, message: { role: 'assistant', content: 'done' }, finish_reason: 'stop' }],
        } as ChatCompletion
      },
    })

    await engine.sendMessage('lookup')

    expect(trace.getItems()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'tool_call',
          meta: expect.objectContaining({ toolCallId: 'lookup-1' }),
        }),
        expect.objectContaining({
          type: 'tool_call_output',
          meta: expect.objectContaining({ toolCallId: 'lookup-1' }),
        }),
      ]),
    )
  })

  it('cancels an active trace when the message engine is disposed', async () => {
    let release!: (chunk: ChatCompletion) => void
    let markStarted!: () => void
    const started = new Promise<void>((resolve) => {
      markStarted = resolve
    })
    const trace = createCompletionTraceCollector({ now: () => 3_000 })
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: silentPlugins,
      responseProvider: () =>
        new Promise<ChatCompletion>((resolve) => {
          markStarted()
          release = resolve
        }),
    })

    const send = engine.sendMessage('dispose me')
    await started
    engine.dispose()
    release({
      id: 'late-completion',
      object: 'chat.completion',
      choices: [{ index: 0, message: { role: 'assistant', content: 'late' }, finish_reason: 'stop' }],
    })
    await send

    expect(trace.getItems().find((item) => item.type === 'model_request')).toMatchObject({
      details: { status: 'cancelled' },
    })
  })

  it('settles cancellation before releasing turn state when an earlier abort hook is async', async () => {
    let markStarted!: () => void
    const started = new Promise<void>((resolve) => {
      markStarted = resolve
    })
    let markAbortHookStarted!: () => void
    const abortHookStarted = new Promise<void>((resolve) => {
      markAbortHookStarted = resolve
    })
    let releaseAbortHook!: () => void
    const abortHookBlocked = new Promise<void>((resolve) => {
      releaseAbortHook = resolve
    })
    const trace = createCompletionTraceCollector({ now: () => 3_250 })
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: [
        ...silentPlugins,
        {
          onTurnAbort: async () => {
            markAbortHookStarted()
            await abortHookBlocked
          },
        },
      ],
      responseProvider: (_request, signal) =>
        new Promise<ChatCompletion>((_resolve, reject) => {
          signal.addEventListener(
            'abort',
            () => {
              const error = new Error('provider aborted')
              error.name = 'AbortError'
              reject(error)
            },
            { once: true },
          )
          markStarted()
        }),
    })

    const send = engine.sendMessage('abort race')
    await started
    const abort = engine.abort()
    await abortHookStarted
    await send

    expect(trace.getItems().find((item) => item.type === 'model_request')).toMatchObject({
      details: { status: 'cancelled' },
    })

    releaseAbortHook()
    await abort
  })

  it('flushes tool calls from the live turn when disposed before tool preparation completes', async () => {
    let markPreparationStarted!: () => void
    const preparationStarted = new Promise<void>((resolve) => {
      markPreparationStarted = resolve
    })
    let releasePreparation!: () => void
    const preparationBlocked = new Promise<void>((resolve) => {
      releasePreparation = resolve
    })
    const trace = createCompletionTraceCollector({ now: () => 3_500 })
    const tools = toolPlugin({
      getTools: () => [
        {
          type: 'function',
          function: { name: 'lookup', parameters: { type: 'object', properties: {} } },
        },
      ],
      beforeCallTools: async () => {
        markPreparationStarted()
        await preparationBlocked
      },
      callTool: async () => 'unreachable',
    })
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: [...silentPlugins, tools],
      responseProvider: async () =>
        ({
          id: 'dispose-during-tool-preparation',
          object: 'chat.completion',
          created: 3,
          choices: [
            {
              index: 0,
              message: {
                role: 'assistant',
                content: '',
                tool_calls: [
                  { id: 'lookup-disposed', type: 'function', function: { name: 'lookup', arguments: '{}' } },
                ],
              },
              finish_reason: 'tool_calls',
            },
          ],
        }) as ChatCompletion,
    })

    const send = engine.sendMessage('lookup')
    await preparationStarted
    engine.dispose()
    releasePreparation()
    await send

    expect(trace.getItems()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'tool_call_output',
          meta: expect.objectContaining({ toolCallId: 'lookup-disposed' }),
          details: expect.objectContaining({ status: 'cancelled' }),
        }),
      ]),
    )
  })

  it('records a failed tool result when tool preparation throws', async () => {
    const trace = createCompletionTraceCollector({ now: () => 4_000 })
    const events: TraceEvent[] = []
    const error = new Error('tool preparation failed')
    const tools = toolPlugin({
      getTools: () => [
        {
          type: 'function',
          function: { name: 'lookup', parameters: { type: 'object', properties: {} } },
        },
      ],
      beforeCallTools: async () => {
        throw error
      },
      callTool: async () => 'unreachable',
    })
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace: {
        record(event) {
          events.push(event)
          trace.record(event)
        },
      },
      plugins: [...silentPlugins, tools],
      responseProvider: async () =>
        ({
          id: 'tool-preparation-failure',
          object: 'chat.completion',
          choices: [
            {
              index: 0,
              message: {
                role: 'assistant',
                content: '',
                tool_calls: [{ id: 'lookup-failed', type: 'function', function: { name: 'lookup', arguments: '{}' } }],
              },
              finish_reason: 'tool_calls',
            },
          ],
        }) as ChatCompletion,
    })

    await expect(engine.sendMessage('lookup')).rejects.toBe(error)

    expect(trace.getItems()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'tool_call_output',
          meta: expect.objectContaining({ toolCallId: 'lookup-failed' }),
          details: expect.objectContaining({ status: 'error', error }),
        }),
      ]),
    )
    expect(events.some((event) => event.type === 'tool.started')).toBe(false)
    expect(events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'tool.preparation.ended',
          toolCallId: 'lookup-failed',
          status: 'failed',
          error,
        }),
      ]),
    )
  })

  it('isolates reused tool call ids across requests in one turn', async () => {
    let requestCount = 0
    let toolPreparationCount = 0
    const trace = createCompletionTraceCollector({ now: () => 5_000 })
    const error = new Error('second tool preparation failed')
    const tools = toolPlugin({
      getTools: () => [
        {
          type: 'function',
          function: { name: 'lookup', parameters: { type: 'object', properties: {} } },
        },
      ],
      beforeCallTools: async () => {
        toolPreparationCount += 1
        if (toolPreparationCount === 2) throw error
      },
      callTool: async () => 'ok',
    })
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: [...silentPlugins, tools],
      responseProvider: async () => {
        requestCount += 1
        return {
          id: `reused-${requestCount}`,
          object: 'chat.completion',
          choices: [
            {
              index: 0,
              message: {
                role: 'assistant',
                content: '',
                tool_calls: [{ id: 'reused-id', type: 'function', function: { name: 'lookup', arguments: '{}' } }],
              },
              finish_reason: 'tool_calls',
            },
          ],
        } as ChatCompletion
      },
    })

    await expect(engine.sendMessage('lookup twice')).rejects.toBe(error)

    const outputs = trace
      .getItems()
      .filter((item) => item.type === 'tool_call_output' && item.meta?.toolCallId === 'reused-id')
    expect(outputs).toHaveLength(2)
    expect(outputs.map((item) => item.details?.status)).toEqual(['success', 'error'])
  })
})
