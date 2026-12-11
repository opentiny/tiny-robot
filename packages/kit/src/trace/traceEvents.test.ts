import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChatCompletionWithUsage, ChatMessage } from '../message/types'
import { createNativeMessageAdapter } from '../message/adapters/native'
import { createMessageEngine } from '../message/core/engine'
import { lengthPlugin, thinkingPlugin, toolPlugin, TOOL_RESUME_COMMAND, TOOL_REJECT_COMMAND } from '../message/plugins'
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

  it('does not reopen a tool when a message subscriber aborts while its trace metadata is saved', async () => {
    const collector = createCompletionTraceCollector()
    const events: TraceEvent[] = []
    const callTool = vi.fn(() => 'result')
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
          shouldPauseToolCall: () => true,
          callTool,
        }),
      ],
      responseProvider: async () => ({
        ...completion('approval required'),
        choices: [
          {
            index: 0,
            finish_reason: 'tool_calls',
            logprobs: null,
            message: {
              role: 'assistant',
              content: 'approval required',
              refusal: null,
              tool_calls: [{ id: 'approval', type: 'function', function: { name: 'lookup', arguments: '{}' } }],
            },
          },
        ],
      }),
    })
    let abortTask: Promise<void> | undefined
    let abortRequested = false
    const unsubscribe = engine.subscribe('messages', (state) => {
      if (!abortRequested && state.messages.some((message) => message.metadata?.__tiny_robot_trace)) {
        abortRequested = true
        abortTask = engine.abort()
      }
    })
    try {
      await engine.sendMessage('lookup')
      await abortTask
      expect(abortRequested).toBe(true)
      expect(engine.getState().requestState).toBe('aborted')
      expect(callTool).not.toHaveBeenCalled()
      const calls = collector.getItems().filter((item) => item.type === 'tool_call')
      expect(calls).toHaveLength(1)
      expect(calls[0].details?.status).toBe('cancelled')
      const terminalIndex = events.findIndex((event) => event.type === 'tool.ended')
      expect(terminalIndex).toBeGreaterThan(-1)
      expect(events.slice(terminalIndex + 1).some((event) => event.type === 'tool.pending')).toBe(false)
      collector.clearHistory()
      expect(collector.getItems()).toEqual([])
    } finally {
      unsubscribe()
      engine.dispose()
    }
  })

  it('restores the matching tool message when requests in one turn reuse a tool call ID', async () => {
    const values = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    })
    const collector = createCompletionTraceCollector()
    const events: TraceEvent[] = []
    const trace: TraceSink = {
      record(event) {
        events.push(event)
        collector.record(event)
      },
    }
    let toolRound = 0
    const createEngine = (initialMessages: ChatMessage[] = []) =>
      createMessageEngine(createNativeMessageAdapter(), {
        initialMessages,
        trace,
        plugins: [
          ...silentPlugins(),
          toolPlugin({
            getTools: () => [{ type: 'function', function: { name: 'lookup' } }],
            shouldPauseToolCall: () => ++toolRound > 1,
            callTool: () => 'result',
          }),
        ],
        responseProvider: async () => ({
          ...completion('lookup'),
          choices: [
            {
              index: 0,
              finish_reason: 'tool_calls',
              logprobs: null,
              message: {
                role: 'assistant',
                content: 'lookup',
                refusal: null,
                tool_calls: [{ id: 'reused', type: 'function', function: { name: 'lookup', arguments: '{}' } }],
              },
            },
          ],
        }),
      })
    const engines: ReturnType<typeof createMessageEngine>[] = []
    try {
      const first = createEngine()
      engines.push(first)
      await first.sendMessage('lookup twice')
      expect(first.getState().requestState).toBe('paused')
      const pending = events.find((event) => event.type === 'tool.pending')!
      const completedCall = collector
        .getItems()
        .find((item) => item.type === 'tool_call' && item.details?.status === 'success')!
      expect(completedCall).toBeDefined()
      const restored = createEngine(JSON.parse(JSON.stringify(first.getState().messages)))
      engines.push(restored)
      expect(events.filter((event) => event.type === 'tool.pending').at(-1)?.requestId).toBe(pending.requestId)
      await restored.abort()
      expect(events.filter((event) => event.type === 'tool.ended').at(-1)?.requestId).toBe(pending.requestId)
      const calls = collector.getItems().filter((item) => item.type === 'tool_call')
      expect(calls).toHaveLength(2)
      expect(calls.find((item) => item.id === completedCall.id)).toEqual(completedCall)
      expect(calls.find((item) => item.meta?.traceRequestId === pending.requestId)?.details?.status).toBe('cancelled')
      collector.clearHistory()
      expect(collector.getItems()).toEqual([])
    } finally {
      for (const engine of engines.reverse()) engine.dispose()
      vi.unstubAllGlobals()
    }
  })

  it('clears shared trace history when restored tool execution is aborted before the next request', async () => {
    const values = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    })
    const trace = createCompletionTraceCollector()
    const events: TraceEvent[] = []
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
        trace: {
          record(event) {
            events.push(event)
            trace.record(event)
          },
        },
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
      expect(events.filter((event) => event.type === 'tool.ended')).toHaveLength(1)
      expect(trace.getItems().find((item) => item.type === 'tool_call_output')?.details?.status).toBe('cancelled')
      trace.clearHistory()
      expect(trace.getItems()).toEqual([])
    } finally {
      for (const engine of engines) engine.dispose()
      vi.unstubAllGlobals()
    }
  })

  it('emits one terminal event with partial output when a streaming tool is aborted', async () => {
    const events: TraceEvent[] = []
    const collector = createCompletionTraceCollector()
    let markReady!: () => void
    const ready = new Promise<void>((resolve) => {
      markReady = resolve
    })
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
          callTool: async function* (_call, { abortSignal }) {
            yield 'partial result'
            markReady()
            await new Promise<void>((resolve) => abortSignal.addEventListener('abort', () => resolve(), { once: true }))
          },
        }),
      ],
      responseProvider: async () => ({
        ...completion('lookup'),
        choices: [
          {
            index: 0,
            finish_reason: 'tool_calls',
            logprobs: null,
            message: {
              role: 'assistant',
              content: 'lookup',
              refusal: null,
              tool_calls: [{ id: 'streamed', type: 'function', function: { name: 'lookup', arguments: '{}' } }],
            },
          },
        ],
      }),
    })
    try {
      const send = engine.sendMessage('lookup')
      await ready
      await engine.abort()
      await send
      expect(events.filter((event) => event.type === 'tool.ended')).toMatchObject([
        { toolCallId: 'streamed', status: 'cancelled', output: 'partial result' },
      ])
      expect(collector.getItems().find((item) => item.type === 'tool_call_output')?.details).toMatchObject({
        status: 'cancelled',
        output: 'partial result',
      })
      collector.clearHistory()
      expect(collector.getItems()).toEqual([])
    } finally {
      engine.dispose()
    }
  })

  it('isolates another active turn from a cancelled turn and its late tool result', async () => {
    const collector = createCompletionTraceCollector()
    const events: TraceEvent[] = []
    const trace: TraceSink = {
      record(event) {
        events.push(event)
        collector.record(event)
      },
    }
    let markToolStarted!: () => void
    const toolStarted = new Promise<void>((resolve) => {
      markToolStarted = resolve
    })
    let finishTool!: (value: string) => void
    const toolResult = new Promise<string>((resolve) => {
      finishTool = resolve
    })
    let markToolFinished!: () => void
    const toolFinished = new Promise<void>((resolve) => {
      markToolFinished = resolve
    })
    let markStreamStarted!: () => void
    const streamStarted = new Promise<void>((resolve) => {
      markStreamStarted = resolve
    })
    let finishStream!: () => void
    const streamDone = new Promise<void>((resolve) => {
      finishStream = resolve
    })
    const first = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: [
        ...silentPlugins(),
        toolPlugin({
          getTools: () => [{ type: 'function', function: { name: 'lookup' } }],
          callTool: () => {
            markToolStarted()
            return toolResult
          },
          onToolCallEnd: () => {
            markToolFinished()
          },
        }),
      ],
      responseProvider: async () => ({
        ...completion('lookup'),
        choices: [
          {
            index: 0,
            finish_reason: 'tool_calls',
            logprobs: null,
            message: {
              role: 'assistant',
              content: 'lookup',
              refusal: null,
              tool_calls: [{ id: 'late', type: 'function', function: { name: 'lookup', arguments: '{}' } }],
            },
          },
        ],
      }),
    })
    const second = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      plugins: silentPlugins(),
      responseProvider: async function* () {
        yield { choices: [{ index: 0, delta: { content: 'fresh' } }] }
        markStreamStarted()
        await streamDone
        yield { choices: [{ index: 0, delta: { content: ' answer' }, finish_reason: 'stop' }] }
      },
    })
    try {
      const firstSend = first.sendMessage('lookup')
      await toolStarted
      const secondSend = second.sendMessage('answer')
      await streamStarted
      await first.abort()
      await firstSend
      collector.clearHistory()
      const retained = collector.getItems()
      expect(retained.some((item) => item.message === 'fresh')).toBe(true)
      expect(retained.some((item) => item.meta?.toolCallId === 'late')).toBe(false)
      const eventCount = events.length
      finishTool('late result')
      await toolFinished
      expect(events).toHaveLength(eventCount)
      expect(collector.getItems()).toBe(retained)
      finishStream()
      await secondSend
      expect(second.getState().requestState).toBe('completed')
      expect(collector.getItems().filter((item) => item.type === 'model_request')).toHaveLength(1)
      expect(collector.getItems().some((item) => item.message === 'fresh answer')).toBe(true)
      collector.clearHistory()
      expect(collector.getItems()).toEqual([])
    } finally {
      finishTool('cleanup')
      finishStream()
      first.dispose()
      second.dispose()
    }
  })

  it.each([
    { action: 'resume', shared: true },
    { action: 'reject', shared: true },
    { action: 'abort', shared: true },
    { action: 'resume', shared: false },
    { action: 'reject', shared: false },
    { action: 'abort', shared: false },
  ] as const)(
    'keeps one terminal tool call after restored $action (shared trace: $shared)',
    async ({ action, shared }) => {
      const values = new Map<string, string>()
      vi.stubGlobal('localStorage', {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
      })
      const events: TraceEvent[] = []
      let collector = createCompletionTraceCollector()
      const createTrace = (target: typeof collector): TraceSink => ({
        record(event) {
          events.push(event)
          target.record(event)
        },
      })
      let trace = createTrace(collector)
      const callTool = vi.fn(() => 'result')
      const responseProvider = vi.fn(async (body: { messages: readonly { role: string }[] }) =>
        body.messages.some((message) => message.role === 'tool')
          ? completion('done')
          : {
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
                    tool_calls: [
                      { id: 'approval', type: 'function' as const, function: { name: 'lookup', arguments: '{}' } },
                    ],
                  },
                },
              ],
            },
      )
      const engines: ReturnType<typeof createMessageEngine>[] = []
      const createEngine = (initialMessages: ChatMessage[] = []) => {
        const engine = createMessageEngine(createNativeMessageAdapter(), {
          initialMessages,
          trace,
          responseProvider,
          plugins: [
            ...silentPlugins(),
            toolPlugin({
              getTools: () => [{ type: 'function', function: { name: 'lookup' } }],
              shouldPauseToolCall: () => true,
              callTool,
            }),
          ],
        })
        engines.push(engine)
        return engine
      }
      try {
        const first = createEngine()
        await first.sendMessage('lookup')
        const pending = events.find((event) => event.type === 'tool.pending')!
        const messages = JSON.parse(JSON.stringify(first.getState().messages)) as ChatMessage[]
        if (!shared) {
          collector = createCompletionTraceCollector()
          trace = createTrace(collector)
        }
        const superseded = [first]
        if (action === 'resume') superseded.push(createEngine(messages))
        const restored = createEngine(messages)
        expect(restored.getState().requestState).toBe('paused')
        const pendingEvents = events.filter((event) => event.type === 'tool.pending')
        expect(pendingEvents).toHaveLength(shared ? 1 : 2)
        expect(pendingEvents[0]).not.toHaveProperty('restored')
        if (!shared) expect(pendingEvents[1]).toMatchObject({ ...pending, restored: true })
        if (shared && action === 'reject') {
          const eventCount = events.length
          first.dispose()
          expect(events).toHaveLength(eventCount)
        }
        if (action === 'abort') await restored.abort()
        else
          await restored.dispatchCommand(action === 'resume' ? TOOL_RESUME_COMMAND : TOOL_REJECT_COMMAND, {
            toolCallId: 'approval',
          })
        expect(restored.getState().requestState).toBe(action === 'abort' ? 'aborted' : 'completed')
        expect(callTool).toHaveBeenCalledTimes(action === 'resume' ? 1 : 0)
        expect(events.filter((event) => event.type === 'tool.ended')).toMatchObject([
          { requestId: pending.requestId, turnId: pending.turnId, toolCallId: 'approval' },
        ])
        if (action === 'resume')
          expect(events.find((event) => event.type === 'tool.started')?.requestId).toBe(pending.requestId)
        else expect(events.some((event) => event.type === 'tool.started')).toBe(false)
        expect(events.some((event) => event.type === 'turn.resumed')).toBe(action !== 'abort')
        expect(events.filter((event) => event.type === 'turn.ended')).toHaveLength(1)
        const calls = collector.getItems().filter((item) => item.type === 'tool_call')
        expect(calls).toHaveLength(1)
        expect(calls[0]).toMatchObject({
          meta: { traceRequestId: pending.requestId },
          details: { status: action === 'resume' ? 'success' : 'cancelled' },
        })
        const requests = events.filter((event) => event.type === 'request.started')
        expect(requests).toHaveLength(action === 'abort' ? 1 : 2)
        expect(new Set(requests.map((event) => event.requestId)).size).toBe(requests.length)
        if (shared) {
          const eventCount = events.length
          for (const engine of superseded) engine.dispose()
          expect(events).toHaveLength(eventCount)
          expect(collector.getItems().filter((item) => item.type === 'tool_call')).toEqual(calls)
        }
        collector.clearHistory()
        expect(collector.getItems()).toEqual([])
      } finally {
        for (const engine of engines.reverse()) engine.dispose()
        vi.unstubAllGlobals()
      }
    },
  )
})
