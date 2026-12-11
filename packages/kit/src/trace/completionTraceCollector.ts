import {
  completionToTraceItems,
  createCompletionTraceAccumulator,
  hasMeaningfulCompletionChoice,
  selectCompletionChoice,
} from './completionTraceAdapter'
import { immutableSnapshot, isShareableSnapshot, snapshot } from './snapshot'
import type {
  CompletionLike,
  CompletionTraceAdapterOptions,
  CompletionTraceCollector,
  CompletionTraceCollectorOptions,
  CompletionTraceInput,
  CompletionTraceStartInput,
  CompletionTraceToolEvent,
  TraceItem,
  TraceItemStatus,
  TraceEvent,
} from './completionTraceTypes'

interface RequestRecord {
  input: CompletionTraceStartInput
  accumulator: ReturnType<typeof createCompletionTraceAccumulator>
  completion?: CompletionLike
  firstTokenAt?: number
  completedAt?: number
  status: TraceItemStatus
  error?: unknown
  turnId?: string
  awaitingRequestStart?: boolean
}

function toMilliseconds(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (value instanceof Date) {
    const timestamp = value.getTime()
    return Number.isFinite(timestamp) ? timestamp : fallback
  }
  if (typeof value === 'string') {
    const timestamp = Date.parse(value)
    return Number.isFinite(timestamp) ? timestamp : fallback
  }
  return fallback
}

function ensureEnd(start: number, end: number): number {
  return Math.max(start, end)
}

function hasMeaningfulChunk(chunk: CompletionLike, choiceIndex: number): boolean {
  return hasMeaningfulCompletionChoice(selectCompletionChoice(chunk.choices ?? [], choiceIndex))
}

function normalizeToolStatus(
  status: CompletionTraceToolEvent['status'],
  kind: 'call' | 'result',
  hasError: boolean,
): TraceItemStatus {
  if (status === 'failed') return 'error'
  if (status === 'denied') return 'cancelled'
  if (status) return status
  if (kind === 'result') return hasError ? 'error' : 'success'
  return 'running'
}

function eventItem(
  kind: 'call' | 'result',
  event: CompletionTraceToolEvent,
  now: () => number,
  requestKey: string,
  type: string,
): TraceItem {
  const start = toMilliseconds(event.startedAt, now())
  const end = ensureEnd(start, toMilliseconds(event.completedAt, start))
  const status = normalizeToolStatus(event.status, kind, event.error !== undefined)

  return {
    id: `trace-tool-${kind}:${requestKey}:${event.id}`,
    type,
    label: 'tool',
    message: event.name,
    startTime: start,
    endTime: end,
    details: {
      status,
      source: kind === 'call' ? 'tool' : 'tool_result',
      tool: {
        name: event.name,
        ...(event.input === undefined ? {} : { input: event.input }),
        ...(event.output === undefined ? {} : { output: event.output }),
      },
      ...(event.input === undefined ? {} : { input: event.input }),
      ...(event.output === undefined ? {} : { output: event.output }),
      ...(event.error === undefined ? {} : { error: event.error }),
      timing: { totalMs: end - start },
    },
    meta: {
      ...event.meta,
      toolCallId: event.id,
      traceRequestId: requestKey,
      traceKind: kind === 'call' ? 'toolCall' : 'toolResult',
    },
  }
}

function mergeToolEvent(items: TraceItem[], next: TraceItem): TraceItem[] {
  const index = items.findIndex((item) => item.id === next.id)
  if (index < 0) return [...items, next]
  const result = [...items]
  result[index] = next
  return result
}

function sortItems(items: TraceItem[]): TraceItem[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((left, right) => Number(left.item.startTime) - Number(right.item.startTime) || left.index - right.index)
    .map(({ item }) => item)
}

function traceTurnKey(requestKey: string): string {
  const separator = requestKey.lastIndexOf(':request-')
  return separator < 0 ? requestKey : requestKey.slice(0, separator)
}

export function createCompletionTraceCollector(
  options: CompletionTraceCollectorOptions = {},
): CompletionTraceCollector {
  const now = options.now ?? (() => Date.now())
  const adapterOptions: CompletionTraceAdapterOptions = options
  const listeners = new Set<(items: readonly TraceItem[]) => void>()
  const requests: RequestRecord[] = []
  const activeTurns = new Set<string>()
  const requestItemsCache = new Map<RequestRecord, readonly TraceItem[]>()
  let currentRequest: RequestRecord | undefined
  let toolItems: TraceItem[] = []
  let cachedItems: readonly TraceItem[] = []
  let itemsDirty = false
  let requestCount = 0
  let turnCount = 0
  let currentTurnId: string | undefined

  const requestTurnKey = (request: RequestRecord): string =>
    request.turnId ?? traceTurnKey(request.input.requestId ?? '')

  const turnForRequestId = (requestId: string): string => {
    const request = requests.find((item) => item.input.requestId === requestId)
    return request ? requestTurnKey(request) : traceTurnKey(requestId)
  }

  const readItems = (items: readonly TraceItem[]): readonly TraceItem[] => {
    if (items.every(isShareableSnapshot)) return items
    return Object.freeze(items.map((item) => (isShareableSnapshot(item) ? item : snapshot(item))))
  }

  const deliver = (listener: (items: readonly TraceItem[]) => void, items: readonly TraceItem[]): void => {
    try {
      const result = listener(readItems(items)) as void | Promise<void>
      if (result) void Promise.resolve(result).catch(() => {})
    } catch {
      // A consumer update must not interrupt the model/tool lifecycle.
    }
  }

  const buildRequestItems = (request: RequestRecord, requestIndex: number): readonly TraceItem[] => {
    // Restored tool events can refer to a request absent from this collector.
    // Keep their association without inventing a Provider request.
    if (request.awaitingRequestStart) return []
    const completion = request.completion ?? request.accumulator.getCompletion()
    const traceInput: CompletionTraceInput = {
      ...request.input,
      ...(completion === undefined ? {} : { completion }),
      ...(request.firstTokenAt === undefined ? {} : { firstTokenAt: request.firstTokenAt }),
      ...(request.completedAt === undefined ? {} : { completedAt: request.completedAt }),
      status: request.status,
      ...(request.error === undefined ? {} : { error: request.error }),
    }
    const requestKey = request.input.requestId ?? `request-${requestIndex + 1}`
    const requestItems = completionToTraceItems(traceInput, {
      ...adapterOptions,
      idPrefix: `${adapterOptions.idPrefix ?? 'completion-trace'}:${requestKey}`,
    }).filter((item) => {
      const traceKind = item.meta?.traceKind
      if (traceKind !== 'toolCall' && traceKind !== 'toolResult') return true
      const toolCallId = item.meta?.toolCallId
      const traceSource = item.meta?.traceSource
      return (
        typeof toolCallId !== 'string' ||
        !toolItems.some(
          (tool) =>
            tool.meta?.toolCallId === toolCallId &&
            (traceSource === 'message'
              ? turnForRequestId(String(tool.meta?.traceRequestId ?? '')) === requestTurnKey(request)
              : tool.meta?.traceRequestId === requestKey),
        )
      )
    })
    return requestItems.map((item) =>
      immutableSnapshot({
        ...item,
        id: `${requestKey}:${item.id}`,
        meta: { ...request.input.meta, ...item.meta, traceRequestId: requestKey },
      }),
    )
  }

  const buildItems = (): readonly TraceItem[] => {
    const items = requests.flatMap((request, requestIndex) => {
      let requestItems = requestItemsCache.get(request)
      if (!requestItems) {
        requestItems = buildRequestItems(request, requestIndex)
        requestItemsCache.set(request, requestItems)
      }
      return requestItems
    })
    const result = sortItems([...items, ...(adapterOptions.includeToolCalls === false ? [] : toolItems)])
    return Object.freeze(result)
  }

  const getItems = (): readonly TraceItem[] => {
    if (itemsDirty) {
      cachedItems = buildItems()
      itemsDirty = false
    }
    return cachedItems
  }

  const notify = (changedRequests?: readonly RequestRecord[], invalidateAll = false): void => {
    if (invalidateAll) requestItemsCache.clear()
    else for (const request of changedRequests ?? []) requestItemsCache.delete(request)
    itemsDirty = true
    if (listeners.size === 0) return
    cachedItems = buildItems()
    itemsDirty = false
    for (const listener of listeners) {
      deliver(listener, cachedItems)
    }
  }

  const requestsInSameTurn = (requestKey: string): readonly RequestRecord[] => {
    const turnId = turnForRequestId(requestKey)
    return requests.filter((request) => requestTurnKey(request) === turnId)
  }

  const startRequest = (nextInput: CompletionTraceStartInput = {}, awaitingRequestStart = false): void => {
    requestCount += 1
    currentTurnId ??= `collector-turn-${++turnCount}`
    currentRequest = {
      input: snapshot({
        ...nextInput,
        requestId: nextInput.requestId ?? `request-${requestCount}`,
        startedAt: nextInput.startedAt ?? now(),
      }),
      accumulator: createCompletionTraceAccumulator(adapterOptions.choiceIndex),
      status: 'running',
      turnId: typeof nextInput.meta?.turnId === 'string' ? nextInput.meta.turnId : currentTurnId,
      awaitingRequestStart,
    }
    requests.push(currentRequest)
    notify([currentRequest])
  }

  const ensureStarted = (): RequestRecord => {
    if (!currentRequest) startRequest()
    return currentRequest!
  }

  const findRequest = (requestId?: string): RequestRecord | undefined => {
    if (!requestId) return currentRequest
    return requests.find((request) => request.input.requestId === requestId)
  }

  const ensureRequest = (requestId?: string, awaitingRequestStart = false): RequestRecord => {
    const request = findRequest(requestId)
    if (request) return request
    if (requestId) {
      startRequest({ requestId }, awaitingRequestStart)
      return currentRequest!
    }
    return ensureStarted()
  }

  const pushChunk = (chunk: CompletionLike, requestId?: string, timestamp?: number): void => {
    const request = ensureRequest(requestId)
    const chunkSnapshot = snapshot(chunk)
    request.accumulator.push(chunkSnapshot)
    const choiceIndex = request.accumulator.getChoiceIndex() ?? 0
    if (request.firstTokenAt === undefined && hasMeaningfulChunk(chunkSnapshot, choiceIndex)) {
      request.firstTokenAt = timestamp ?? now()
    }
    notify([request])
  }

  const collector: CompletionTraceCollector = {
    record(event: TraceEvent): void {
      const data = snapshot(event)
      if (data.type === 'turn.started' || data.type === 'turn.paused' || data.type === 'turn.resumed') {
        activeTurns.add(data.turnId)
        return
      }
      if (data.type === 'turn.ended') {
        activeTurns.delete(data.turnId)
        const provisionalRequests = requests.filter(
          (request) => request.turnId === data.turnId && request.awaitingRequestStart,
        )
        for (const request of provisionalRequests) {
          // Restored tools can finish or be cancelled without another model request.
          request.status = data.status
          request.completedAt = data.timestamp
        }
        if (provisionalRequests.length) notify(provisionalRequests)
        return
      }
      if (data.type === 'request.started') {
        const request = findRequest(data.requestId)
        if (request) {
          request.input = {
            ...request.input,
            startedAt: data.startedAt,
            ...(data.model === undefined ? {} : { model: data.model }),
            meta: { ...request.input.meta, turnId: data.turnId },
          }
          request.status = 'running'
          request.completedAt = undefined
          request.error = undefined
          currentRequest = request
          request.turnId = data.turnId
          request.awaitingRequestStart = false
          notify([request])
        } else {
          startRequest({
            requestId: data.requestId,
            startedAt: data.startedAt,
            ...(data.model === undefined ? {} : { model: data.model }),
            meta: { turnId: data.turnId },
          })
          currentRequest!.turnId = data.turnId
        }
        return
      }
      const request = ensureRequest(data.requestId, data.type.startsWith('tool.'))
      request.turnId = data.turnId
      switch (data.type) {
        case 'request.prepared':
          collector.updateRequest({
            requestId: data.requestId,
            messages: data.request.messages,
            ...(typeof data.request.model === 'string' ? { model: data.request.model } : {}),
          })
          break
        case 'request.chunk':
          pushChunk(data.chunk, data.requestId, data.timestamp)
          break
        case 'request.ended':
          request.completedAt = data.completedAt
          if (adapterOptions.choiceIndex === undefined || adapterOptions.choiceIndex === data.choiceIndex) {
            request.firstTokenAt ??= data.firstTokenAt
          }
          if (data.completion && selectCompletionChoice(data.completion.choices ?? [], adapterOptions.choiceIndex)) {
            request.completion = snapshot({ ...(request.accumulator.getCompletion() ?? {}), ...data.completion })
          }
          request.status = data.status
          request.error = data.error
          notify([request])
          break
        case 'tool.pending':
        case 'tool.started':
        case 'tool.ended': {
          const toolEvent: CompletionTraceToolEvent = {
            id: data.toolCallId,
            name: data.name,
            input: data.input,
            startedAt: data.startedAt ?? data.timestamp,
            meta: { traceRequestId: data.requestId, turnId: data.turnId },
            ...(data.type === 'tool.ended'
              ? { output: data.output, completedAt: data.completedAt, status: data.status, error: data.error }
              : { status: data.type === 'tool.pending' ? 'pending' : 'running' }),
          }
          if (data.type === 'tool.ended') collector.recordToolResult(toolEvent)
          else collector.recordToolCall(toolEvent)
          break
        }
        case 'tool.preparation.ended': {
          const toolEvent: CompletionTraceToolEvent = {
            id: data.toolCallId,
            name: data.name,
            input: data.input,
            startedAt: data.timestamp,
            completedAt: data.timestamp,
            status: data.status,
            error: data.error,
            meta: { traceRequestId: data.requestId, turnId: data.turnId },
          }
          collector.recordToolCall(toolEvent)
          collector.recordToolResult(toolEvent)
          break
        }
      }
    },

    getItems(): readonly TraceItem[] {
      return readItems(getItems())
    },

    getTimestamp(): number {
      return now()
    },

    subscribe(listener): () => void {
      listeners.add(listener)
      deliver(listener, getItems())
      return () => listeners.delete(listener)
    },

    start(nextInput = {}): void {
      activeTurns.clear()
      requestCount = 0
      currentTurnId = `collector-turn-${++turnCount}`
      requests.length = 0
      requestItemsCache.clear()
      currentRequest = undefined
      toolItems = []
      startRequest(nextInput)
    },

    beginTurn(nextInput = {}): void {
      currentTurnId = `collector-turn-${++turnCount}`
      currentRequest = undefined
      startRequest(nextInput)
    },

    updateRequest(nextInput = {}): void {
      const request = ensureRequest(nextInput.requestId)
      request.input = {
        ...request.input,
        ...snapshot(nextInput),
        startedAt: request.input.startedAt ?? nextInput.startedAt ?? now(),
      }
      notify([request])
    },

    startRequest,

    pushChunk,

    recordToolCall(event): void {
      const request = ensureRequest(
        typeof event.meta?.traceRequestId === 'string' ? event.meta.traceRequestId : undefined,
      )
      const requestKey = request.input.requestId ?? `request-${requests.indexOf(request) + 1}`
      const type = adapterOptions.typeMap?.toolCall ?? 'tool_call'
      if (typeof event.meta?.turnId === 'string') request.turnId = event.meta.turnId
      toolItems = mergeToolEvent(toolItems, immutableSnapshot(eventItem('call', event, now, requestKey, type)))
      notify(requestsInSameTurn(requestKey))
    },

    recordToolResult(event): void {
      const request = ensureRequest(
        typeof event.meta?.traceRequestId === 'string' ? event.meta.traceRequestId : undefined,
      )
      const requestKey = request.input.requestId ?? `request-${requests.indexOf(request) + 1}`
      const type = adapterOptions.typeMap?.toolResult ?? 'tool_call_output'
      if (typeof event.meta?.turnId === 'string') request.turnId = event.meta.turnId
      const result = immutableSnapshot(eventItem('result', event, now, requestKey, type))
      toolItems = toolItems.map((item) => {
        if (
          (item.details?.status !== 'pending' && item.details?.status !== 'running') ||
          item.meta?.toolCallId !== event.id ||
          (item.details?.status === 'running' && item.meta?.traceRequestId !== requestKey) ||
          turnForRequestId(String(item.meta?.traceRequestId ?? '')) !== requestTurnKey(request)
        )
          return item
        // Settle the call alongside its result, including restored approvals.
        const endTime = ensureEnd(Number(item.startTime), Number(result.endTime))
        return immutableSnapshot({
          ...item,
          endTime,
          details: {
            ...item.details,
            status: result.details?.status,
            ...(event.error === undefined ? {} : { error: event.error }),
            timing: { ...item.details.timing, totalMs: endTime - Number(item.startTime) },
          },
        })
      })
      toolItems = mergeToolEvent(toolItems, result)
      notify(requestsInSameTurn(requestKey))
    },

    complete(finalCompletion, requestId): void {
      const request = ensureRequest(requestId)
      if (finalCompletion && request.completion === undefined) request.completion = snapshot(finalCompletion)
      if (request.status !== 'running') {
        if (finalCompletion) notify([request])
        return
      }
      request.completedAt = now()
      request.status = 'success'
      notify([request])
    },

    fail(nextError, requestId): void {
      const request = ensureRequest(requestId)
      if (request.status !== 'running' && request.status !== 'success') return
      request.completedAt ??= now()
      request.status = 'error'
      request.error = nextError
      notify([request])
    },

    cancel(reason, requestId, completion): void {
      const request = findRequest(requestId)
      if (!request || request.status !== 'running') return
      const completedAt = now()
      const choice = completion && selectCompletionChoice(completion.choices ?? [], adapterOptions.choiceIndex)
      if (completion && choice) {
        // A committed message is a full snapshot, so replace rather than append it.
        request.completion = snapshot({ ...(request.accumulator.getCompletion() ?? {}), ...completion })
        if (request.firstTokenAt === undefined && hasMeaningfulChunk(request.completion, choice.index ?? 0)) {
          request.firstTokenAt = completedAt
        }
      }
      request.completedAt = completedAt
      request.status = 'cancelled'
      request.error = reason
      notify([request])
    },

    reset(): void {
      activeTurns.clear()
      requestCount = 0
      currentTurnId = undefined
      requests.length = 0
      requestItemsCache.clear()
      currentRequest = undefined
      toolItems = []
      cachedItems = []
      notify(undefined, true)
    },

    clearHistory(): void {
      const retainedTurns = new Set(activeTurns)
      for (const request of requests) {
        if (request.status === 'running') retainedTurns.add(requestTurnKey(request))
      }
      for (const tool of toolItems) {
        if (tool.details?.status === 'pending' || tool.details?.status === 'running') {
          const hasResult = toolItems.some(
            (item) =>
              item.meta?.traceKind === 'toolResult' &&
              item.meta?.toolCallId === tool.meta?.toolCallId &&
              item.meta?.traceRequestId === tool.meta?.traceRequestId,
          )
          const request = requests.find((item) => item.input.requestId === tool.meta?.traceRequestId)
          if (!hasResult && request) retainedTurns.add(requestTurnKey(request))
        }
      }
      const retained = requests.filter((request) => retainedTurns.has(requestTurnKey(request)))
      const retainedIds = new Set(retained.map((request) => request.input.requestId))
      requests.splice(0, requests.length, ...retained)
      if (currentRequest && !retained.includes(currentRequest)) currentRequest = retained.at(-1)
      toolItems = toolItems.filter((item) => retainedIds.has(String(item.meta?.traceRequestId)))
      notify(undefined, true)
    },
  }

  return collector
}
