import { describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { createCompletionTraceCollector } from './completionTraceCollector'
import type { TraceItem } from './completionTraceTypes'

describe('createCompletionTraceCollector', () => {
  it('shares deeply immutable nested data between subscribers and reads', () => {
    const collector = createCompletionTraceCollector()
    const ids: unknown[] = []
    let firstSubscriberItems: readonly TraceItem[] | undefined
    let secondSubscriberItems: readonly TraceItem[] | undefined
    let metaWriteRejected = false
    let messageWriteRejected = false
    collector.subscribe((items) => {
      if (!items[0]?.meta) return
      firstSubscriberItems = items
      metaWriteRejected = !Reflect.set(items[0].meta, 'traceRequestId', 'modified')
      const messages = items[0].details?.request as Array<{ content: string }>
      messageWriteRejected = !Reflect.set(messages[0], 'content', 'modified')
    })
    collector.subscribe((items) => {
      if (items[0]) {
        secondSubscriberItems = items
        ids.push(items[0].meta?.traceRequestId)
      }
    })
    collector.start({ requestId: 'original', messages: [{ role: 'user', content: 'original' }] })
    const items = collector.getItems()
    expect(ids).toEqual(['original'])
    expect(firstSubscriberItems).toBe(secondSubscriberItems)
    expect(metaWriteRejected).toBe(true)
    expect(messageWriteRejected).toBe(true)
    expect(Object.isFrozen(items)).toBe(true)
    expect(items[0].meta?.traceRequestId).toBe('original')
    expect(items[0].details?.request).toEqual([{ role: 'user', content: 'original' }])
    expect(items).toBe(collector.getItems())
  })

  it('isolates mutable typed array data across subscribers and reads', () => {
    const collector = createCompletionTraceCollector()
    const observedBytes: number[] = []
    collector.subscribe((items) => {
      const messages = items[0]?.details?.request as Array<{ content: Uint8Array }> | undefined
      if (messages) messages[0].content[0] = 9
    })
    collector.subscribe((items) => {
      const messages = items[0]?.details?.request as Array<{ content: Uint8Array }> | undefined
      if (messages) observedBytes.push(messages[0].content[0])
    })

    collector.start({ requestId: 'binary', messages: [{ role: 'user', content: new Uint8Array([1]) }] })

    const firstRead = collector.getItems()[0].details?.request as Array<{ content: Uint8Array }>
    const secondRead = collector.getItems()[0].details?.request as Array<{ content: Uint8Array }>
    expect(observedBytes).toEqual([1])
    expect(firstRead[0].content[0]).toBe(1)
    expect(secondRead[0].content[0]).toBe(1)
    expect(firstRead[0].content).not.toBe(secondRead[0].content)
  })

  it.each(['reactive', 'shared'] as const)('retains isolated binary views from %s outputs', (mode) => {
    const buffer = mode === 'shared' ? new SharedArrayBuffer(8) : new ArrayBuffer(8)
    new Uint8Array(buffer).set([1, 2, 3, 4, 5, 6, 7, 8])
    const source = { buffer, view: new Uint16Array(buffer, 2, 2), data: new DataView(buffer, 1, 4) }
    const collector = createCompletionTraceCollector()
    const read = () =>
      collector.getItems().find((item) => item.type === 'tool_call_output')!.details!.output as typeof source
    let observedByte: number | undefined
    collector.subscribe((items) => {
      const output = items.find((item) => item.type === 'tool_call_output')?.details?.output as
        typeof source | undefined
      if (output?.view instanceof Uint16Array) new Uint8Array(output.view.buffer)[2] = 99
    })
    collector.subscribe((items) => {
      const output = items.find((item) => item.type === 'tool_call_output')?.details?.output as
        typeof source | undefined
      if (output?.view instanceof Uint16Array) observedByte = new Uint8Array(output.view.buffer)[2]
    })
    collector.recordToolResult({
      id: 'binary',
      name: 'download',
      output: mode === 'reactive' ? reactive(source) : source,
    })
    expect(read().view).toBeInstanceOf(Uint16Array)
    expect(read().data).toBeInstanceOf(DataView)
    expect(read().buffer).toBeInstanceOf(mode === 'shared' ? SharedArrayBuffer : ArrayBuffer)
    expect(observedByte).toBe(3)
    const first = read()
    expect(first.view.byteOffset).toBe(2)
    expect(first.view.length).toBe(2)
    expect(first.data.byteOffset).toBe(1)
    expect(first.data.byteLength).toBe(4)
    expect(first.view.buffer).toBe(first.buffer)
    expect(first.data.buffer).toBe(first.buffer)
    new Uint8Array(first.buffer)[2] = 88
    expect(new Uint8Array(source.buffer)[2]).toBe(3)
    expect(new Uint8Array(read().buffer)[2]).toBe(3)
    new Uint8Array(source.buffer)[2] = 77
    expect(new Uint8Array(read().buffer)[2]).toBe(3)
  })

  it.each(['array', 'shared', 'reactive-shared'] as const)(
    'retains native attachments alongside %s buffers',
    async (mode) => {
      const buffer = mode === 'array' ? new ArrayBuffer(4) : new SharedArrayBuffer(4)
      new Uint8Array(buffer)[0] = 7
      const blob = new Blob(['content'], { type: 'text/plain' })
      const pattern = /content/gi
      const source = { blob, pattern, buffer }
      const collector = createCompletionTraceCollector()
      collector.recordToolResult({
        id: 'attachment',
        name: 'download',
        output: mode === 'reactive-shared' ? reactive(source) : source,
      })
      const read = () =>
        collector.getItems().find((item) => item.type === 'tool_call_output')!.details!.output as typeof source
      for (const result of [read(), read()]) {
        expect(result.blob).toBeInstanceOf(Blob)
        expect(result.blob.type).toBe('text/plain')
        await expect(result.blob.text()).resolves.toBe('content')
        expect(result.pattern).toBeInstanceOf(RegExp)
        expect(result.pattern.source).toBe('content')
        expect(result.pattern.flags).toBe('gi')
        expect(new Uint8Array(result.buffer)[0]).toBe(7)
      }
      new Uint8Array(buffer)[0] = 8
      new Uint8Array(read().buffer)[0] = 9
      expect(new Uint8Array(read().buffer)[0]).toBe(7)
      RegExp.prototype.compile.call(read().pattern, 'modified', 'g')
      expect(read().pattern.source).toBe('content')
    },
  )

  it.each([
    {
      name: 'Map',
      create: () => new Map([['value', 'original']]),
      mutate: (value: unknown) => Map.prototype.set.call(value, 'value', 'modified'),
      read: (value: unknown) => (value as Map<string, string>).get('value'),
      expected: 'original',
    },
    {
      name: 'Set',
      create: () => new Set(['original']),
      mutate: (value: unknown) => Set.prototype.add.call(value, 'modified'),
      read: (value: unknown) => [...(value as Set<string>)],
      expected: ['original'],
    },
    {
      name: 'Date',
      create: () => new Date(1_000),
      mutate: (value: unknown) => Date.prototype.setTime.call(value, 9_000),
      read: (value: unknown) => (value as Date).getTime(),
      expected: 1_000,
    },
  ])('isolates $name internal state between subscribers and reads', ({ create, mutate, read, expected }) => {
    const collector = createCompletionTraceCollector()
    const getOutput = (items: readonly TraceItem[]) =>
      (items.find((item) => item.type === 'tool_call_output')?.details?.output as { value: unknown } | undefined)?.value
    let secondSubscriberValue: unknown
    collector.subscribe((items) => {
      const output = getOutput(items)
      if (output) mutate(output)
    })
    collector.subscribe((items) => {
      const output = getOutput(items)
      if (output) secondSubscriberValue = read(output)
    })
    collector.start({ requestId: 'mutable-output' })
    collector.recordToolResult({ id: 'tool', name: 'lookup', output: { value: create() } })

    expect(secondSubscriberValue).toEqual(expected)
    const firstRead = getOutput(collector.getItems())
    expect(read(firstRead)).toEqual(expected)
    mutate(firstRead)
    expect(read(getOutput(collector.getItems()))).toEqual(expected)
  })

  it('reuses immutable completed items alongside mutable outputs during stream updates', () => {
    const collector = createCompletionTraceCollector()
    collector.beginTurn({ requestId: 'history' })
    collector.pushChunk({ choices: [{ index: 0, delta: { content: 'x'.repeat(512 * 1024) } }] })
    collector.complete()
    collector.recordToolResult({ id: 'binary', name: 'download', output: new Uint8Array([1]) })
    const historicalItem = collector.getItems().find((item) => item.type === 'message')!
    let historyReused = true
    collector.subscribe((items) => {
      const current = items.find((item) => item.id === historicalItem.id)
      if (current !== historicalItem) historyReused = false
    })

    collector.beginTurn({ requestId: 'stream' })
    for (let index = 0; index < 50; index += 1) {
      collector.pushChunk({ choices: [{ index: 0, delta: { content: 'a' } }] })
    }

    expect(historyReused).toBe(true)
  })

  it.each(['call', 'result'] as const)(
    'refreshes same-turn history deduplication after recording a late tool %s',
    (kind) => {
      const collector = createCompletionTraceCollector()
      collector.beginTurn({ requestId: 'history:request-1' })
      collector.pushChunk({ choices: [{ delta: { content: 'unrelated history' } }] })
      collector.complete()
      const historicalItem = collector.getItems().find((item) => item.message === 'unrelated history')!
      collector.beginTurn({ requestId: 'turn:request-1' })
      collector.complete()
      collector.startRequest({
        requestId: 'turn:request-2',
        messages:
          kind === 'call'
            ? [{ role: 'assistant', tool_calls: [{ id: 'lookup', function: { name: 'lookup', arguments: '{}' } }] }]
            : [{ role: 'tool', tool_call_id: 'lookup', content: 'historical result' }],
      })
      const unsubscribe = collector.subscribe(() => {})
      const type = kind === 'call' ? 'tool_call' : 'tool_call_output'
      expect(collector.getItems().filter((item) => item.type === type)).toHaveLength(1)

      const event = {
        id: 'lookup',
        name: 'lookup',
        output: 'runtime result',
        meta: { traceRequestId: 'turn:request-1' },
      }
      if (kind === 'call') collector.recordToolCall(event)
      else collector.recordToolResult(event)

      const toolItems = collector.getItems().filter((item) => item.type === type)
      expect(toolItems).toHaveLength(1)
      expect(toolItems[0].meta?.traceRequestId).toBe('turn:request-1')
      expect(collector.getItems().find((item) => item.id === historicalItem.id)).toBe(historicalItem)
      unsubscribe()
    },
  )

  it('clears completed history without losing active request content or timing', () => {
    let timestamp = 1_000
    const collector = createCompletionTraceCollector({ now: () => timestamp })
    collector.beginTurn({ requestId: 'old:request-1' })
    collector.pushChunk({ choices: [{ index: 0, delta: { content: 'old' } }] })
    collector.complete()
    timestamp = 2_000
    collector.beginTurn({ requestId: 'active:request-1', messages: [{ role: 'user', content: 'question' }] })
    timestamp = 2_100
    collector.pushChunk({ choices: [{ index: 0, delta: { content: 'first ' } }] })
    collector.clearHistory()
    timestamp = 2_200
    collector.pushChunk({ choices: [{ index: 0, delta: { content: 'second' } }] }, 'active:request-1')
    collector.complete(undefined, 'active:request-1')
    expect(collector.getItems().some((item) => item.message === 'old')).toBe(false)
    expect(collector.getItems().find((item) => item.type === 'model_request')).toMatchObject({
      startTime: 2_000,
      details: { timing: { ttftMs: 100 } },
    })
    expect(collector.getItems().some((item) => item.message === 'first second')).toBe(true)
    expect(collector.getItems().some((item) => item.message === 'question')).toBe(true)
    collector.clearHistory()
    expect(collector.getItems()).toEqual([])
  })

  it.each(['call', 'result'] as const)('deduplicates tool %s history using explicit turn IDs', (kind) => {
    const collector = createCompletionTraceCollector()
    const turnId = 'shared-turn'
    collector.record({ type: 'request.started', turnId, requestId: 'first', startedAt: 1_000, timestamp: 1_000 })
    collector.complete(undefined, 'first')
    collector.record({ type: 'request.started', turnId, requestId: 'second', startedAt: 2_000, timestamp: 2_000 })
    collector.updateRequest({
      requestId: 'second',
      messages:
        kind === 'call'
          ? [{ role: 'assistant', tool_calls: [{ id: 'lookup', function: { name: 'lookup' } }] }]
          : [{ role: 'tool', tool_call_id: 'lookup', content: 'historical result' }],
    })
    const unsubscribe = collector.subscribe(() => {})
    const type = kind === 'call' ? 'tool_call' : 'tool_call_output'
    expect(collector.getItems().filter((item) => item.type === type)).toHaveLength(1)
    const event = { id: 'lookup', name: 'lookup', meta: { traceRequestId: 'first', turnId } }
    if (kind === 'call') collector.recordToolCall(event)
    else collector.recordToolResult(event)
    expect(collector.getItems().filter((item) => item.type === type)).toHaveLength(1)
    unsubscribe()
  })

  it('clears a restored turn cancelled before its next model request starts', () => {
    const collector = createCompletionTraceCollector()
    const context = { turnId: 'restored', requestId: 'upcoming', timestamp: 1_000 }
    collector.record({ ...context, type: 'turn.resumed' })
    collector.record({ ...context, type: 'tool.started', toolCallId: 'lookup', name: 'lookup' })
    collector.record({
      ...context,
      type: 'tool.ended',
      toolCallId: 'lookup',
      name: 'lookup',
      status: 'cancelled',
      startedAt: 1_000,
      completedAt: 1_100,
      durationMs: 100,
    })
    collector.record({ ...context, type: 'turn.ended', status: 'cancelled', timestamp: 1_100 })
    expect(collector.getItems().some((item) => item.type === 'tool_call_output')).toBe(true)
    collector.clearHistory()
    expect(collector.getItems()).toEqual([])
  })

  it('retains earlier requests of an active manually recorded turn without relying on request ID formats', () => {
    const collector = createCompletionTraceCollector()
    collector.beginTurn({ requestId: 'first' })
    collector.pushChunk({ choices: [{ index: 0, delta: { content: 'first answer' } }] })
    collector.complete()
    collector.startRequest({ requestId: 'second' })
    collector.clearHistory()
    expect(collector.getItems().some((item) => item.message === 'first answer')).toBe(true)
    collector.complete()
    collector.clearHistory()
    expect(collector.getItems()).toEqual([])
  })
  it('publishes lifecycle updates for a streaming completion and tool execution', () => {
    let timestamp = 1_000
    const collector = createCompletionTraceCollector({ now: () => timestamp, idPrefix: 'turn-1' })
    let updateCount = 0
    collector.subscribe(() => updateCount++)

    collector.start({
      requestId: 'request-1',
      model: 'gpt-test',
      messages: [{ role: 'user', content: 'Look up the docs' }],
    })
    expect(collector.getItems()[0]).toMatchObject({
      type: 'model_request',
      details: { status: 'running' },
    })

    timestamp = 1_100
    collector.pushChunk({
      id: 'completion-1',
      object: 'chat.completion.chunk',
      created: 1,
      model: 'gpt-test',
      choices: [{ index: 0, delta: { role: 'assistant', content: 'I found it.' }, finish_reason: null }],
    })

    timestamp = 1_200
    collector.recordToolCall({
      id: 'tool-1',
      name: 'search_docs',
      input: { query: 'trace' },
      startedAt: 1_200,
    })
    timestamp = 1_350
    collector.recordToolResult({
      id: 'tool-1',
      name: 'search_docs',
      input: { query: 'trace' },
      output: { count: 3 },
      startedAt: 1_200,
      completedAt: 1_350,
    })

    timestamp = 1_500
    collector.complete()

    const items = collector.getItems()
    expect(items.map((item) => item.type)).toEqual([
      'model_request',
      'message',
      'message',
      'tool_call',
      'tool_call_output',
    ])
    expect(items[0]).toMatchObject({
      startTime: 1_000,
      endTime: 1_500,
      details: { status: 'success', timing: { ttftMs: 100 } },
    })
    expect(items[3]).toMatchObject({
      startTime: 1_200,
      endTime: 1_350,
      details: { status: 'success', tool: { name: 'search_docs' } },
    })
    expect(items[4]).toMatchObject({
      startTime: 1_200,
      endTime: 1_350,
      details: { status: 'success', output: { count: 3 } },
    })
    expect(updateCount).toBeGreaterThan(4)
  })

  it('publishes an error trace and can be reset', () => {
    let timestamp = 2_000
    const collector = createCompletionTraceCollector({ now: () => timestamp })
    const error = new Error('network failed')

    collector.start({ requestId: 'request-2' })
    timestamp = 2_100
    collector.fail(error)

    expect(collector.getItems()[0]).toMatchObject({
      type: 'model_request',
      startTime: 2_000,
      endTime: 2_100,
      details: { status: 'error' },
    })
    expect(collector.getItems()[0]?.details?.error).toEqual(error)

    collector.reset()
    expect(collector.getItems()).toEqual([])
  })

  it('keeps multiple model requests in one turn and maps cancellation/tool failures', () => {
    let timestamp = 3_000
    const collector = createCompletionTraceCollector({ now: () => timestamp, idPrefix: 'turn-2' })

    collector.start({ requestId: 'request-1', messages: [{ role: 'user', content: 'continue' }] })
    timestamp = 3_100
    collector.pushChunk({ choices: [{ index: 0, delta: { role: 'assistant', content: 'tool' } }] })
    timestamp = 3_200
    collector.complete()

    timestamp = 3_300
    collector.startRequest({ requestId: 'request-2' })
    timestamp = 3_400
    collector.pushChunk({ choices: [{ index: 0, delta: { role: 'assistant', content: 'done' } }] })
    timestamp = 3_500
    collector.cancel('user cancelled')
    collector.recordToolResult({ id: 'tool-failed', name: 'search', status: 'failed', error: 'timeout' })

    const items = collector.getItems()
    expect(items.filter((item) => item.type === 'model_request')).toHaveLength(2)
    expect(items.filter((item) => item.type === 'model_request' && item.details?.status === 'cancelled')).toHaveLength(
      1,
    )
    expect(items.find((item) => item.meta?.toolCallId === 'tool-failed')).toMatchObject({
      details: { status: 'error' },
    })
  })

  it('isolates subscriber failures', () => {
    const collector = createCompletionTraceCollector({ now: () => 4_000 })
    let received = 0
    collector.subscribe(() => {
      throw new Error('render failed')
    })
    collector.subscribe(() => received++)

    collector.start({ requestId: 'request-3' })
    expect(received).toBeGreaterThan(0)
  })

  it('uses the collector clock and preserves completion time when a late error arrives', () => {
    let timestamp = 5_000
    const collector = createCompletionTraceCollector({ now: () => timestamp })

    expect(collector.getTimestamp()).toBe(5_000)
    collector.start({ requestId: 'request-5', messages: [{ role: 'user', content: 'hello' }] })
    timestamp = 5_100
    collector.complete()
    collector.fail('late failure')
    collector.cancel('late cancellation')

    expect(collector.getItems()[0]).toMatchObject({
      details: { status: 'error' },
      endTime: 5_100,
    })
  })

  it('does not restore a cancelled or failed request to success', () => {
    const collector = createCompletionTraceCollector({ now: () => 5_200 })
    const completion = {
      object: 'chat.completion',
      choices: [{ message: { role: 'assistant', content: 'late' }, finish_reason: 'stop' }],
    }

    collector.start({ requestId: 'failed-request' })
    collector.fail('failed')
    collector.complete(completion)
    expect(collector.getItems()[0]).toMatchObject({
      details: { status: 'error', error: 'failed' },
    })

    collector.start({ requestId: 'cancelled-request' })
    collector.cancel('cancelled')
    collector.complete(completion)
    expect(collector.getItems().find((item) => item.meta?.traceRequestId === 'cancelled-request')).toMatchObject({
      details: { status: 'cancelled', error: 'cancelled' },
    })
  })

  it('can attach a final completion after the request was already completed', () => {
    const collector = createCompletionTraceCollector({ now: () => 5_500 })
    const completion = {
      object: 'chat.completion',
      choices: [{ message: { role: 'assistant', content: 'final' }, finish_reason: 'stop' }],
    }

    collector.start({ requestId: 'request-final' })
    collector.complete()
    collector.complete(completion)

    expect(collector.getItems().some((item) => item.message === 'final')).toBe(true)
  })

  it('cancels with an immutable committed response snapshot without duplicating prior text', () => {
    let timestamp = 1_000
    const collector = createCompletionTraceCollector({ now: () => timestamp })
    collector.start({ requestId: 'snapshot' })
    timestamp = 1_100
    collector.pushChunk({ model: 'trace-model', choices: [{ index: 0, delta: { content: 'visible ' } }] })
    const completion = { choices: [{ index: 0, message: { role: 'assistant', content: 'visible answer' } }] }
    timestamp = 1_300
    collector.cancel('stopped', 'snapshot', completion)
    completion.choices[0].message.content = 'mutated'

    expect(collector.getItems().filter((item) => item.label === 'assistant')).toEqual([
      expect.objectContaining({ message: 'visible answer', details: expect.objectContaining({ status: 'cancelled' }) }),
    ])
    expect(collector.getItems()[0]).toMatchObject({
      endTime: 1_300,
      details: { model: 'trace-model', timing: { ttftMs: 100 } },
    })
  })

  it('keeps an explicitly selected choice when the cancellation snapshot belongs to another choice', () => {
    const collector = createCompletionTraceCollector({ choiceIndex: 2 })
    collector.start()
    collector.pushChunk({ choices: [{ index: 2, delta: { content: 'selected choice' } }] })
    collector.cancel('stopped', undefined, { choices: [{ index: 0, message: { content: 'engine choice' } }] })

    expect(collector.getItems().find((item) => item.label === 'assistant')).toMatchObject({
      message: 'selected choice',
    })
    expect(collector.getItems()[0].details?.status).toBe('cancelled')
  })

  it('leaves a completed request intact when a later cancellation supplies a snapshot', () => {
    const collector = createCompletionTraceCollector()
    collector.start()
    collector.complete({ choices: [{ index: 0, message: { role: 'assistant', content: 'done' } }] })
    collector.cancel('late', undefined, { choices: [{ index: 0, message: { content: 'replacement' } }] })

    expect(collector.getItems().find((item) => item.label === 'assistant')).toMatchObject({ message: 'done' })
    expect(collector.getItems()[0].details?.status).toBe('success')
  })

  it('does not treat role-only or empty chunks as the first token', () => {
    let timestamp = 6_000
    const collector = createCompletionTraceCollector({ now: () => timestamp })

    collector.start({ requestId: 'request-6' })
    collector.pushChunk({ choices: [{ index: 0, delta: { role: 'assistant', content: '' } }] })
    timestamp = 6_100
    collector.pushChunk({ choices: [{ index: 0, delta: { content: 'hello' } }] })
    timestamp = 6_200
    collector.complete()

    expect(collector.getItems()[0]).toMatchObject({
      details: { timing: { ttftMs: 100 } },
    })
  })

  it('buffers tool IDs without counting them as first-token output', () => {
    let timestamp = 1_000
    const collector = createCompletionTraceCollector({ now: () => timestamp })
    collector.start()
    timestamp = 1_100
    collector.pushChunk({ choices: [{ index: 0, delta: { tool_calls: [{ index: 0, id: 'call_lookup' }] } }] })
    expect(collector.getItems().some((item) => item.type === 'tool_call')).toBe(false)
    timestamp = 1_300
    collector.pushChunk({
      choices: [{ index: 0, delta: { tool_calls: [{ index: 0, function: { name: 'lookup' } }] } }],
    })
    collector.complete()

    expect(collector.getItems()[0]).toMatchObject({ details: { timing: { ttftMs: 300 } } })
    expect(collector.getItems().find((item) => item.type === 'tool_call')).toMatchObject({
      meta: { toolCallId: 'call_lookup' },
      details: { tool: { name: 'lookup' } },
    })
  })

  it('uses the selected choice when recording first-token timing', () => {
    let timestamp = 1_000
    const collector = createCompletionTraceCollector({ now: () => timestamp, choiceIndex: 1 })

    collector.start({ requestId: 'choice-1' })
    timestamp = 1_100
    collector.pushChunk({ choices: [{ index: 0, delta: { content: 'other choice' } }] })
    timestamp = 1_200
    collector.pushChunk({ choices: [{ index: 1, delta: { role: 'assistant', content: '' } }] })
    timestamp = 1_300
    collector.pushChunk({ choices: [{ index: 1, delta: { content: 'selected choice' } }] })
    collector.complete()

    expect(collector.getItems()[0]).toMatchObject({
      details: { timing: { ttftMs: 300 } },
    })
  })

  it('uses the engine fallback choice for default first-token timing', () => {
    let timestamp = 1_000
    const collector = createCompletionTraceCollector({ now: () => timestamp })

    collector.start({ requestId: 'fallback-choice' })
    timestamp = 1_100
    collector.pushChunk({ choices: [{ index: 2, delta: { role: 'assistant', content: '' } }] })
    timestamp = 1_200
    collector.pushChunk({ choices: [{ index: 2, delta: { content: '' } }] })
    timestamp = 1_300
    collector.pushChunk({ choices: [{ index: 2, delta: { content: 'selected fallback' } }] })
    collector.complete()

    expect(collector.getItems()[0]).toMatchObject({
      details: { timing: { ttftMs: 300 } },
    })
    expect(collector.getItems().find((item) => item.type === 'message')).toMatchObject({
      message: 'selected fallback',
    })
  })

  it('waits for meaningful choice content before recording first-token timing', () => {
    let timestamp = 1_000
    const collector = createCompletionTraceCollector({ now: () => timestamp })

    collector.start({ requestId: 'first-matching-choice' })
    timestamp = 1_100
    collector.pushChunk({
      choices: [{ index: 1, delta: { role: 'assistant' } }],
    })
    timestamp = 1_200
    collector.pushChunk({
      choices: [
        { index: 0, delta: { role: 'assistant', content: '' } },
        { index: 1, delta: { role: 'assistant', content: '' } },
      ],
    })
    timestamp = 1_300
    collector.pushChunk({
      choices: [
        { index: 0, delta: { content: 'selected answer' } },
        { index: 1, delta: { content: 'other answer' } },
      ],
    })
    collector.complete()

    expect(collector.getItems()[0]).toMatchObject({
      details: { timing: { ttftMs: 300 } },
    })
    expect(collector.getItems().some((item) => item.type === 'message' && item.message === 'selected answer')).toBe(
      true,
    )
  })

  it('keeps previous turns when beginning a new turn', () => {
    let timestamp = 7_000
    const collector = createCompletionTraceCollector({ now: () => timestamp })

    collector.start({ requestId: 'turn-1', messages: [{ role: 'user', content: 'one' }] })
    collector.pushChunk({ choices: [{ delta: { content: 'first' } }] })
    collector.complete()

    timestamp = 8_000
    expect(collector.beginTurn).toBeTypeOf('function')
    collector.beginTurn!({ requestId: 'turn-2', messages: [{ role: 'user', content: 'two' }] })
    collector.pushChunk({ choices: [{ delta: { content: 'second' } }] })
    collector.complete()

    expect(collector.getItems().filter((item) => item.type === 'model_request')).toHaveLength(2)
    expect(collector.getItems().some((item) => item.message === 'first')).toBe(true)
    expect(collector.getItems().some((item) => item.message === 'second')).toBe(true)
  })

  it('routes interleaved chunks and completions to their request ids', () => {
    const collector = createCompletionTraceCollector({ now: () => 9_000 })

    collector.start({ requestId: 'turn-a:request-1' })
    collector.startRequest({ requestId: 'turn-b:request-1' })
    collector.pushChunk({ choices: [{ delta: { content: 'A' } }] }, 'turn-a:request-1')
    collector.pushChunk({ choices: [{ delta: { content: 'B' } }] }, 'turn-b:request-1')
    collector.complete(undefined, 'turn-a:request-1')
    collector.complete(undefined, 'turn-b:request-1')

    const requests = collector.getItems().filter((item) => item.type === 'model_request')
    expect(requests).toHaveLength(2)
    expect(collector.getItems().some((item) => item.message === 'A')).toBe(true)
    expect(collector.getItems().some((item) => item.message === 'B')).toBe(true)
  })

  it('does not hide a reused tool call id from another request', () => {
    const collector = createCompletionTraceCollector({ now: () => 10_000 })

    collector.start({ requestId: 'request-a' })
    collector.pushChunk(
      {
        choices: [
          {
            message: {
              role: 'assistant',
              tool_calls: [{ id: 'reused', function: { name: 'first', arguments: '{}' } }],
            },
            finish_reason: 'tool_calls',
          },
        ],
      },
      'request-a',
    )
    collector.complete(undefined, 'request-a')

    collector.startRequest({ requestId: 'request-b' })
    collector.pushChunk(
      {
        choices: [
          {
            message: {
              role: 'assistant',
              tool_calls: [{ id: 'reused', function: { name: 'second', arguments: '{}' } }],
            },
            finish_reason: 'tool_calls',
          },
        ],
      },
      'request-b',
    )

    expect(
      collector.getItems().filter((item) => item.type === 'tool_call' && item.meta?.toolCallId === 'reused'),
    ).toHaveLength(2)
  })

  it('snapshots chunks before the message engine can mutate them', () => {
    const collector = createCompletionTraceCollector({ now: () => 11_000 })
    const firstChunk = {
      choices: [{ delta: { tool_calls: [{ index: 0, id: 'lookup', function: { arguments: '{"q":' } }] } }],
    }

    collector.start({ requestId: 'snapshot-request' })
    collector.pushChunk(firstChunk)
    firstChunk.choices[0].delta.tool_calls[0].function.arguments = '{"q":"docs"}'
    collector.pushChunk({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '"docs"}' } }] } }] })
    collector.complete()

    expect(collector.getItems().find((item) => item.type === 'tool_call')).toMatchObject({
      details: { tool: { input: { q: 'docs' } } },
    })
  })

  it('incrementally aggregates long streams when no subscriber is registered', () => {
    const collector = createCompletionTraceCollector({ now: () => 12_000 })
    collector.start({ requestId: 'long-stream' })

    for (let index = 0; index < 4_000; index++) {
      collector.pushChunk({ choices: [{ index: 0, delta: { content: 'a' } }] })
    }
    collector.complete()

    expect(collector.getItems().find((item) => item.type === 'message')?.message).toBe('a'.repeat(4_000))
  })

  it('uses mapped tool types for both runtime events and adapter deduplication', () => {
    const collector = createCompletionTraceCollector({
      typeMap: { toolCall: 'custom_call', toolResult: 'custom_output' },
    })
    const requestId = 'turn-1:request-1'

    collector.start({
      requestId,
      messages: [{ role: 'tool', tool_call_id: 'lookup', content: 'ok' }],
    })
    collector.pushChunk({
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            tool_calls: [{ id: 'lookup', type: 'function', function: { name: 'lookup', arguments: '{}' } }],
          },
        },
      ],
    })
    collector.recordToolCall({ id: 'lookup', name: 'lookup', meta: { traceRequestId: requestId } })
    collector.recordToolResult({ id: 'lookup', name: 'lookup', output: 'ok', meta: { traceRequestId: requestId } })

    const toolItems = collector
      .getItems()
      .filter((item) => item.meta?.traceKind === 'toolCall' || item.meta?.traceKind === 'toolResult')

    expect(toolItems.map((item) => item.type)).toEqual(['custom_call', 'custom_output'])
  })

  it('does not emit separately recorded tool items when includeToolCalls is false', () => {
    const collector = createCompletionTraceCollector({ includeToolCalls: false })
    collector.start({ requestId: 'no-tools' })
    collector.recordToolCall({ id: 'tool-1', name: 'lookup', input: {} })
    collector.recordToolResult({ id: 'tool-1', name: 'lookup', input: {}, output: 'ok' })

    expect(collector.getItems().some((item) => item.type === 'tool_call' || item.type === 'tool_call_output')).toBe(
      false,
    )
  })
})
