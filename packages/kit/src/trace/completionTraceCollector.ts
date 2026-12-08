import { completionToTraceItems, createCompletionTraceAccumulator } from './completionTraceAdapter'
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
} from './completionTraceTypes'

interface RequestRecord {
  input: CompletionTraceStartInput
  accumulator: ReturnType<typeof createCompletionTraceAccumulator>
  completion?: CompletionLike
  firstTokenAt?: number
  completedAt?: number
  status: TraceItemStatus
  error?: unknown
}

function snapshot<T>(value: T): T {
  const clone = (globalThis as { structuredClone?: <Value>(input: Value) => Value }).structuredClone
  if (clone) {
    try {
      return clone(value)
    } catch {
      // Fall back to a structural copy for non-cloneable extension fields.
    }
  }
  if (Array.isArray(value)) return value.map((item) => snapshot(item)) as T
  if (value instanceof Date) return new Date(value.getTime()) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, snapshot(item)]),
    ) as T
  }
  return value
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

function hasMeaningfulContent(value: unknown): boolean {
  if (typeof value === 'string') return value.length > 0
  if (Array.isArray(value)) return value.some(hasMeaningfulContent)
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return hasMeaningfulContent(record.text) || hasMeaningfulContent(record.content)
  }
  return false
}

function hasMeaningfulChunk(chunk: CompletionLike, choiceIndex: number): boolean {
  const choice = chunk.choices?.find((item) => (item.index ?? 0) === choiceIndex)
  if (!choice) return false

  for (const part of [choice.delta, choice.message]) {
    if (!part) continue
    if (hasMeaningfulContent(part.content) || hasMeaningfulContent(part.reasoning_content)) return true
    if (
      part.tool_calls?.some((toolCall) => {
        const args = toolCall.function?.arguments
        return typeof args === 'string' ? args.length > 0 : args !== undefined && args !== null
      })
    ) {
      return true
    }
  }
  return false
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
  const requestItemsCache = new Map<RequestRecord, readonly TraceItem[]>()
  let currentRequest: RequestRecord | undefined
  let toolItems: TraceItem[] = []
  let cachedItems: readonly TraceItem[] = []
  let itemsDirty = false

  const buildRequestItems = (request: RequestRecord, requestIndex: number): readonly TraceItem[] => {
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
              ? traceTurnKey(String(tool.meta?.traceRequestId ?? '')) === traceTurnKey(requestKey)
              : tool.meta?.traceRequestId === requestKey),
        )
      )
    })
    return requestItems.map((item) => ({
      ...item,
      id: `${requestKey}:${item.id}`,
      meta: { ...request.input.meta, ...item.meta, traceRequestId: requestKey },
    }))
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
    return sortItems([...items, ...(adapterOptions.includeToolCalls === false ? [] : toolItems)])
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
      try {
        listener(cachedItems)
      } catch {
        // A consumer update must not interrupt the model/tool lifecycle.
      }
    }
  }

  const startRequest = (nextInput: CompletionTraceStartInput = {}): void => {
    currentRequest = {
      input: { ...nextInput, startedAt: nextInput.startedAt ?? now() },
      accumulator: createCompletionTraceAccumulator(adapterOptions.choiceIndex),
      status: 'running',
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

  const ensureRequest = (requestId?: string): RequestRecord => {
    const request = findRequest(requestId)
    if (request) return request
    if (requestId) {
      startRequest({ requestId })
      return currentRequest!
    }
    return ensureStarted()
  }

  const collector: CompletionTraceCollector = {
    getItems(): readonly TraceItem[] {
      return getItems()
    },

    getTimestamp(): number {
      return now()
    },

    subscribe(listener): () => void {
      listeners.add(listener)
      try {
        listener(getItems())
      } catch {
        // Ignore an initial render failure from a consumer.
      }
      return () => listeners.delete(listener)
    },

    start(nextInput = {}): void {
      requests.length = 0
      requestItemsCache.clear()
      currentRequest = undefined
      toolItems = []
      startRequest(nextInput)
    },

    beginTurn(nextInput = {}): void {
      currentRequest = undefined
      startRequest(nextInput)
    },

    updateRequest(nextInput = {}): void {
      const request = ensureRequest(nextInput.requestId)
      request.input = {
        ...request.input,
        ...nextInput,
        startedAt: request.input.startedAt ?? nextInput.startedAt ?? now(),
      }
      notify([request])
    },

    startRequest,

    pushChunk(chunk, requestId): void {
      const request = ensureRequest(requestId)
      const chunkSnapshot = snapshot(chunk)
      request.accumulator.push(chunkSnapshot)
      const choiceIndex = request.accumulator.getChoiceIndex() ?? 0
      if (request.firstTokenAt === undefined && hasMeaningfulChunk(chunkSnapshot, choiceIndex)) {
        request.firstTokenAt = now()
      }
      notify([request])
    },

    recordToolCall(event): void {
      const request = ensureRequest(
        typeof event.meta?.traceRequestId === 'string' ? event.meta.traceRequestId : undefined,
      )
      const requestKey = request.input.requestId ?? `request-${requests.indexOf(request) + 1}`
      const type = adapterOptions.typeMap?.toolCall ?? 'tool_call'
      toolItems = mergeToolEvent(toolItems, eventItem('call', event, now, requestKey, type))
      notify(undefined, true)
    },

    recordToolResult(event): void {
      const request = ensureRequest(
        typeof event.meta?.traceRequestId === 'string' ? event.meta.traceRequestId : undefined,
      )
      const requestKey = request.input.requestId ?? `request-${requests.indexOf(request) + 1}`
      const type = adapterOptions.typeMap?.toolResult ?? 'tool_call_output'
      toolItems = mergeToolEvent(toolItems, eventItem('result', event, now, requestKey, type))
      notify(undefined, true)
    },

    complete(finalCompletion, requestId): void {
      const request = ensureRequest(requestId)
      if (finalCompletion && request.completion === undefined) request.completion = finalCompletion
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

    cancel(reason, requestId): void {
      const request = findRequest(requestId)
      if (!request || request.status !== 'running') return
      request.completedAt = now()
      request.status = 'cancelled'
      request.error = reason
      notify([request])
    },

    reset(): void {
      requests.length = 0
      requestItemsCache.clear()
      currentRequest = undefined
      toolItems = []
      cachedItems = []
      notify(undefined, true)
    },
  }

  return collector
}
