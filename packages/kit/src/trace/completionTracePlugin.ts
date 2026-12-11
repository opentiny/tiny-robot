import type { MessageEnginePlugin } from '../message/types'
import type { ToolCallTraceObserver } from '../message/plugins'
import { hasMeaningfulCompletionChoice, selectCompletionChoice } from './completionTraceAdapter'
import { snapshot } from './snapshot'
import type {
  CompletionLike,
  CompletionMessageLike,
  CompletionChoiceLike,
  CompletionToolCallLike,
  TraceSink,
  TraceEvent,
  TraceEventContext,
} from './completionTraceTypes'

interface TurnTraceState {
  turnId: string
  startedAt: number
  firstTokenAt?: number
  requestEnded: boolean
  requestCount: number
  requestStartPending?: boolean
  requestId: string
  currentTurn: readonly CompletionMessageLike[]
  toolStarts: Map<string, number>
  pendingTools: Map<string, TracedToolCall>
  reportedPendingTools: Set<string>
  completedToolIds: Set<string>
  cancelled: boolean
  superseded?: boolean
  response?: { message: CompletionMessageLike; choiceIndex: number }
}

// Recreating a paused engine transfers tracing for its turn to the new instance.
const activeSinkTurns = new WeakMap<TraceSink, Map<string, TurnTraceState>>()

type TraceEventData = TraceEvent extends infer Event
  ? Event extends TraceEventContext
    ? Omit<Event, 'turnId' | 'requestId' | 'timestamp'>
    : never
  : never

/** Internal engine handoff, available before chunk observers or cancellation hooks run. */
export const completionTraceResponse = Symbol('completion-trace-response')

interface CompletionTracePlugin extends MessageEnginePlugin {
  [completionTraceResponse]: (turnId: string | null, message: CompletionMessageLike, choiceIndex: number) => void
}

interface TracedToolCall {
  id: string
  name: string
  input: unknown
  startedAt?: number
  requestId: string
  pendingAt?: number
}

interface ToolTraceReference {
  requestId: string
  pendingAt: number
}

const toolTraceMetadataKey = '__tiny_robot_trace'

function toolTraceReference(message: CompletionMessageLike): ToolTraceReference | undefined {
  const reference = message.metadata?.[toolTraceMetadataKey] as Partial<ToolTraceReference> | undefined
  return reference && typeof reference.requestId === 'string' && typeof reference.pendingAt === 'number'
    ? (reference as ToolTraceReference)
    : undefined
}

interface TraceableToolPlugin extends MessageEnginePlugin {
  addToolCallTraceObserver?: (observer: ToolCallTraceObserver) => () => void
}

function parseToolArguments(value: unknown): unknown {
  if (typeof value !== 'string' || !value.trim()) return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

function normalizeToolCall(toolCall: unknown): CompletionToolCallLike {
  return toolCall as CompletionToolCallLike
}

function toolName(toolCall: unknown): string {
  const normalized = normalizeToolCall(toolCall)
  return normalized.function?.name ?? normalized.id ?? 'tool'
}

function toolArguments(toolCall: unknown): unknown {
  return parseToolArguments(normalizeToolCall(toolCall).function?.arguments)
}

function turnKey(turnId: string | null): string {
  return turnId ?? 'trace-turn'
}

function toolKey(turnId: string | null, toolCallId: string): string {
  return `${turnKey(turnId)}:${toolCallId}`
}

function completedToolKey(requestId: string, toolCallId: string): string {
  return `${requestId}:${toolCallId}`
}

function toolStatus(message: CompletionMessageLike, toolCallId: string): string | undefined {
  const state = message.state
  if (!state || typeof state !== 'object') return undefined
  const toolCallState = (state as { toolCall?: Record<string, { status?: unknown }> }).toolCall
  const status = toolCallState?.[toolCallId]?.status
  return typeof status === 'string' ? status : undefined
}

function isTerminalToolStatus(status: string | undefined): boolean {
  return status === 'success' || status === 'failed' || status === 'cancelled' || status === 'denied'
}

export function createCompletionTracePlugin(sink: TraceSink): CompletionTracePlugin {
  const turns = new Map<string, TurnTraceState>()
  const observerCleanups: Array<() => void> = []
  // A restored turn keeps its turn ID, but belongs to a new engine instance.
  const requestScope =
    globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  const requestId = (turnId: string | null, count: number): string =>
    `${turnKey(turnId)}:request-${requestScope}-${count}`

  const emit = (
    state: TurnTraceState,
    event: TraceEventData,
    timestamp = Date.now(),
    eventRequestId = state.requestId,
  ): void => {
    if (state.superseded) return
    try {
      const result = sink.record(snapshot({ ...event, turnId: state.turnId, requestId: eventRequestId, timestamp }))
      if (result) void Promise.resolve(result).catch(() => {})
    } catch {
      // Telemetry failures must not affect requests, tools, or cleanup.
    }
  }

  const releaseTurn = (state: TurnTraceState): void => {
    if (turns.get(state.turnId) === state) turns.delete(state.turnId)
    const active = activeSinkTurns.get(sink)
    if (active?.get(state.turnId) !== state) return
    active.delete(state.turnId)
    if (active.size === 0) activeSinkTurns.delete(sink)
  }

  const endRequest = (
    state: TurnTraceState,
    status: 'success' | 'error' | 'cancelled',
    error?: unknown,
    completion?: CompletionLike,
  ): void => {
    if (state.requestEnded) return
    state.requestEnded = true
    const completedAt = Date.now()
    emit(
      state,
      {
        type: 'request.ended',
        status,
        startedAt: state.startedAt,
        completedAt,
        durationMs: Math.max(0, completedAt - state.startedAt),
        firstTokenAt: state.firstTokenAt,
        choiceIndex: state.response?.choiceIndex,
        error,
        completion,
      },
      completedAt,
    )
  }

  const detachObservers = (): void => {
    for (const cleanup of observerCleanups) cleanup()
    observerCleanups.length = 0
  }

  const attachObservers = (plugins: readonly MessageEnginePlugin[]): void => {
    detachObservers()
    const observer: ToolCallTraceObserver = {
      onToolCallPending: (toolCall, context) => {
        const state = turns.get(turnKey(context.turnId))
        if (!state || state.cancelled || context.abortSignal.aborted) return
        const pendingAt = Date.now()
        const reference = { requestId: state.requestId, pendingAt }
        state.pendingTools.set(toolKey(context.turnId, toolCall.id), {
          id: toolCall.id,
          name: toolName(toolCall),
          input: toolArguments(toolCall),
          ...reference,
        })
        // Tool message metadata is persisted with the conversation, independently
        // of the new engine's upcoming Provider request.
        context.mutate('messages', () => {
          context.toolMessage.metadata ??= {}
          context.toolMessage.metadata[toolTraceMetadataKey] = reference
          state.reportedPendingTools.add(completedToolKey(state.requestId, toolCall.id))
          // Publish before message subscribers can cancel this pending call.
          emit(
            state,
            {
              type: 'tool.pending',
              toolCallId: toolCall.id,
              name: toolName(toolCall),
              input: toolArguments(toolCall),
            },
            pendingAt,
          )
        })
      },
      onToolCallStart: (toolCall, context) => {
        const state = turns.get(turnKey(context.turnId))
        if (!state || state.cancelled || context.abortSignal.aborted) return
        const startedAt = Date.now()
        const eventRequestId = toolTraceReference(context.toolMessage)?.requestId ?? state.requestId
        state.toolStarts.set(toolKey(context.turnId, toolCall.id), startedAt)
        state.pendingTools.set(toolKey(context.turnId, toolCall.id), {
          id: toolCall.id,
          name: toolName(toolCall),
          input: toolArguments(toolCall),
          startedAt,
          requestId: eventRequestId,
        })
        emit(
          state,
          {
            type: 'tool.started',
            toolCallId: toolCall.id,
            name: toolName(toolCall),
            input: toolArguments(toolCall),
            startedAt,
          },
          startedAt,
          eventRequestId,
        )
      },
      onToolCallEnd: (toolCall, context) => {
        const state = turns.get(turnKey(context.turnId))
        if (!state || state.cancelled) return
        const completedAt = Date.now()
        const key = toolKey(context.turnId, toolCall.id)
        const startedAt = state.toolStarts.get(key) ?? completedAt
        const eventRequestId =
          state.pendingTools.get(key)?.requestId ??
          toolTraceReference(context.toolMessage)?.requestId ??
          state.requestId
        if (state.completedToolIds.has(completedToolKey(eventRequestId, toolCall.id))) return
        state.toolStarts.delete(key)
        state.pendingTools.delete(key)
        state.completedToolIds.add(completedToolKey(eventRequestId, toolCall.id))
        emit(
          state,
          {
            type: 'tool.ended',
            toolCallId: toolCall.id,
            name: toolName(toolCall),
            input: toolArguments(toolCall),
            output: context.toolMessage.content,
            startedAt,
            completedAt,
            durationMs: Math.max(0, completedAt - startedAt),
            status: context.status,
            error: context.error,
          },
          completedAt,
          eventRequestId,
        )
      },
    }

    for (const plugin of plugins) {
      const traceable = plugin as TraceableToolPlugin
      const cleanup = traceable.addToolCallTraceObserver?.(observer)
      if (cleanup) observerCleanups.push(cleanup)
    }
  }

  const beginTurn = (
    turnId: string | null,
    currentTurn: readonly CompletionMessageLike[],
    options: { restored?: boolean } = {},
  ): TurnTraceState => {
    const state: TurnTraceState = {
      turnId: turnKey(turnId),
      startedAt: Date.now(),
      requestEnded: Boolean(options.restored),
      requestCount: 0,
      requestId: requestId(turnId, 1),
      requestStartPending: options.restored,
      currentTurn,
      toolStarts: new Map(),
      pendingTools: new Map(),
      reportedPendingTools: new Set(),
      completedToolIds: new Set(),
      cancelled: false,
    }
    let active = activeSinkTurns.get(sink)
    if (!active) {
      active = new Map()
      activeSinkTurns.set(sink, active)
    }
    const previous = active.get(state.turnId)
    if (previous) {
      previous.superseded = true
      state.reportedPendingTools = new Set(previous.reportedPendingTools)
    }
    active.set(state.turnId, state)
    turns.set(turnKey(turnId), state)
    if (options.restored) {
      for (const [messageIndex, message] of currentTurn.entries()) {
        if (message.role !== 'assistant') continue
        for (const toolCall of message.tool_calls ?? []) {
          if (!toolCall.id || toolStatus(message, toolCall.id) !== 'awaiting-approval') continue
          // Tool call IDs can be reused by an earlier request in this turn.
          const toolMessage = currentTurn
            .slice(messageIndex + 1)
            .find((item) => item.role === 'tool' && item.tool_call_id === toolCall.id)
          const reference = toolMessage && toolTraceReference(toolMessage)
          state.pendingTools.set(toolKey(turnId, toolCall.id), {
            id: toolCall.id,
            name: toolName(toolCall),
            input: toolArguments(toolCall),
            requestId: reference?.requestId ?? state.requestId,
            pendingAt: reference?.pendingAt ?? state.startedAt,
          })
        }
      }
    }
    if (!options.restored) {
      // The request messages have not passed the engine's field filters yet.
      emit(state, { type: 'turn.started' }, state.startedAt)
      emit(state, { type: 'request.started', startedAt: state.startedAt }, state.startedAt)
    }
    return state
  }

  const getTurn = (turnId: string | null): TurnTraceState | undefined => turns.get(turnKey(turnId))

  const flushUnfinishedTools = (
    state: TurnTraceState,
    messages: readonly CompletionMessageLike[],
    status: 'failed' | 'cancelled',
    error: unknown,
  ): void => {
    const completedAt = Date.now()
    const handledToolIds = new Set<string>()
    const toolMessages = new Map(
      messages
        .filter((message) => message.role === 'tool' && typeof message.tool_call_id === 'string')
        .map((message) => [message.tool_call_id!, message]),
    )
    for (const [key, tool] of state.pendingTools) {
      // Late tool callbacks must not emit another terminal event after cleanup.
      state.completedToolIds.add(completedToolKey(tool.requestId, tool.id))
      if (tool.startedAt === undefined) {
        emit(
          state,
          {
            type: 'tool.preparation.ended',
            toolCallId: tool.id,
            name: tool.name,
            input: tool.input,
            status,
            error,
          },
          completedAt,
          tool.requestId,
        )
        handledToolIds.add(tool.id)
        state.pendingTools.delete(key)
        continue
      }
      const startedAt = tool.startedAt ?? completedAt
      emit(
        state,
        {
          type: 'tool.ended',
          toolCallId: tool.id,
          name: tool.name,
          input: tool.input,
          output: toolMessages.get(tool.id)?.content,
          startedAt,
          completedAt,
          durationMs: Math.max(0, completedAt - startedAt),
          status,
          error,
        },
        completedAt,
        tool.requestId,
      )
      handledToolIds.add(tool.id)
      state.pendingTools.delete(key)
    }

    for (const message of messages) {
      if (message.role !== 'assistant' || !message.tool_calls?.length) continue
      for (const toolCall of message.tool_calls) {
        const id = toolCall.id
        if (typeof id !== 'string' || !id) continue
        if (handledToolIds.has(id) || state.completedToolIds.has(completedToolKey(state.requestId, id))) continue
        const statusForMessage = toolStatus(message, id)
        if (isTerminalToolStatus(statusForMessage) || (statusForMessage !== undefined && toolMessages.has(id))) continue

        const name = toolName(toolCall)
        const input = toolArguments(toolCall)
        emit(state, {
          type: 'tool.preparation.ended',
          toolCallId: id,
          name,
          input,
          status,
          error,
        })
        state.completedToolIds.add(completedToolKey(state.requestId, id))
      }
    }
  }

  const cancelTurn = (state: TurnTraceState, messages: readonly CompletionMessageLike[], reason: string): void => {
    if (state.cancelled) return
    state.cancelled = true
    const error = new Error(reason)
    flushUnfinishedTools(state, messages, 'cancelled', error)
    let completion: CompletionLike | undefined
    if (state.response) {
      const { metadata, state: _state, loading: _loading, ...message } = state.response.message
      const fields = metadata && typeof metadata === 'object' ? (metadata as Record<string, unknown>) : {}
      completion = {
        ...(typeof fields.id === 'string' ? { id: fields.id } : {}),
        ...(typeof fields.model === 'string' ? { model: fields.model } : {}),
        ...(typeof fields.createdAt === 'number' ? { created: fields.createdAt } : {}),
        ...(fields.usage && typeof fields.usage === 'object' ? { usage: fields.usage as Record<string, unknown> } : {}),
        choices: [
          {
            index: state.response.choiceIndex,
            ...(hasMeaningfulCompletionChoice({ message }) ? { message } : {}),
          },
        ],
      }
    }
    if (
      completion &&
      state.firstTokenAt === undefined &&
      hasMeaningfulCompletionChoice(selectCompletionChoice(completion.choices ?? []))
    ) {
      state.firstTokenAt = Date.now()
    }
    endRequest(state, 'cancelled', { reason }, completion)
    emit(state, { type: 'turn.ended', status: 'cancelled' })
  }

  const plugin: CompletionTracePlugin = {
    name: 'completion-trace',

    [completionTraceResponse](turnId, message, choiceIndex) {
      const state = getTurn(turnId)
      if (state) state.response = { message, choiceIndex }
    },

    onInit({ plugins, turnId, currentTurn, requestState }) {
      attachObservers(plugins)
      if (requestState === 'paused' && turnId) {
        const state = beginTurn(turnId, currentTurn as readonly CompletionMessageLike[], { restored: true })
        emit(state, { type: 'turn.paused', restored: true })
        for (const tool of state.pendingTools.values()) {
          const key = completedToolKey(tool.requestId, tool.id)
          if (state.reportedPendingTools.has(key)) continue
          state.reportedPendingTools.add(key)
          emit(
            state,
            { type: 'tool.pending', toolCallId: tool.id, name: tool.name, input: tool.input, restored: true },
            tool.pendingAt,
            tool.requestId,
          )
        }
      }
    },

    onTurnStart({ turnId, currentTurn }) {
      beginTurn(turnId, currentTurn as readonly CompletionMessageLike[])
    },

    onBeforeRequest({ turnId, requestBody, currentTurn }) {
      let state = getTurn(turnId)
      if (!state) state = beginTurn(turnId, currentTurn as readonly CompletionMessageLike[])
      state.currentTurn = currentTurn as readonly CompletionMessageLike[]

      state.response = undefined
      state.requestCount += 1
      state.requestId = requestId(turnId, state.requestCount)
      if (state.requestStartPending || state.requestCount > 1) {
        state.startedAt = Date.now()
        state.firstTokenAt = undefined
        state.requestEnded = false
        state.requestStartPending = false
        emit(
          state,
          {
            type: 'request.started',
            startedAt: state.startedAt,
            ...(typeof requestBody.model === 'string' ? { model: requestBody.model } : {}),
          },
          state.startedAt,
        )
      }
    },

    onRequestPrepared({ turnId, requestBody }) {
      const state = getTurn(turnId)
      if (!state) return
      emit(state, { type: 'request.prepared', request: requestBody })
    },

    onCompletionChunk({ chunk, turnId }) {
      const state = getTurn(turnId)
      if (!state) return
      const timestamp = Date.now()
      if (
        state.firstTokenAt === undefined &&
        hasMeaningfulCompletionChoice(
          selectCompletionChoice<CompletionChoiceLike>(chunk.choices ?? [], state.response?.choiceIndex),
        )
      )
        state.firstTokenAt = timestamp
      emit(state, { type: 'request.chunk', chunk, firstTokenAt: state.firstTokenAt }, timestamp)
    },

    onAfterRequest({ turnId }) {
      const state = getTurn(turnId)
      if (state) endRequest(state, 'success')
    },

    onError({ error, currentTurn, turnId }) {
      const state = getTurn(turnId)
      if (state) {
        state.currentTurn = currentTurn as readonly CompletionMessageLike[]
        flushUnfinishedTools(state, state.currentTurn, 'failed', error)
        endRequest(state, 'error', error)
      }
    },

    onTurnAbort({ currentTurn, turnId }) {
      const state = getTurn(turnId)
      if (state) {
        state.currentTurn = currentTurn as readonly CompletionMessageLike[]
        cancelTurn(state, state.currentTurn, 'Turn aborted.')
        releaseTurn(state)
      }
    },

    onFinally({ getState, turnId }) {
      const state = getTurn(turnId)
      const requestState = getState().requestState
      if (state && requestState === 'aborted') {
        // Provider abort can finish before an asynchronous onTurnAbort hook
        // reaches this plugin. Settle the request before dropping its state.
        cancelTurn(state, state.currentTurn, 'Turn aborted.')
      }
      if (state && requestState !== 'paused' && !state.cancelled) {
        emit(state, { type: 'turn.ended', status: requestState === 'error' ? 'error' : 'success' })
      }
      if (state && requestState !== 'paused') releaseTurn(state)
    },

    onTurnPause({ turnId }) {
      const state = getTurn(turnId)
      if (state) emit(state, { type: 'turn.paused' })
    },

    onTurnResume({ turnId, currentTurn }) {
      const state =
        getTurn(turnId) ?? beginTurn(turnId, currentTurn as readonly CompletionMessageLike[], { restored: true })
      emit(state, { type: 'turn.resumed' })
    },

    onDispose() {
      for (const state of turns.values()) {
        cancelTurn(state, state.currentTurn, 'Message engine disposed.')
        releaseTurn(state)
      }
      detachObservers()
      turns.clear()
    },
  }

  return plugin
}
