import { effectScope } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { ChatMessage } from '../../types'
import type { ChatCompletion, MessageRequestBody, ResponseProvider } from './types'
import { useMessage } from './useMessage'

const completion = (content: string): ChatCompletion => ({
  id: `completion-${content}`,
  object: 'chat.completion',
  created: 1,
  model: 'mock',
  system_fingerprint: null,
  choices: [
    {
      index: 0,
      message: { role: 'assistant', content },
      delta: undefined,
      logprobs: null,
      finish_reason: 'stop',
    },
  ],
})

describe('useMessage lifecycle', () => {
  it('isolates prepared request snapshots through the Vue bridge', async () => {
    let observed: unknown
    let provided: unknown
    const engine = useMessage({
      responseProvider: async (request) => {
        provided = request
        return completion('done')
      },
      plugins: [
        {
          onBeforeRequest({ requestBody }) {
            requestBody.model = 'original'
          },
          onRequestPrepared({ requestBody }) {
            const writable = requestBody as unknown as MessageRequestBody
            writable.model = 'modified'
            writable.messages[0].content = 'modified'
          },
        },
        {
          onRequestPrepared({ requestBody }) {
            observed = requestBody
          },
        },
      ],
    })
    await engine.sendMessage('original')
    expect(observed).toMatchObject({ model: 'original', messages: [{ content: 'original' }] })
    expect(provided).toMatchObject({ model: 'original', messages: [{ content: 'original' }] })
    expect(observed).not.toBe(provided)
    engine.dispose()
  })

  it('catches asynchronous cleanup failures from Vue tool plugins', async () => {
    const { toolPlugin } = await import('./plugins/toolPlugin')
    const error = new Error('Vue tool cleanup failed')
    const report = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const engine = useMessage({
        responseProvider: async () => completion('done'),
        plugins: [
          toolPlugin({
            getTools: () => [],
            callTool: () => '',
            async onDispose() {
              throw error
            },
          }),
        ],
      })
      engine.dispose()
      await Promise.resolve()
      expect(report).toHaveBeenCalledWith(expect.stringContaining('Error in onDispose'), error)
    } finally {
      report.mockRestore()
    }
  })
  it('stores usage from a final chunk without choices', async () => {
    const responseProvider: ResponseProvider = async function* () {
      yield completion('answer')
      yield {
        ...completion(''),
        choices: [],
        usage: { prompt_tokens: 12, completion_tokens: 7, total_tokens: 19 },
      }
    }
    const engine = useMessage({ responseProvider })

    await engine.sendMessage('question')

    expect(engine.messages.value.at(-1)?.metadata?.usage).toEqual({
      prompt_tokens: 12,
      completion_tokens: 7,
      total_tokens: 19,
    })
  })

  it('disposes the engine automatically with its Vue effect scope', () => {
    let disposeCount = 0
    const scope = effectScope()

    scope.run(() => {
      useMessage({
        responseProvider: async () => completion('unused'),
        plugins: [
          {
            onDispose: () => {
              disposeCount++
            },
          },
        ],
      })
    })

    scope.stop()
    expect(disposeCount).toBe(1)
  })

  it('exposes reactive lifecycle context and plugin-produced messages to consumers', async () => {
    let requestBody: MessageRequestBody | undefined
    let turnId: string | null = null
    let requestTurnId: string | null = null
    let turnStartedWith: string | undefined
    let initializedWith: string | undefined
    let turnEndedAs: string | undefined
    let finalizedAs: string | undefined
    const responseProvider: ResponseProvider = async (body) => {
      requestBody = structuredClone(body)
      return completion('answer')
    }
    const engine = useMessage({
      responseProvider,
      plugins: [
        {
          name: 'lifecycle',
          onInit: ({ initialMessages }) => {
            initializedWith = initialMessages[0]?.content
          },
          onTurnStart: (context) => {
            turnId = context.turnId
            turnStartedWith = context.currentTurn[0]?.content
            context.setCustomContext({ traceId: 'trace-1' })
          },
          onBeforeRequest: (context) => {
            requestTurnId = context.turnId
            context.requestBody.traceId = context.customContext.traceId
          },
          onCompletionChunk: ({ currentMessage }) => {
            currentMessage.metadata = { observedByPlugin: true }
          },
          onAfterRequest: ({ appendMessage }) => {
            appendMessage({ role: 'system', content: 'audit complete' })
          },
          onTurnEnd: (context) => {
            turnEndedAs = context.requestState
          },
          onFinally: (context) => {
            finalizedAs = context.requestState
          },
        },
      ],
    })

    await engine.sendMessage('question')

    expect(turnId).not.toBeNull()
    expect(requestTurnId).toBe(turnId)
    expect(initializedWith).toBeUndefined()
    expect(turnStartedWith).toBe('question')
    expect(requestBody).toMatchObject({
      traceId: 'trace-1',
      messages: [{ role: 'user', content: 'question' }],
    })
    expect(engine.messages.value).toMatchObject([
      { role: 'user', content: 'question' },
      { role: 'assistant', content: 'answer', metadata: { observedByPlugin: true } },
      { role: 'system', content: 'audit complete' },
    ])
    expect(turnEndedAs).toBe('completed')
    expect(finalizedAs).toBe('completed')
  })

  it('evaluates reactive disabled predicates for each turn', async () => {
    let disabled = true
    const bodies: MessageRequestBody[] = []
    const engine = useMessage({
      responseProvider: async (body) => {
        bodies.push(structuredClone(body))
        return completion('ok')
      },
      plugins: [
        {
          disabled: () => disabled,
          onBeforeRequest: ({ requestBody }) => {
            requestBody.pluginEnabled = true
          },
        },
      ],
    })

    await engine.sendMessage('first')
    disabled = false
    await engine.sendMessage('second')

    expect(bodies.map((body) => body.pluginEnabled)).toEqual([undefined, true])
  })

  it('runs generic plugin commands and exposes appended messages', async () => {
    const engine = useMessage({
      responseProvider: async () => completion('unused'),
      plugins: [
        {
          commands: {
            append: (payload, { appendMessage }) => {
              appendMessage({ role: 'system', content: String(payload) })
              return 'appended'
            },
          },
        },
      ],
    })

    await expect(engine.dispatchCommand('append', 'manual context')).resolves.toBe('appended')
    expect(engine.messages.value).toEqual([{ role: 'system', content: 'manual context' }])
  })

  it('lets the global completion hook replace default streaming merge behavior', async () => {
    const responseProvider: ResponseProvider = async function* () {
      yield {
        ...completion(''),
        choices: [
          {
            index: 0,
            message: undefined,
            delta: { role: 'assistant', content: 'one' },
            logprobs: null,
            finish_reason: null,
          },
        ],
      }
      yield {
        ...completion(''),
        choices: [
          {
            index: 0,
            message: undefined,
            delta: { content: 'two' },
            logprobs: null,
            finish_reason: 'stop',
          },
        ],
      }
    }
    const engine = useMessage({
      responseProvider,
      onCompletionChunk: ({ choice, currentMessage }) => {
        const content = choice.delta?.content ?? ''
        currentMessage.content += `[${content}]`
      },
    })

    await engine.sendMessage('stream')

    expect(engine.messages.value.at(-1)).toMatchObject({
      role: 'assistant',
      content: '[one][two]',
    })
  })

  it('applies request field inclusion and exclusion without mutating displayed messages', async () => {
    let requestMessages: Partial<ChatMessage>[] = []
    const engine = useMessage({
      responseProvider: async (body) => {
        requestMessages = structuredClone(body.messages)
        return completion('ok')
      },
      requestMessageFields: ['role', 'content', 'metadata', 'state'],
      requestMessageFieldsExclude: ['state'],
    })
    const message: ChatMessage = {
      role: 'user',
      content: 'raw message',
      metadata: { id: 'message-1' },
      state: { selected: true },
      extra: 'display-only',
    }

    await engine.send(message)

    expect(requestMessages).toEqual([{ role: 'user', content: 'raw message', metadata: { id: 'message-1' } }])
    expect(engine.messages.value[0]).toMatchObject({
      state: { selected: true },
      extra: 'display-only',
    })
  })

  it('exposes provider failures through error and finally hooks', async () => {
    const providerError = new Error('provider failed')
    const observedErrors: unknown[] = []
    let finalState: string | undefined
    const engine = useMessage({
      responseProvider: async () => {
        throw providerError
      },
      plugins: [
        {
          onError: ({ error }) => {
            observedErrors.push(error)
          },
        },
        {
          onError: ({ error }) => {
            observedErrors.push(error)
          },
          onFinally: ({ requestState }) => {
            finalState = requestState
          },
        },
      ],
    })

    await expect(engine.sendMessage('fail')).rejects.toBe(providerError)

    expect(observedErrors).toEqual([providerError, providerError])
    expect(finalState).toBe('error')
    expect(engine.requestState.value).toBe('error')
    expect(engine.isProcessing.value).toBe(false)
  })

  it('continues error hooks and preserves the provider failure when an observer throws', async () => {
    const providerError = new Error('provider failed')
    const observerError = new Error('observer failed')
    const observedErrors: unknown[] = []
    let finalState: string | undefined
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const engine = useMessage({
      responseProvider: async () => {
        throw providerError
      },
      plugins: [
        {
          name: 'throwing-observer',
          onError: () => {
            throw observerError
          },
        },
        {
          onError: ({ error }) => {
            observedErrors.push(error)
          },
          onFinally: ({ requestState }) => {
            finalState = requestState
          },
        },
      ],
    })

    try {
      await expect(engine.sendMessage('fail')).rejects.toBe(providerError)

      expect(observedErrors).toEqual([providerError])
      expect(finalState).toBe('error')
    } finally {
      consoleError.mockRestore()
    }
  })

  it('awaits rejected async error hooks before continuing and preserves the provider failure', async () => {
    const providerError = new Error('provider failed')
    const observerError = new Error('async observer failed')
    const observedErrors: unknown[] = []
    const lifecycle: string[] = []
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const engine = useMessage({
      responseProvider: async () => {
        throw providerError
      },
      plugins: [
        {
          name: 'async-throwing-observer',
          onError: async () => {
            lifecycle.push('first:start')
            await Promise.resolve()
            lifecycle.push('first:reject')
            throw observerError
          },
        },
        {
          onError: ({ error }) => {
            lifecycle.push('second')
            observedErrors.push(error)
          },
          onFinally: () => {
            lifecycle.push('finally')
          },
        },
      ],
    })

    try {
      await expect(engine.sendMessage('fail')).rejects.toBe(providerError)

      expect(observedErrors).toEqual([providerError])
      expect(lifecycle).toEqual(['first:start', 'first:reject', 'second', 'finally'])
      expect(consoleError).toHaveBeenCalledWith(
        'Error in onError hook for plugin [async-throwing-observer]:',
        observerError,
      )
    } finally {
      consoleError.mockRestore()
    }
  })

  it('rejects provider failures when no error observer is registered', async () => {
    const providerError = new Error('provider failed without observer')
    const engine = useMessage({
      responseProvider: async () => {
        throw providerError
      },
    })

    await expect(engine.sendMessage('fail')).rejects.toBe(providerError)
  })

  it('aborts an active provider and publishes the aborted lifecycle state', async () => {
    let markStarted!: () => void
    const started = new Promise<void>((resolve) => {
      markStarted = resolve
    })
    let abortHookState: string | undefined
    const responseProvider: ResponseProvider = (_body, signal) =>
      new Promise<ChatCompletion>((_resolve, reject) => {
        markStarted()
        signal.addEventListener(
          'abort',
          () => {
            const error = new Error('cancelled')
            error.name = 'AbortError'
            reject(error)
          },
          { once: true },
        )
      })
    const engine = useMessage({
      responseProvider,
      plugins: [
        {
          onTurnAbort: ({ requestState }) => {
            abortHookState = requestState
          },
        },
      ],
    })

    const turn = engine.sendMessage('wait')
    await started
    await engine.abortRequest()
    await turn

    expect(abortHookState).toBe('processing')
    expect(engine.requestState.value).toBe('aborted')
    expect(engine.isProcessing.value).toBe(false)
    expect(engine.canStartTurn.value).toBe(true)
  })
})
