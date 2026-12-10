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
  completedToolIds: Set<string>
  cancelled: boolean
  response?: { message: CompletionMessageLike; choiceIndex: number }
}

type TraceEventData = TraceEvent extends infer Event
  ? Event extends TraceEventContext
    ? Omit<Event, keyof TraceEventContext>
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

  const emit = (state: TurnTraceState, event: TraceEventData, timestamp = Date.now()): void => {
    try {
      const result = sink.record(snapshot({ ...event, turnId: state.turnId, requestId: state.requestId, timestamp }))
      if (result) void Promise.resolve(result).catch(() => {})
    } catch {
      // Telemetry failures must not affect requests, tools, or cleanup.
    }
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
        if (!state) return
        state.pendingTools.set(toolKey(context.turnId, toolCall.id), {
          id: toolCall.id,
          name: toolName(toolCall),
          input: toolArguments(toolCall),
        })
        emit(state, {
          type: 'tool.pending',
          toolCallId: toolCall.id,
          name: toolName(toolCall),
          input: toolArguments(toolCall),
        })
      },
      onToolCallStart: (toolCall, context) => {
        const state = turns.get(turnKey(context.turnId))
        if (!state) return
        const startedAt = Date.now()
        state.toolStarts.set(toolKey(context.turnId, toolCall.id), startedAt)
        state.pendingTools.set(toolKey(context.turnId, toolCall.id), {
          id: toolCall.id,
          name: toolName(toolCall),
          input: toolArguments(toolCall),
          startedAt,
        })
        emit(state, {
          type: 'tool.started',
          toolCallId: toolCall.id,
          name: toolName(toolCall),
          input: toolArguments(toolCall),
          startedAt,
        })
      },
      onToolCallEnd: (toolCall, context) => {
        const state = turns.get(turnKey(context.turnId))
        if (!state) return
        const completedAt = Date.now()
        const key = toolKey(context.turnId, toolCall.id)
        const startedAt = state.toolStarts.get(key) ?? completedAt
        state.toolStarts.delete(key)
        state.pendingTools.delete(key)
        state.completedToolIds.add(completedToolKey(state.requestId, toolCall.id))
        emit(state, {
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
        })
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
      completedToolIds: new Set(),
      cancelled: false,
    }
    turns.set(turnKey(turnId), state)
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
    for (const [key, tool] of state.pendingTools) {
      if (tool.startedAt === undefined) {
        emit(state, {
          type: 'tool.preparation.ended',
          toolCallId: tool.id,
          name: tool.name,
          input: tool.input,
          status,
          error,
        })
        handledToolIds.add(tool.id)
        state.pendingTools.delete(key)
        continue
      }
      const startedAt = tool.startedAt ?? completedAt
      emit(state, {
        type: 'tool.ended',
        toolCallId: tool.id,
        name: tool.name,
        input: tool.input,
        startedAt,
        completedAt,
        durationMs: Math.max(0, completedAt - startedAt),
        status,
        error,
      })
      handledToolIds.add(tool.id)
      state.pendingTools.delete(key)
    }

    const toolMessages = new Map(
      messages
        .filter((message) => message.role === 'tool' && typeof message.tool_call_id === 'string')
        .map((message) => [message.tool_call_id!, message]),
    )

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

    onInit({ plugins }) {
      attachObservers(plugins)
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
      if (requestState !== 'paused') turns.delete(turnKey(turnId))
      if (state && requestState !== 'paused' && !state.cancelled) {
        emit(state, { type: 'turn.ended', status: requestState === 'error' ? 'error' : 'success' })
      }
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
      }
      detachObservers()
      turns.clear()
    },
  }

  return plugin
}
