/** A timestamp accepted by the trace component. Numeric values are milliseconds. */
export type TraceTime = number | Date | string

export type TraceItemStatus = 'pending' | 'running' | 'success' | 'error' | 'cancelled'

export interface TraceUsage {
  readonly inputTokens?: number
  readonly outputTokens?: number
  readonly reasoningTokens?: number
  readonly totalTokens?: number
  readonly [key: string]: unknown
}

export interface TraceTiming {
  readonly totalMs?: number
  readonly firstTokenAt?: TraceTime
  readonly completedAt?: TraceTime
  readonly ttftMs?: number
  readonly generationMs?: number
  readonly throughput?: number
  readonly [key: string]: unknown
}

export interface TraceTool {
  readonly name: string
  readonly input?: unknown
  readonly output?: unknown
}

export interface TraceDetails {
  readonly status?: TraceItemStatus
  readonly source?: unknown
  readonly request?: unknown
  readonly model?: unknown
  readonly tool?: string | TraceTool
  readonly preview?: unknown
  readonly input?: unknown
  readonly output?: unknown
  readonly usage?: TraceUsage
  readonly timing?: TraceTiming
  readonly error?: unknown
  readonly [key: string]: unknown
}

/**
 * A trace data contract for subscriptions, persistence and application rendering.
 *
 * The kit intentionally owns a structural copy of this contract instead of
 * importing the UI package. This keeps the dependency direction one-way while
 * allowing UI integrations to consume the returned items without coupling the kit
 * to a particular component entry point or release.
 */
export interface TraceItem {
  readonly id: string
  readonly type: string
  readonly label?: unknown
  readonly message: unknown
  readonly startTime: TraceTime
  readonly endTime: TraceTime
  readonly color?: string
  readonly textColor?: string
  readonly details?: TraceDetails
  readonly meta?: Readonly<Record<string, unknown>>
}

export interface CompletionMessageLike {
  readonly id?: string
  readonly role?: string
  readonly content?: unknown
  readonly reasoning_content?: unknown
  readonly tool_calls?: readonly CompletionToolCallLike[]
  readonly tool_call_id?: string
  readonly name?: string
  readonly metadata?: Record<string, unknown>
  readonly state?: unknown
  readonly loading?: boolean
}

export interface CompletionToolCallLike {
  readonly id?: string
  readonly index?: number
  readonly type?: string
  readonly function?: {
    readonly name?: string
    readonly arguments?: unknown
  }
  readonly result?: unknown
}

export interface CompletionChoiceLike {
  readonly index?: number
  readonly message?: CompletionMessageLike
  readonly delta?: CompletionMessageLike
  readonly finish_reason?: string | null
}

/** A structural Chat Completions response accepted by the adapter. */
export interface CompletionLike {
  readonly id?: string
  readonly object?: string
  /** Chat Completions uses Unix seconds for this field. */
  readonly created?: number
  readonly model?: string
  readonly choices?: readonly CompletionChoiceLike[]
  readonly usage?: object | null
}

export interface CompletionTraceInput {
  /** Messages sent to the model. They are rendered before the completion. */
  readonly messages?: readonly CompletionMessageLike[]
  /** A complete response or an ordered list of streaming chunks. */
  readonly completion?: CompletionLike | readonly CompletionLike[]
  /** Numeric timing values are milliseconds. */
  readonly startedAt?: TraceTime
  readonly firstTokenAt?: TraceTime
  readonly completedAt?: TraceTime
  readonly requestId?: string
  readonly model?: string
  readonly status?: TraceItemStatus
  readonly error?: unknown
  readonly meta?: Record<string, unknown>
}

export type CompletionTraceItemKind = 'request' | 'message' | 'reasoning' | 'toolCall' | 'toolResult'

export interface CompletionTraceAdapterOptions {
  readonly idPrefix?: string
  readonly choiceIndex?: number
  readonly includeRequest?: boolean
  readonly includeReasoning?: boolean
  readonly includeToolCalls?: boolean
  readonly typeMap?: Partial<Record<CompletionTraceItemKind, string>>
}

export interface CompletionTraceAdapter {
  convert: (input: CompletionTraceInput) => TraceItem[]
}

export type CompletionTraceStartInput = Omit<
  CompletionTraceInput,
  'completion' | 'firstTokenAt' | 'completedAt' | 'status' | 'error'
>

export interface CompletionTraceCollectorOptions extends CompletionTraceAdapterOptions {
  /** Provides timestamps in milliseconds for lifecycle events. Defaults to Date.now. */
  readonly now?: () => number
}

export interface CompletionTraceToolEvent {
  readonly id: string
  readonly name: string
  readonly input?: unknown
  readonly output?: unknown
  readonly startedAt?: TraceTime
  readonly completedAt?: TraceTime
  readonly status?: TraceItemStatus | 'failed' | 'denied'
  readonly error?: unknown
  readonly meta?: Record<string, unknown>
}

export interface TraceEventContext {
  readonly turnId: string
  readonly requestId: string
  /** Runtime timestamp in milliseconds. */
  readonly timestamp: number
  /** Initializes state from persisted messages rather than a new runtime transition. */
  readonly restored?: boolean
}

export type TraceEvent = TraceEventContext &
  (
    | { readonly type: 'turn.started' | 'turn.paused' | 'turn.resumed' }
    | { readonly type: 'turn.ended'; readonly status: 'success' | 'error' | 'cancelled' }
    | { readonly type: 'request.started'; readonly startedAt: number; readonly model?: string }
    | {
        readonly type: 'request.prepared'
        readonly request: {
          readonly messages: readonly CompletionMessageLike[]
          readonly model?: unknown
          readonly [key: string]: unknown
        }
      }
    | { readonly type: 'request.chunk'; readonly chunk: CompletionLike; readonly firstTokenAt?: number }
    | {
        readonly type: 'request.ended'
        readonly status: 'success' | 'error' | 'cancelled'
        readonly startedAt: number
        readonly completedAt: number
        readonly durationMs: number
        readonly firstTokenAt?: number
        readonly completion?: CompletionLike
        readonly choiceIndex?: number
        readonly error?: unknown
      }
    | {
        readonly type: 'tool.pending' | 'tool.started'
        readonly toolCallId: string
        readonly name: string
        readonly input?: unknown
        readonly startedAt?: number
      }
    | {
        readonly type: 'tool.ended'
        readonly toolCallId: string
        readonly name: string
        readonly input?: unknown
        readonly output?: unknown
        readonly startedAt: number
        readonly completedAt: number
        readonly durationMs: number
        readonly status: 'success' | 'failed' | 'cancelled' | 'denied'
        readonly error?: unknown
      }
    | {
        readonly type: 'tool.preparation.ended'
        readonly toolCallId: string
        readonly name: string
        readonly input?: unknown
        readonly status: 'failed' | 'cancelled'
        readonly error?: unknown
      }
  )

/** Receives runtime events without depending on storage or presentation APIs. */
export interface TraceSink {
  readonly record: (event: TraceEvent) => void | Promise<void>
}

export interface CompletionTraceCollector extends TraceSink {
  readonly getItems: () => readonly TraceItem[]
  /** Returns the timestamp used by the collector, in milliseconds. */
  readonly getTimestamp: () => number
  readonly subscribe: (listener: (items: readonly TraceItem[]) => void) => () => void
  /** Starts a new turn and discards the previous turn's collected items. */
  readonly start: (input?: CompletionTraceStartInput) => void
  /** Starts a new turn while keeping items collected for previous turns. */
  readonly beginTurn: (input?: CompletionTraceStartInput) => void
  /** Updates the current request metadata without discarding collected items. */
  readonly updateRequest: (input?: CompletionTraceStartInput) => void
  /** Starts another model request in the current turn without discarding prior requests. */
  readonly startRequest: (input?: CompletionTraceStartInput) => void
  readonly pushChunk: (chunk: CompletionLike, requestId?: string) => void
  readonly recordToolCall: (event: CompletionTraceToolEvent) => void
  readonly recordToolResult: (event: CompletionTraceToolEvent) => void
  readonly complete: (completion?: CompletionLike, requestId?: string) => void
  readonly fail: (error: unknown, requestId?: string) => void
  /** Cancels a running request, optionally retaining its last committed response snapshot. */
  readonly cancel: (reason?: unknown, requestId?: string, completion?: CompletionLike) => void
  readonly reset: () => void
  /** Removes completed turns while retaining streaming and paused turns. */
  readonly clearHistory: () => void
}
