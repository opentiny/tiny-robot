import type { MessageEnginePlugin } from '../message/types'
import type { ToolCallTraceObserver } from '../message/plugins'
import { hasMeaningfulCompletionChoice } from './completionTraceAdapter'
import type {
  CompletionLike,
  CompletionMessageLike,
  CompletionToolCallLike,
  CompletionTraceCollector,
} from './completionTraceTypes'

interface TurnTraceState {
  requestCount: number
  requestId: string
  currentTurn: readonly CompletionMessageLike[]
  toolStarts: Map<string, number>
  pendingTools: Map<string, TracedToolCall>
  completedToolIds: Set<string>
  cancelled: boolean
  response?: { message: CompletionMessageLike; choiceIndex: number }
}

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

function requestId(turnId: string | null, requestCount: number): string {
  return `${turnKey(turnId)}:request-${requestCount}`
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

export function createCompletionTracePlugin(collector: CompletionTraceCollector): CompletionTracePlugin {
  const turns = new Map<string, TurnTraceState>()
  const observerCleanups: Array<() => void> = []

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
        collector.recordToolCall({
          id: toolCall.id,
          name: toolName(toolCall),
          input: toolArguments(toolCall),
          status: 'pending',
          meta: { traceRequestId: state.requestId },
        })
      },
      onToolCallStart: (toolCall, context) => {
        const state = turns.get(turnKey(context.turnId))
        if (!state) return
        const startedAt = collector.getTimestamp()
        state.toolStarts.set(toolKey(context.turnId, toolCall.id), startedAt)
        state.pendingTools.set(toolKey(context.turnId, toolCall.id), {
          id: toolCall.id,
          name: toolName(toolCall),
          input: toolArguments(toolCall),
          startedAt,
        })
        collector.recordToolCall({
          id: toolCall.id,
          name: toolName(toolCall),
          input: toolArguments(toolCall),
          startedAt,
          status: 'running',
          meta: { traceRequestId: state.requestId },
        })
      },
      onToolCallEnd: (toolCall, context) => {
        const state = turns.get(turnKey(context.turnId))
        if (!state) return
        const completedAt = collector.getTimestamp()
        const key = toolKey(context.turnId, toolCall.id)
        const startedAt = state.toolStarts.get(key) ?? completedAt
        state.toolStarts.delete(key)
        state.pendingTools.delete(key)
        state.completedToolIds.add(completedToolKey(state.requestId, toolCall.id))
        collector.recordToolResult({
          id: toolCall.id,
          name: toolName(toolCall),
          input: toolArguments(toolCall),
          output: context.toolMessage.content,
          startedAt,
          completedAt,
          status: context.status,
          error: context.error,
          meta: { traceRequestId: state.requestId },
        })
      },
    }

    for (const plugin of plugins) {
      const traceable = plugin as TraceableToolPlugin
      const cleanup = traceable.addToolCallTraceObserver?.(observer)
      if (cleanup) observerCleanups.push(cleanup)
    }
  }

  const beginTurn = (turnId: string | null, currentTurn: readonly CompletionMessageLike[]): TurnTraceState => {
    const state: TurnTraceState = {
      requestCount: 0,
      requestId: requestId(turnId, 1),
      currentTurn,
      toolStarts: new Map(),
      pendingTools: new Map(),
      completedToolIds: new Set(),
      cancelled: false,
    }
    turns.set(turnKey(turnId), state)
    // The request messages have not passed the engine's field filters yet.
    collector.beginTurn({ requestId: state.requestId })
    return state
  }

  const getTurn = (turnId: string | null): TurnTraceState | undefined => turns.get(turnKey(turnId))

  const flushUnfinishedTools = (
    state: TurnTraceState,
    messages: readonly CompletionMessageLike[],
    status: 'failed' | 'cancelled',
    error: unknown,
  ): void => {
    const completedAt = collector.getTimestamp()
    const handledToolIds = new Set<string>()
    for (const [key, tool] of state.pendingTools) {
      const startedAt = tool.startedAt ?? completedAt
      collector.recordToolResult({
        id: tool.id,
        name: tool.name,
        input: tool.input,
        startedAt,
        completedAt,
        status,
        error,
        meta: { traceRequestId: state.requestId },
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
        collector.recordToolCall({
          id,
          name,
          input,
          startedAt: completedAt,
          status: 'running',
          meta: { traceRequestId: state.requestId },
        })
        collector.recordToolResult({
          id,
          name,
          input,
          startedAt: completedAt,
          completedAt,
          status,
          error,
          meta: { traceRequestId: state.requestId },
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
    collector.cancel({ reason }, state.requestId, completion)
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
      const input = {
        requestId: state.requestId,
        ...(typeof requestBody.model === 'string' ? { model: requestBody.model } : {}),
      }

      if (state.requestCount === 1) collector.updateRequest(input)
      else collector.startRequest(input)
    },

    onRequestPrepared({ turnId, requestBody }) {
      const state = getTurn(turnId)
      if (!state) return
      collector.updateRequest({
        requestId: state.requestId,
        messages: requestBody.messages as readonly CompletionMessageLike[],
        ...(typeof requestBody.model === 'string' ? { model: requestBody.model } : {}),
      })
    },

    onCompletionChunk({ chunk, turnId }) {
      const state = getTurn(turnId)
      if (!state) return
      collector.pushChunk(chunk as unknown as CompletionLike, state.requestId)
    },

    onAfterRequest({ turnId }) {
      const state = getTurn(turnId)
      if (state) collector.complete(undefined, state.requestId)
    },

    onError({ error, currentTurn, turnId }) {
      const state = getTurn(turnId)
      if (state) {
        state.currentTurn = currentTurn as readonly CompletionMessageLike[]
        flushUnfinishedTools(state, state.currentTurn, 'failed', error)
        collector.fail(error, state.requestId)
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
