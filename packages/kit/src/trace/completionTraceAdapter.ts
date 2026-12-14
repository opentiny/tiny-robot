import type {
  CompletionChoiceLike,
  CompletionLike,
  CompletionMessageLike,
  CompletionToolCallLike,
  CompletionTraceAdapter,
  CompletionTraceAdapterOptions,
  CompletionTraceInput,
  CompletionTraceItemKind,
  TraceDetails,
  TraceItem,
  TraceItemStatus,
  TraceTool,
  TraceUsage,
} from './completionTraceTypes'

const DEFAULT_TYPES: Record<CompletionTraceItemKind, string> = {
  request: 'model_request',
  message: 'message',
  reasoning: 'analysis',
  toolCall: 'tool_call',
  toolResult: 'tool_call_output',
}

const EPOCH_SECONDS_THRESHOLD = 100_000_000_000
const FALLBACK_TOOL_INDEX = Symbol('completion-trace-fallback-tool-index')

type IndexedCompletionToolCall = CompletionToolCallLike & { [FALLBACK_TOOL_INDEX]?: boolean }

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function textValue(value: unknown): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    return value
      .map((part) => {
        if (typeof part === 'string') return part
        if (isRecord(part) && typeof part.text === 'string') return part.text
        return ''
      })
      .filter(Boolean)
      .join('')
  }
  try {
    const serialized = JSON.stringify(value)
    return serialized === undefined ? String(value) : serialized
  } catch {
    return String(value)
  }
}

function parseTime(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (value instanceof Date) {
    const timestamp = value.getTime()
    return Number.isFinite(timestamp) ? timestamp : undefined
  }
  if (typeof value === 'string') {
    const timestamp = Date.parse(value)
    return Number.isFinite(timestamp) ? timestamp : undefined
  }
  return undefined
}

function toMilliseconds(value: unknown): number | undefined {
  const timestamp = parseTime(value)
  return timestamp
}

function toEpochMilliseconds(value: unknown): number | undefined {
  const timestamp = parseTime(value)
  if (timestamp === undefined) return undefined
  return typeof value === 'number' && Math.abs(timestamp) < EPOCH_SECONDS_THRESHOLD ? timestamp * 1000 : timestamp
}

function nonDecreasing(start: number, end: number | undefined): number {
  return Math.max(start, end ?? start)
}

function normalizeUsage(value: unknown): TraceUsage | undefined {
  if (!isRecord(value)) return undefined
  const usage: Record<string, unknown> = {}
  const inputTokens = value.prompt_tokens ?? value.input_tokens
  const outputTokens = value.completion_tokens ?? value.output_tokens
  const reasoningTokens = value.reasoning_tokens ?? value.reasoningTokens
  const totalTokens = value.total_tokens ?? value.totalTokens

  if (typeof inputTokens === 'number') usage.inputTokens = inputTokens
  if (typeof outputTokens === 'number') usage.outputTokens = outputTokens
  if (typeof reasoningTokens === 'number') usage.reasoningTokens = reasoningTokens
  if (typeof totalTokens === 'number') usage.totalTokens = totalTokens

  for (const [key, item] of Object.entries(value)) {
    if (!(key in usage) && !['prompt_tokens', 'input_tokens', 'completion_tokens', 'output_tokens'].includes(key)) {
      usage[key] = item
    }
  }

  return Object.keys(usage).length ? (usage as TraceUsage) : undefined
}

function parseArguments(value: unknown): unknown {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

function validChoicePart(value: unknown): value is CompletionMessageLike {
  if (!isRecord(value) || Object.keys(value).length === 0) return false
  return Object.values(value).some(Boolean)
}

function hasMeaningfulValue(value: unknown): boolean {
  if (typeof value === 'string') return value.length > 0
  if (Array.isArray(value)) return value.length > 0
  return value !== undefined && value !== null
}

function hasMeaningfulOutput(value: unknown): boolean {
  if (typeof value === 'string') return value.length > 0
  if (Array.isArray(value)) return value.some(hasMeaningfulOutput)
  if (isRecord(value)) {
    return Object.entries(value).some(
      ([key, item]) => !['id', 'index', 'role', 'type'].includes(key) && hasMeaningfulOutput(item),
    )
  }
  return typeof value === 'number' || typeof value === 'boolean'
}

function hasMeaningfulToolCalls(value: unknown): boolean {
  if (!Array.isArray(value)) return false
  return value.some((toolCall) => {
    if (!isRecord(toolCall)) return false
    const functionCall = isRecord(toolCall.function) ? toolCall.function : undefined
    return Boolean(
      hasMeaningfulOutput(functionCall?.name) ||
      hasMeaningfulOutput(functionCall?.arguments) ||
      hasMeaningfulOutput(toolCall.result),
    )
  })
}

export type CompletionChoiceCandidate = {
  readonly index?: number
  readonly delta?: unknown
  readonly message?: unknown
  readonly finish_reason?: string | null
}

export function hasMeaningfulCompletionChoice(choice: CompletionChoiceCandidate | undefined): boolean {
  if (!choice) return false
  return [choice.delta, choice.message].some((part) => {
    if (!isRecord(part)) return false
    if (hasMeaningfulOutput(part.content) || hasMeaningfulOutput(part.reasoning_content)) return true
    if (hasMeaningfulToolCalls(part.tool_calls)) return true
    return Object.entries(part).some(
      ([key, value]) =>
        !['role', 'content', 'reasoning_content', 'tool_calls'].includes(key) && hasMeaningfulOutput(value),
    )
  })
}

export function selectCompletionChoice<T extends CompletionChoiceCandidate>(
  choices: readonly T[],
  requestedIndex?: number,
): T | undefined {
  if (!choices.length) return undefined
  if (requestedIndex !== undefined) {
    return (
      choices.find((choice) => choice.index === requestedIndex) ??
      (requestedIndex === 0 ? choices.find((choice) => choice.index === undefined) : undefined)
    )
  }
  const primary = choices.find((choice) => choice.index === 0)
  if (primary && hasMeaningfulCompletionChoice(primary)) return primary
  const meaningful = choices.find(hasMeaningfulCompletionChoice)
  return meaningful ?? primary ?? choices[0]
}

/** Retain provisional fragments without selecting a response until it produces output. */
export function createCompletionChoiceBuffer<
  T extends CompletionChoiceCandidate,
  Chunk extends { readonly choices?: readonly T[] } = { readonly choices?: readonly T[] },
>(
  requestedIndex?: number,
  snapshot: (chunk: Chunk) => Chunk = (chunk) => chunk,
): {
  push: (chunk: Chunk) => readonly { choice: T; chunk: Chunk }[]
  getChoiceIndex: () => number | undefined
  getLastChoice: () => T | undefined
} {
  let choiceIndex = requestedIndex
  const pending = new Map<number, { choice: T; chunk: Chunk }[]>()
  const lastChoices = new Map<number, T>()

  const remember = (choice: T): void => {
    const index = choice.index ?? 0
    const previous = lastChoices.get(index)
    lastChoices.set(
      index,
      previous?.finish_reason != null && choice.finish_reason == null
        ? { ...choice, finish_reason: previous.finish_reason }
        : choice,
    )
  }

  return {
    push: (chunk) => {
      const candidate = selectCompletionChoice(chunk.choices ?? [], choiceIndex)
      if (choiceIndex === undefined) {
        if (!candidate || !hasMeaningfulCompletionChoice(candidate)) {
          const saved = snapshot(chunk)
          for (const choice of saved.choices ?? []) {
            const index = choice.index ?? 0
            const buffered = pending.get(index) ?? []
            buffered.push({ choice, chunk: saved })
            pending.set(index, buffered)
            remember(choice)
          }
          return []
        }
        choiceIndex = candidate.index ?? 0
        const buffered = pending.get(choiceIndex) ?? []
        pending.clear()
        lastChoices.clear()
        remember(candidate)
        return [...buffered, { choice: candidate, chunk }]
      }
      if (!candidate) return []
      remember(candidate)
      return [{ choice: candidate, chunk }]
    },
    getChoiceIndex: () => choiceIndex,
    getLastChoice: () =>
      choiceIndex === undefined ? selectCompletionChoice([...lastChoices.values()]) : lastChoices.get(choiceIndex),
  }
}

function mergeToolArguments(existing: unknown, incoming: unknown): unknown {
  if (!hasMeaningfulValue(existing)) return incoming
  if (!hasMeaningfulValue(incoming)) return existing
  if (typeof existing !== 'string' || typeof incoming !== 'string') return existing
  if (existing === incoming || incoming.startsWith(existing)) return incoming
  if (existing.startsWith(incoming)) return existing
  return `${existing}${incoming}`
}

function findToolCallIndex(
  current: readonly CompletionToolCallLike[],
  incoming: CompletionToolCallLike,
  fallbackIndex: number,
  allowIdentifiedFallback = false,
): number {
  if (incoming.id) {
    const idIndex = current.findIndex((toolCall) => toolCall.id === incoming.id)
    if (idIndex >= 0) return idIndex
    if (typeof incoming.index !== 'number') return -1
    return current.findIndex((toolCall, index) => !toolCall.id && (toolCall.index ?? index) === incoming.index)
  }
  const idlessIndex = current.findIndex(
    (toolCall, index) => !toolCall.id && (toolCall.index ?? index) === fallbackIndex,
  )
  if (idlessIndex >= 0) return idlessIndex
  if (typeof incoming.index === 'number' || allowIdentifiedFallback) {
    return current.findIndex((toolCall, index) => (toolCall.index ?? index) === fallbackIndex)
  }
  return -1
}

function nextAvailableToolIndex(current: readonly CompletionToolCallLike[], preferredIndex: number): number {
  const usedIndexes = new Set(current.map((toolCall, index) => toolCall.index ?? index))
  let nextIndex = preferredIndex
  while (usedIndexes.has(nextIndex)) nextIndex += 1
  return nextIndex
}

function mergeChoiceToolCalls(
  messageToolCalls: readonly CompletionToolCallLike[] = [],
  deltaToolCalls: readonly CompletionToolCallLike[] = [],
  fallbackIndexByPosition: Map<number, number>,
): CompletionToolCallLike[] {
  const merged = messageToolCalls.map((toolCall) => ({ ...toolCall }))
  for (const [position, incoming] of deltaToolCalls.entries()) {
    const idMatchedCall = incoming.id ? merged.find((toolCall) => toolCall.id === incoming.id) : undefined
    const incomingIndex =
      typeof incoming.index === 'number'
        ? incoming.index
        : (idMatchedCall?.index ?? fallbackIndexByPosition.get(position) ?? nextAvailableToolIndex(merged, position))
    if (typeof incoming.index === 'number' || !idMatchedCall) fallbackIndexByPosition.set(position, incomingIndex)
    const indexedIncoming: IndexedCompletionToolCall =
      typeof incoming.index === 'number' ? incoming : { ...incoming, index: incomingIndex, [FALLBACK_TOOL_INDEX]: true }
    const existingIndex = findToolCallIndex(merged, indexedIncoming, incomingIndex)
    if (existingIndex < 0) {
      merged.push(indexedIncoming)
      continue
    }

    const existing = merged[existingIndex]!
    const existingFunction = existing.function ?? {}
    const incomingFunction = indexedIncoming.function ?? {}
    const argumentsValue = mergeToolArguments(existingFunction.arguments, incomingFunction.arguments)
    merged[existingIndex] = {
      ...existing,
      ...indexedIncoming,
      index:
        typeof incoming.index === 'number' ? incoming.index : (idMatchedCall?.index ?? existing.index ?? incomingIndex),
      function: {
        ...existingFunction,
        ...incomingFunction,
        ...(argumentsValue === undefined ? {} : { arguments: argumentsValue }),
      },
    }
  }
  return merged
}

function mergeChoicePart(
  choice: CompletionChoiceLike,
  fallbackIndexByPosition: Map<number, number>,
): CompletionMessageLike | undefined {
  const delta = validChoicePart(choice.delta) ? choice.delta : undefined
  const message = validChoicePart(choice.message) ? choice.message : undefined
  if (!delta && !message) return undefined

  const merged: Record<string, unknown> = { ...(message ?? {}), ...(delta ?? {}) }
  for (const key of ['content', 'reasoning_content'] as const) {
    const deltaValue = delta?.[key]
    const messageValue = message?.[key]
    if (!hasMeaningfulValue(deltaValue) && messageValue !== undefined) merged[key] = messageValue
  }
  if (message?.tool_calls !== undefined || delta?.tool_calls !== undefined) {
    merged.tool_calls = mergeChoiceToolCalls(message?.tool_calls, delta?.tool_calls, fallbackIndexByPosition)
  }
  return merged as CompletionMessageLike
}

function messageMetadata(message: CompletionMessageLike): Record<string, unknown> {
  return isRecord(message.metadata) ? message.metadata : {}
}

function messageTime(message: CompletionMessageLike, fallbackStart: number): { start: number; end: number } {
  const metadata = messageMetadata(message)
  const start =
    toMilliseconds(metadata.startedAt) ??
    toEpochMilliseconds(metadata.createdAt) ??
    toMilliseconds(metadata.firstTokenAt) ??
    fallbackStart
  const end = nonDecreasing(
    start,
    toEpochMilliseconds(metadata.completedAt) ??
      toEpochMilliseconds(metadata.updatedAt) ??
      toEpochMilliseconds(metadata.endedAt),
  )
  return { start, end }
}

function inferMessageContext(messages: readonly CompletionMessageLike[]): {
  start?: number
  end?: number
  model?: string
  usage?: TraceUsage
} {
  const starts: number[] = []
  const ends: number[] = []
  let model: string | undefined
  let usage: TraceUsage | undefined

  for (const message of messages) {
    const metadata = messageMetadata(message)
    const start =
      toMilliseconds(metadata.startedAt) ??
      toEpochMilliseconds(metadata.createdAt) ??
      toMilliseconds(metadata.firstTokenAt)
    const end =
      toEpochMilliseconds(metadata.completedAt) ??
      toEpochMilliseconds(metadata.updatedAt) ??
      toEpochMilliseconds(metadata.endedAt)
    if (start !== undefined) starts.push(start)
    if (end !== undefined) ends.push(end)
    if (!model && typeof metadata.model === 'string') model = metadata.model
    usage = normalizeUsage(metadata.usage) ?? usage
  }

  return {
    start: starts.length ? Math.min(...starts) : undefined,
    end: ends.length ? Math.max(...ends) : undefined,
    model,
    usage,
  }
}

function isCompletionList(value: CompletionLike | readonly CompletionLike[]): value is readonly CompletionLike[] {
  return Array.isArray(value)
}

function completionList(input: CompletionTraceInput): CompletionLike[] {
  const completion = input.completion
  if (!completion) return []
  return isCompletionList(completion) ? [...completion] : [completion]
}

/** Resolve the engine's default choice once, then keep aggregating only that choice. */
export function resolveCompletionChoiceIndex(completions: readonly CompletionLike[], requestedIndex?: number): number {
  if (requestedIndex !== undefined) return requestedIndex
  const choices = createCompletionChoiceBuffer<CompletionChoiceLike>()
  for (const completion of completions) {
    choices.push(completion)
    const index = choices.getChoiceIndex()
    if (index !== undefined) return index
  }
  return choices.getLastChoice()?.index ?? 0
}

function mergeToolCalls(
  current: CompletionToolCallLike[],
  incoming: readonly CompletionToolCallLike[] | undefined,
  fallbackIndexByPosition: Map<number, number>,
): CompletionToolCallLike[] {
  if (!incoming?.length) return current
  for (const [position, toolCall] of incoming.entries()) {
    const indexedToolCall = toolCall as IndexedCompletionToolCall
    const hasFallbackIndex = indexedToolCall[FALLBACK_TOOL_INDEX] === true
    const idMatchedIndex = toolCall.id ? current.findIndex((item) => item.id === toolCall.id) : -1
    const idMatchedCall = idMatchedIndex < 0 ? undefined : current[idMatchedIndex]
    const index =
      hasFallbackIndex && idMatchedCall?.index !== undefined ? idMatchedCall.index : (toolCall.index ?? position)
    if (hasFallbackIndex && idMatchedCall?.index !== undefined)
      fallbackIndexByPosition.set(position, idMatchedCall.index)
    const existingIndex = idMatchedIndex >= 0 ? idMatchedIndex : findToolCallIndex(current, toolCall, index, true)
    const normalizedToolCall: IndexedCompletionToolCall = { ...indexedToolCall }
    delete normalizedToolCall[FALLBACK_TOOL_INDEX]
    if (existingIndex < 0) {
      current.push({ ...normalizedToolCall, index })
      continue
    }

    const existing = current[existingIndex]!
    const existingFunction = existing.function ?? {}
    const incomingFunction = normalizedToolCall.function ?? {}
    current[existingIndex] = {
      ...existing,
      ...normalizedToolCall,
      index: hasFallbackIndex ? (existing.index ?? index) : (toolCall.index ?? existing.index ?? index),
      function: {
        ...existingFunction,
        ...incomingFunction,
        ...(incomingFunction.arguments !== undefined && existingFunction.arguments !== undefined
          ? { arguments: `${existingFunction.arguments}${incomingFunction.arguments}` }
          : {}),
      },
    }
  }
  return current
}

interface AggregatedCompletion {
  id?: string
  created?: number
  model?: string
  usage?: Record<string, unknown>
  finishReason?: string | null
  message?: CompletionMessageLike
}

interface CompletionAccumulator {
  push: (completion: CompletionLike) => void
  getChoiceIndex: () => number | undefined
  getFallbackChoiceIndex: () => number | undefined
  getAggregate: () => AggregatedCompletion
  hasChunks: () => boolean
}

function createCompletionAccumulator(requestedChoiceIndex?: number): CompletionAccumulator {
  const result: AggregatedCompletion = {}
  const message: Record<string, unknown> = {}
  let toolCalls: CompletionToolCallLike[] = []
  const fallbackIndexByPosition = new Map<number, number>()
  const choices = createCompletionChoiceBuffer<CompletionChoiceLike>(requestedChoiceIndex)
  let hasChunks = false

  const mergeChoice = (choice: CompletionChoiceLike): void => {
    const part = mergeChoicePart(choice, fallbackIndexByPosition)
    if (!part) return
    for (const [key, value] of Object.entries(part)) {
      if (key === 'tool_calls') continue
      if (value === undefined) continue
      if (key === 'content' || key === 'reasoning_content') {
        message[key] = `${message[key] ?? ''}${textValue(value)}`
      } else if (message[key] === undefined) {
        message[key] = value
      }
    }
    toolCalls = mergeToolCalls(toolCalls, part.tool_calls, fallbackIndexByPosition)
  }

  const push = (completion: CompletionLike): void => {
    hasChunks = true
    if (result.id === undefined && completion.id !== undefined) result.id = completion.id
    if (result.created === undefined && completion.created !== undefined) result.created = completion.created
    if (result.model === undefined && completion.model !== undefined) result.model = completion.model
    if (completion.usage) result.usage = { ...(result.usage ?? {}), ...completion.usage }

    for (const { choice } of choices.push(completion)) mergeChoice(choice)
  }

  const getAggregate = (): AggregatedCompletion => {
    result.finishReason = choices.getLastChoice()?.finish_reason
    if (toolCalls.length) message.tool_calls = toolCalls
    if (Object.keys(message).length) result.message = message as CompletionMessageLike
    return result
  }

  return {
    push,
    getChoiceIndex: choices.getChoiceIndex,
    getFallbackChoiceIndex: () => {
      const choice = choices.getLastChoice()
      return choice ? (choice.index ?? 0) : undefined
    },
    getAggregate,
    hasChunks: () => hasChunks,
  }
}

/** Incrementally accumulates stream chunks for the collector without reprocessing history. */
export function createCompletionTraceAccumulator(requestedChoiceIndex?: number): {
  push: (completion: CompletionLike) => void
  getChoiceIndex: () => number | undefined
  getCompletion: () => CompletionLike | undefined
} {
  const accumulator = createCompletionAccumulator(requestedChoiceIndex)

  return {
    push: accumulator.push,
    getChoiceIndex: accumulator.getChoiceIndex,
    getCompletion: () => {
      if (!accumulator.hasChunks()) return undefined
      const aggregate = accumulator.getAggregate()
      const choiceIndex = accumulator.getChoiceIndex() ?? accumulator.getFallbackChoiceIndex()
      return {
        ...(aggregate.id === undefined ? {} : { id: aggregate.id }),
        ...(aggregate.created === undefined ? {} : { created: aggregate.created }),
        ...(aggregate.model === undefined ? {} : { model: aggregate.model }),
        ...(aggregate.usage === undefined ? {} : { usage: aggregate.usage }),
        choices:
          choiceIndex === undefined
            ? []
            : [
                {
                  index: choiceIndex,
                  ...(aggregate.message === undefined ? {} : { message: aggregate.message }),
                  ...(aggregate.finishReason === undefined ? {} : { finish_reason: aggregate.finishReason }),
                },
              ],
      }
    },
  }
}

function aggregateCompletion(completions: readonly CompletionLike[], choiceIndex: number): AggregatedCompletion {
  const accumulator = createCompletionAccumulator(choiceIndex)
  for (const completion of completions) accumulator.push(completion)
  return accumulator.getAggregate()
}

function createIdFactory(prefix: string) {
  const used = new Set<string>()
  return (candidate: string): string => {
    const base = candidate || `${prefix}:item`
    if (!used.has(base)) {
      used.add(base)
      return base
    }
    let suffix = 2
    while (used.has(`${base}:${suffix}`)) suffix += 1
    const next = `${base}:${suffix}`
    used.add(next)
    return next
  }
}

function resolveDetails(
  message: CompletionMessageLike,
  start: number,
  end: number,
  model: string | undefined,
  usage: TraceUsage | undefined,
  status: TraceItemStatus | undefined,
): TraceDetails {
  const metadata = messageMetadata(message)
  const completedAt = toEpochMilliseconds(metadata.completedAt)
  const timing: TraceDetails['timing'] = {
    totalMs: end - start,
    ...(completedAt === undefined ? {} : { completedAt }),
    ...(toMilliseconds(metadata.firstTokenAt) === undefined
      ? {}
      : {
          firstTokenAt: toMilliseconds(metadata.firstTokenAt),
          ttftMs: Math.max(0, toMilliseconds(metadata.firstTokenAt)! - start),
        }),
    ...(end > start && toMilliseconds(metadata.firstTokenAt) !== undefined
      ? { generationMs: Math.max(0, end - toMilliseconds(metadata.firstTokenAt)!) }
      : {}),
  }
  return {
    ...(status ? { status } : {}),
    source: message.role,
    ...(model ? { model } : {}),
    preview: message.content,
    ...(usage ? { usage } : {}),
    timing,
  }
}

function toolDetails(toolCall: CompletionToolCallLike): TraceTool {
  return {
    name: toolCall.function?.name ?? toolCall.id ?? 'tool',
    input: parseArguments(toolCall.function?.arguments),
    ...(toolCall.result === undefined ? {} : { output: toolCall.result }),
  }
}

function itemType(options: CompletionTraceAdapterOptions, kind: CompletionTraceItemKind): string {
  return options.typeMap?.[kind] ?? DEFAULT_TYPES[kind]
}

function addMessageItems(
  items: TraceItem[],
  messages: readonly CompletionMessageLike[],
  options: CompletionTraceAdapterOptions,
  id: (candidate: string) => string,
  fallbackStart: number,
  model: string | undefined,
  usage: TraceUsage | undefined,
  status: TraceItemStatus | undefined,
  traceSource: 'message' | 'completion',
): void {
  messages.forEach((message, index) => {
    const role = message.role ?? 'message'
    const times = messageTime(message, fallbackStart)
    const metadata = messageMetadata(message)
    const messageId = id(message.id ?? (typeof metadata.id === 'string' ? metadata.id : `${role}-${index}`))
    const messageUsage = normalizeUsage(metadata.usage) ?? (role === 'assistant' ? usage : undefined)
    const messageStatus = role === 'assistant' ? (status ?? 'success') : undefined

    items.push({
      id: messageId,
      type:
        role === 'assistant'
          ? itemType(options, 'message')
          : role === 'tool'
            ? itemType(options, 'toolResult')
            : role === 'system'
              ? 'info'
              : itemType(options, 'message'),
      label: role,
      message: textValue(message.content),
      startTime: times.start,
      endTime: times.end,
      details: {
        ...resolveDetails(message, times.start, times.end, model, messageUsage, messageStatus),
        ...(role === 'tool'
          ? {
              tool: {
                name: message.name ?? message.tool_call_id ?? 'tool',
                output: message.content,
              },
            }
          : {}),
      },
      meta: {
        ...metadata,
        ...(role === 'tool' && message.tool_call_id
          ? { toolCallId: message.tool_call_id, traceSource, traceKind: 'toolResult' }
          : {}),
      },
    })

    const reasoning = textValue(message.reasoning_content)
    if (options.includeReasoning !== false && reasoning) {
      items.push({
        id: id(`${messageId}:reasoning`),
        type: itemType(options, 'reasoning'),
        label: 'reasoning',
        message: reasoning,
        startTime: times.start,
        endTime: times.end,
        details: {
          status: messageStatus,
          source: role,
          model,
          preview: reasoning,
          timing: { totalMs: times.end - times.start },
        },
      })
    }

    if (options.includeToolCalls !== false) {
      for (const [toolIndex, toolCall] of (message.tool_calls ?? []).entries()) {
        const tool = toolDetails(toolCall)
        items.push({
          id: id(`${messageId}:tool:${toolCall.id ?? toolIndex}`),
          type: itemType(options, 'toolCall'),
          label: 'tool',
          message: `${tool.name} ${textValue(tool.input)}`.trim(),
          startTime: times.start,
          endTime: times.end,
          details: {
            status: toolCall.result === undefined ? 'pending' : 'success',
            source: role,
            model,
            tool,
            input: tool.input,
            output: tool.output,
            timing: { totalMs: times.end - times.start },
          },
          meta: { toolCallId: toolCall.id, traceSource, traceKind: 'toolCall' },
        })
      }
    }
  })
}

export function createCompletionTraceAdapter(options: CompletionTraceAdapterOptions = {}): CompletionTraceAdapter {
  return {
    convert(input): TraceItem[] {
      const completions = completionList(input)
      const aggregate = aggregateCompletion(completions, resolveCompletionChoiceIndex(completions, options.choiceIndex))
      const completionMessage = aggregate.message
      const messageContext = inferMessageContext(input.messages ?? [])
      const model = input.model ?? aggregate.model ?? messageContext.model
      const responseStart = toEpochMilliseconds(aggregate.created)
      const explicitStart = toMilliseconds(input.startedAt)
      const explicitFirstToken = toMilliseconds(input.firstTokenAt)
      const explicitEnd = toMilliseconds(input.completedAt)
      const start = explicitStart ?? responseStart ?? messageContext.start ?? explicitFirstToken ?? 0
      const end = nonDecreasing(
        start,
        explicitEnd ??
          explicitFirstToken ??
          (explicitStart === undefined ? (responseStart ?? messageContext.end) : undefined),
      )
      const usage = normalizeUsage(aggregate.usage) ?? messageContext.usage
      const completionFinished =
        (aggregate.finishReason !== undefined && aggregate.finishReason !== null) ||
        completions.some((completion) => completion.object === 'chat.completion')
      const responseStatus: TraceItemStatus | undefined =
        input.status ?? (completionFinished ? 'success' : completions.length ? 'running' : undefined)
      const id = createIdFactory(options.idPrefix ?? input.requestId ?? aggregate.id ?? 'completion-trace')
      const items: TraceItem[] = []

      if (
        options.includeRequest !== false &&
        (input.messages?.length || completions.length || input.error !== undefined)
      ) {
        const timing: Record<string, unknown> = { totalMs: end - start }
        if (explicitFirstToken !== undefined) {
          timing.firstTokenAt = explicitFirstToken
          timing.ttftMs = Math.max(0, explicitFirstToken - start)
          timing.generationMs = Math.max(0, end - explicitFirstToken)
        }
        if (explicitEnd !== undefined) timing.completedAt = explicitEnd
        if (usage?.outputTokens && timing.generationMs) {
          timing.throughput = usage.outputTokens / (Number(timing.generationMs) / 1000)
        }
        items.push({
          id: id(`${options.idPrefix ?? input.requestId ?? aggregate.id ?? 'completion-trace'}:request`),
          type: itemType(options, 'request'),
          label: 'model',
          message: model ? `Request ${model}` : 'Model request',
          startTime: start,
          endTime: end,
          details: {
            status: responseStatus,
            source: input.requestId,
            model,
            request: input.messages,
            usage,
            timing,
            ...(input.error === undefined ? {} : { error: input.error }),
          },
          meta: { ...input.meta },
        })
      }

      addMessageItems(items, input.messages ?? [], options, id, start, model, undefined, undefined, 'message')
      if (completionMessage) {
        addMessageItems(
          items,
          [
            {
              ...completionMessage,
              role: completionMessage.role ?? 'assistant',
              metadata: {
                ...messageMetadata(completionMessage),
                startedAt: start,
                ...(explicitFirstToken === undefined ? {} : { firstTokenAt: explicitFirstToken }),
                // The runtime metadata contract stores epoch seconds, while this
                // synthetic response uses an immutable ISO timestamp to retain milliseconds.
                completedAt: new Date(end).toISOString(),
              },
            },
          ],
          options,
          id,
          start,
          model,
          usage,
          responseStatus ?? 'success',
          'completion',
        )
      }
      return items
    },
  }
}

/** Convert one Chat Completions response (or stream snapshot) to trace items. */
export function completionToTraceItems(
  input: CompletionTraceInput,
  options: CompletionTraceAdapterOptions = {},
): TraceItem[] {
  return createCompletionTraceAdapter(options).convert(input)
}

export const toCompletionTraceItems = completionToTraceItems
