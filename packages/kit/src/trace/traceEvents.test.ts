import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChatCompletionWithUsage, ChatMessage } from '../message/types'
import { createNativeMessageAdapter } from '../message/adapters/native'
import { createMessageEngine } from '../message/core/engine'
import { lengthPlugin, thinkingPlugin, toolPlugin, TOOL_RESUME_COMMAND } from '../message/plugins'
import { useMessage } from '../vue/message/useMessage'
import type { ChatCompletion } from '../vue/message/types'
import { createCompletionTraceCollector } from './completionTraceCollector'
import type { TraceEvent, TraceSink } from './completionTraceTypes'

const silentPlugins = () => [thinkingPlugin({ disabled: true }), lengthPlugin({ disabled: true })]
const completion = (content: string): ChatCompletionWithUsage => ({
  id: 'answer',
  object: 'chat.completion',
  created: 1,
  model: 'mock',
  choices: [
    { index: 0, message: { role: 'assistant', content, refusal: null }, finish_reason: 'stop', logprobs: null },
  ],
})

describe('runtime trace events', () => {
  afterEach(() => vi.restoreAllMocks())

  it('produces correlated request events and runtime timing independently of the collector clock', async () => {
    let now = 1_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const events: TraceEvent[] = []
    const collector = createCompletionTraceCollector({ now: () => 99_999 })
    const trace: TraceSink = {
      record(event) {
        events.push(event)
        collector.record(event)
      },
    }
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: silentPlugins(),
      responseProvider: async function* () {
        now = 1_100
        yield {
          id: 'stream',
          object: 'chat.completion.chunk',
          created: 1,
          model: 'mock',
          choices: [{ index: 0, delta: { role: 'assistant' }, finish_reason: null }],
        }
        now = 1_300
        yield {
          id: 'stream',
          object: 'chat.completion.chunk',
          created: 1,
          model: 'mock',
          choices: [{ index: 0, delta: { content: 'answer' }, finish_reason: 'stop' }],
        }
        now = 1_400
      },
    })
    await engine.sendMessage('question')
    const end = events.find((event) => event.type === 'request.ended')
    expect(end).toMatchObject({
      status: 'success',
      startedAt: 1_000,
      completedAt: 1_400,
      durationMs: 400,
      firstTokenAt: 1_300,
    })
    expect(events.filter((event) => event.type === 'request.ended')).toHaveLength(1)
    expect(new Set(events.map((event) => event.turnId)).size).toBe(1)
    expect(new Set(events.map((event) => event.requestId)).size).toBe(1)
    expect(collector.getItems().find((item) => item.type === 'model_request')).toMatchObject({
      startTime: 1_000,
      endTime: 1_400,
      details: { timing: { ttftMs: 300, totalMs: 400 } },
    })
    engine.dispose()
  })

  it('accepts a record-only sink through the Vue API', async () => {
    const events: TraceEvent[] = []
    const engine = useMessage({
      trace: {
        record(event) {
          events.push(event)
        },
      },
      responseProvider: async () => completion('done') as unknown as ChatCompletion,
    })
    await engine.sendMessage('question')
    expect(events.some((event) => event.type === 'request.ended' && event.status === 'success')).toBe(true)
    expect(engine.messages.value.at(-1)?.content).toBe('done')
    engine.dispose()
  })

  it('keeps explicit collector choice timing separate from the engine-selected choice', async () => {
    let now = 1_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const trace = createCompletionTraceCollector({ choiceIndex: 2, now: () => 99_999 })
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: silentPlugins(),
      responseProvider: async function* () {
        now = 1_100
        yield {
          id: 'stream',
          object: 'chat.completion.chunk',
          created: 1,
          model: 'mock',
          choices: [{ index: 0, delta: { content: 'engine answer' }, finish_reason: 'stop' }],
        }
        now = 1_200
        yield {
          id: 'stream',
          object: 'chat.completion.chunk',
          created: 1,
          model: 'mock',
          choices: [{ index: 2, delta: { content: 'trace answer' }, finish_reason: 'stop' }],
        }
      },
    })
    await engine.sendMessage('question')
    expect(engine.getState().messages.at(-1)?.content).toBe('engine answer')
    expect(trace.getItems().some((item) => item.message === 'trace answer')).toBe(true)
    expect(trace.getItems().find((item) => item.type === 'model_request')).toMatchObject({
      details: { timing: { ttftMs: 200 } },
    })
    engine.dispose()
  })

  it.each(['sync', 'async'] as const)(
    'isolates %s sink failures and mutation from requests and tools',
    async (mode) => {
      let requests = 0
      let calls = 0
      const engine = createMessageEngine(createNativeMessageAdapter(), {
        trace: {
          record(event) {
            if (event.type === 'request.prepared') {
              ;(event.request.messages[0] as { content: unknown }).content = 'modified'
            }
            if (mode === 'async') return Promise.reject(new Error('sink failed'))
            throw new Error('sink failed')
          },
        },
        plugins: [
          ...silentPlugins(),
          toolPlugin({
            getTools: () => [{ type: 'function', function: { name: 'lookup' } }],
            callTool: () => {
              calls++
              return 'result'
            },
          }),
        ],
        responseProvider: async (body) => {
          expect(body.messages[0].content).toBe('question')
          if (requests++ > 0) return completion('done')
          return {
            ...completion(''),
            choices: [
              {
                index: 0,
                finish_reason: 'tool_calls',
                logprobs: null,
                message: {
                  role: 'assistant',
                  content: '',
                  refusal: null,
                  tool_calls: [{ id: 'lookup', type: 'function', function: { name: 'lookup', arguments: '{}' } }],
                },
              },
            ],
          }
        },
      })
      await engine.sendMessage('question')
      expect(engine.getState().requestState).toBe('completed')
      expect(engine.getState().messages.at(-1)?.content).toBe('done')
      expect(calls).toBe(1)
      engine.dispose()
    },
  )

  it('retains paused turns and their request history until approval finishes', async () => {
    const collector = createCompletionTraceCollector()
    collector.start({ requestId: 'old' })
    collector.pushChunk(completion('old'))
    collector.complete()
    let requests = 0
    const events: TraceEvent[] = []
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace: {
        record(event) {
          events.push(event)
          collector.record(event)
        },
      },
      plugins: [
        ...silentPlugins(),
        toolPlugin({
          getTools: () => [{ type: 'function', function: { name: 'lookup' } }],
          callTool: () => 'result',
          shouldPauseToolCall: () => true,
        }),
      ],
      responseProvider: async () =>
        requests++ > 0
          ? completion('done')
          : {
              ...completion(''),
              choices: [
                {
                  index: 0,
                  finish_reason: 'tool_calls',
                  logprobs: null,
                  message: {
                    role: 'assistant',
                    content: '',
                    refusal: null,
                    tool_calls: [{ id: 'approval', type: 'function', function: { name: 'lookup', arguments: '{}' } }],
                  },
                },
              ],
            },
    })
    await engine.sendMessage('lookup')
    expect(engine.getState().requestState).toBe('paused')
    const firstRequest = collector
      .getItems()
      .find((item) => item.type === 'model_request' && item.meta?.traceRequestId !== 'old')!
    collector.clearHistory()
    expect(collector.getItems().some((item) => item.message === 'old')).toBe(false)
    const retained = collector.getItems().find((item) => item.id === firstRequest.id)
    expect(retained).toEqual(firstRequest)
    expect(collector.getItems().some((item) => item.details?.status === 'pending')).toBe(true)
    await engine.dispatchCommand(TOOL_RESUME_COMMAND, { toolCallId: 'approval' })
    expect(collector.getItems().filter((item) => item.type === 'model_request')).toHaveLength(2)
    expect(events.filter((event) => event.type === 'tool.ended')).toMatchObject([
      { toolCallId: 'approval', status: 'success', durationMs: expect.any(Number) },
    ])
    collector.clearHistory()
    expect(collector.getItems()).toEqual([])
    engine.dispose()
  })

  it('clears shared trace history when restored tool execution is aborted before the next request', async () => {
    const values = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    })
    const trace = createCompletionTraceCollector()
    const responseProvider = vi.fn(async () => ({
      ...completion('approval required'),
      choices: [
        {
          index: 0,
          finish_reason: 'tool_calls' as const,
          logprobs: null,
          message: {
            role: 'assistant' as const,
            content: 'approval required',
            refusal: null,
            tool_calls: [{ id: 'approval', type: 'function' as const, function: { name: 'lookup', arguments: '{}' } }],
          },
        },
      ],
    }))
    let markStarted!: () => void
    const started = new Promise<void>((resolve) => {
      markStarted = resolve
    })
    const engines: ReturnType<typeof createMessageEngine>[] = []
    const createEngine = (initialMessages: ChatMessage[] = []) => {
      const engine = createMessageEngine(createNativeMessageAdapter(), {
        initialMessages,
        trace,
        plugins: [
          ...silentPlugins(),
          toolPlugin({
            getTools: () => [{ type: 'function', function: { name: 'lookup' } }],
            shouldPauseToolCall: () => true,
            callTool: (_toolCall, { abortSignal }) => {
              markStarted()
              return new Promise<string>((resolve) => {
                abortSignal.addEventListener('abort', () => resolve('cancelled'), { once: true })
              })
            },
          }),
        ],
        responseProvider,
      })
      engines.push(engine)
      return engine
    }
    try {
      const first = createEngine()
      await first.sendMessage('lookup')
      const restored = createEngine(JSON.parse(JSON.stringify(first.getState().messages)))
      const resume = restored.dispatchCommand(TOOL_RESUME_COMMAND, { toolCallId: 'approval' })
      await started
      await restored.abort()
      await resume

      expect(restored.getState().requestState).toBe('aborted')
      expect(responseProvider).toHaveBeenCalledOnce()
      expect(trace.getItems().find((item) => item.type === 'tool_call_output')?.details?.status).toBe('cancelled')
      trace.clearHistory()
      expect(trace.getItems()).toEqual([])
    } finally {
      for (const engine of engines) engine.dispose()
      vi.unstubAllGlobals()
    }
  })
})
