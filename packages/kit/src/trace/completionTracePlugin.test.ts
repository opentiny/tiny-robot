import type { ChatCompletion } from 'openai/resources'
import { describe, expect, it } from 'vitest'
import { createNativeMessageAdapter } from '../message/adapters/native'
import { createMessageEngine } from '../message/core/engine'
import { lengthPlugin, thinkingPlugin, toolPlugin } from '../message/plugins'
import { createCompletionTraceCollector } from './completionTraceCollector'

const silentPlugins = [thinkingPlugin({ disabled: true }), lengthPlugin({ disabled: true })]

describe('createCompletionTracePlugin', () => {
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

  it('traces the sanitized request messages sent to the provider', async () => {
    const trace = createCompletionTraceCollector({ now: () => 1_500 })
    const engine = createMessageEngine(createNativeMessageAdapter(), {
      trace,
      requestMessageFieldsExclude: ['metadata'],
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
      trace,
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
