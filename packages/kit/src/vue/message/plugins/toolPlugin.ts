/* eslint-disable @typescript-eslint/no-explicit-any */
import { toolPlugin as createCoreToolPlugin } from '../../../message/plugins'
import type { ToolCallTraceObserver, ToolProviderItem, ToolSource } from '../../../message/plugins'
import { normalizeToAsyncGenerator } from '../../../message/utils'
import type { ChatMessage, MaybePromise, MaybeStreamableResult, ToolCall } from '../../../types'
import type { VueMessagePluginRuntime } from '../types.internal'
import type { BasePluginContext, UseMessagePlugin } from '../types'

export { TOOL_REJECT_COMMAND, TOOL_RESUME_COMMAND } from '../../../message/plugins'
export type { ToolCallCommandPayload, ToolCallCommandResult, ToolCallTraceObserver } from '../../../message/plugins'

export interface UseMessageToolActionContext extends BasePluginContext {
  assistantMessage: ChatMessage
  /**
   * 当前工具的来源。
   */
  toolSource?: ToolSource
  /**
   * @deprecated use `assistantMessage` instead
   */
  currentMessage: ChatMessage
}

export interface UseMessageCallToolContext extends UseMessageToolActionContext {
  toolMessage: ChatMessage
}

export interface UseMessageToolLimitExceededContext extends UseMessageToolActionContext {
  toolRoundCount: number
  maxToolRounds: number
}

export interface UseMessageToolCallContext extends BasePluginContext {
  assistantMessage: ChatMessage
  /**
   * 当前工具的来源。
   */
  toolSource: ToolSource
  /**
   * @deprecated use `assistantMessage` instead
   */
  primaryMessage: ChatMessage
  toolMessage: ChatMessage
}

export const toolPlugin = (
  options: UseMessagePlugin & {
    /**
     * 获取工具列表的函数。
     */
    getTools: (context: BasePluginContext) => MaybePromise<ToolProviderItem[]>
    /**
     * 在处理包含 tool_calls 的响应前调用。
     */
    beforeCallTools?: (toolCalls: ToolCall[], context: UseMessageToolActionContext) => Promise<void>
    /**
     * 单个用户回合允许执行的最大工具调用轮数。未设置时不限制。
     */
    maxToolRounds?: number
    /**
     * 模型返回的工具调用超过最大轮数时触发。
     */
    onLimitExceeded?: (toolCalls: ToolCall[], context: UseMessageToolLimitExceededContext) => MaybePromise<void>
    /**
     * 在每个工具调用正式执行前判断是否需要等待外部确认。
     * 返回 true 时当前工具会进入 awaiting-approval，其他工具仍可继续执行。
     */
    shouldPauseToolCall?: (toolCall: ToolCall, context: UseMessageToolCallContext) => boolean | Promise<boolean>
    /**
     * 执行单个工具调用并返回其文本结果的函数。
     */
    callTool: (
      toolCall: ToolCall,
      context: UseMessageCallToolContext,
    ) => MaybeStreamableResult<string | Record<string, any>>
    /**
     * 工具调用开始时的回调函数。
     * 触发时机：工具消息已创建并追加后，调用 callTool 之前触发。
     * @param toolCall - 工具调用对象
     * @param context - 插件上下文，包含当前工具消息
     */
    onToolCallStart?: (toolCall: ToolCall, context: UseMessageToolCallContext) => void
    /**
     * 工具调用进入等待确认状态时的回调函数。
     * 工具已标记为等待确认、回合尚未暂停时触发。通知失败不会中断暂停流程。
     */
    onToolCallPending?: (toolCall: ToolCall, context: UseMessageToolCallContext) => MaybePromise<void>
    /**
     * 工具调用结束时的回调函数。
     * 触发时机：工具调用完成（成功、失败或取消）时触发。
     * @param toolCall - 工具调用对象
     * @param context - 插件上下文，包含当前工具消息、状态和错误信息
     * @param context.status - 工具调用状态：'success' | 'failed' | 'cancelled' | 'denied'
     * @param context.error - 当状态为 'failed'、'cancelled' 或 'denied' 时，可能包含错误信息
     */
    onToolCallEnd?: (
      toolCall: ToolCall,
      context: UseMessageToolCallContext & {
        status: 'success' | 'failed' | 'cancelled' | 'denied'
        error?: Error
      },
    ) => void
    /**
     * 工具调用进入等待确认时使用的消息内容。
     */
    toolCallAwaitingApprovalContent?: string
    /**
     * 当请求被中止时用于工具调用取消的消息内容。
     */
    toolCallCancelledContent?: string
    /**
     * 当工具调用执行失败、被拒绝或因回合中止而未执行时使用的消息内容。
     */
    toolCallFailedContent?: string
    /** 是否在浏览器 localStorage 中持久化暂停的工具回合。 */
    persistPausedTurn?: boolean
    /**
     * 是否在请求前自动补充缺失的 tool 消息。
     * 当 assistant 响应了 tool_calls 但未追加对应的 tool 消息时，
     * 插件将自动补充"工具调用已取消"的 tool 消息。默认：false。
     */
    autoFillMissingToolMessages?: boolean
    /**
     * 是否启用 AskUser runtime tool。启用后会自动注册 ask_user 并暂停对应工具调用。
     */
    askUser?: boolean
    /** AskUser 的模型提示词。未提供时使用 kit 默认提示词。 */
    askUserPrompt?: string
  },
): UseMessagePlugin => {
  const {
    getTools,
    beforeCallTools,
    maxToolRounds,
    onLimitExceeded,
    shouldPauseToolCall,
    callTool,
    onToolCallStart,
    onToolCallPending,
    onToolCallEnd,
    toolCallAwaitingApprovalContent,
    toolCallCancelledContent = 'Tool call cancelled.',
    toolCallFailedContent = 'Tool call failed.',
    persistPausedTurn = true,
    autoFillMissingToolMessages = false,
    askUser = false,
    askUserPrompt,
    ...restOptions
  } = options
  type CoreToolPlugin = ReturnType<typeof createCoreToolPlugin>
  const toolCallTraceObservers = new Map<ToolCallTraceObserver, Map<CoreToolPlugin, () => void>>()
  const corePlugins = new Set<CoreToolPlugin>()

  return {
    name: 'tool',
    addToolCallTraceObserver(observer: ToolCallTraceObserver) {
      const cleanups = toolCallTraceObservers.get(observer) ?? new Map<CoreToolPlugin, () => void>()
      toolCallTraceObservers.set(observer, cleanups)
      for (const corePlugin of corePlugins) {
        cleanups.set(corePlugin, corePlugin.addToolCallTraceObserver(observer))
      }

      return () => {
        const currentCleanups = toolCallTraceObservers.get(observer)
        if (!currentCleanups) return
        for (const cleanup of currentCleanups.values()) cleanup()
        toolCallTraceObservers.delete(observer)
      }
    },
    __corePluginFactory(runtime: VueMessagePluginRuntime) {
      const wrappedRestOptions = runtime.createCorePlugin(restOptions)

      const corePlugin = createCoreToolPlugin({
        ...wrappedRestOptions,
        askUser,
        askUserPrompt,
        getTools: async (context) => getTools(runtime.createVueBaseContext(context)),
        maxToolRounds,
        onLimitExceeded: onLimitExceeded
          ? async (toolCalls, context) => {
              const assistantMessage = runtime.resolveReactiveMessage(context.assistantMessage as ChatMessage)

              await onLimitExceeded(toolCalls as unknown as ToolCall[], {
                ...runtime.createVueBaseContext(context),
                assistantMessage,
                currentMessage: assistantMessage,
                toolRoundCount: context.toolRoundCount,
                maxToolRounds: context.maxToolRounds,
              })
            }
          : undefined,
        beforeCallTools: beforeCallTools
          ? async (toolCalls, context) => {
              const assistantMessage = runtime.resolveReactiveMessage(context.assistantMessage as ChatMessage)

              await beforeCallTools(toolCalls as unknown as ToolCall[], {
                ...runtime.createVueBaseContext(context),
                assistantMessage,
                currentMessage: assistantMessage,
              })
            }
          : undefined,
        shouldPauseToolCall: shouldPauseToolCall
          ? async (toolCall, context) => {
              const assistantMessage = runtime.resolveReactiveMessage(context.assistantMessage as ChatMessage)
              const toolMessage = runtime.resolveReactiveMessage(context.toolMessage as ChatMessage)

              return shouldPauseToolCall(toolCall as unknown as ToolCall, {
                ...runtime.createVueBaseContext(context),
                assistantMessage,
                primaryMessage: assistantMessage,
                toolMessage,
                toolSource: context.toolSource,
              })
            }
          : undefined,
        callTool: async function* (toolCall, context) {
          const assistantMessage = runtime.resolveReactiveMessage(context.assistantMessage as ChatMessage)
          const toolMessage = runtime.resolveReactiveMessage(context.toolMessage as ChatMessage)

          const result = callTool(
            toolCall as unknown as ToolCall,
            {
              ...runtime.createVueBaseContext(context),
              assistantMessage,
              currentMessage: assistantMessage,
              toolMessage,
              toolSource: context.toolSource,
            } as UseMessageCallToolContext,
          )

          for await (const chunk of normalizeToAsyncGenerator(result)) {
            yield chunk
          }
        },
        onToolCallStart: onToolCallStart
          ? (toolCall, context) => {
              const assistantMessage = runtime.resolveReactiveMessage(context.assistantMessage as ChatMessage)
              const toolMessage = runtime.resolveReactiveMessage(context.toolMessage as ChatMessage)

              onToolCallStart(toolCall as unknown as ToolCall, {
                ...runtime.createVueBaseContext(context),
                assistantMessage,
                primaryMessage: assistantMessage,
                toolMessage,
                toolSource: context.toolSource,
              })
            }
          : undefined,
        onToolCallPending: onToolCallPending
          ? (toolCall, context) => {
              const assistantMessage = runtime.resolveReactiveMessage(context.assistantMessage as ChatMessage)
              const toolMessage = runtime.resolveReactiveMessage(context.toolMessage as ChatMessage)

              return onToolCallPending(toolCall as unknown as ToolCall, {
                ...runtime.createVueBaseContext(context),
                assistantMessage,
                primaryMessage: assistantMessage,
                toolMessage,
                toolSource: context.toolSource,
              })
            }
          : undefined,
        onToolCallEnd: onToolCallEnd
          ? (toolCall, context) => {
              const assistantMessage = runtime.resolveReactiveMessage(context.assistantMessage as ChatMessage)
              const toolMessage = runtime.resolveReactiveMessage(context.toolMessage as ChatMessage)

              onToolCallEnd(toolCall as unknown as ToolCall, {
                ...runtime.createVueBaseContext(context),
                assistantMessage,
                primaryMessage: assistantMessage,
                toolMessage,
                toolSource: context.toolSource,
                status: context.status,
                error: context.error,
              })
            }
          : undefined,
        toolCallAwaitingApprovalContent,
        toolCallCancelledContent,
        toolCallFailedContent,
        persistPausedTurn,
        autoFillMissingToolMessages,
      })

      corePlugins.add(corePlugin)
      for (const observer of toolCallTraceObservers.keys()) {
        toolCallTraceObservers.get(observer)!.set(corePlugin, corePlugin.addToolCallTraceObserver(observer))
      }

      const disposeCorePlugin = corePlugin.onDispose
      corePlugin.onDispose = () => {
        for (const cleanups of toolCallTraceObservers.values()) {
          const cleanup = cleanups.get(corePlugin)
          cleanup?.()
          cleanups.delete(corePlugin)
        }
        corePlugins.delete(corePlugin)
        return disposeCorePlugin?.()
      }
      return corePlugin
    },
  } as UseMessagePlugin & {
    addToolCallTraceObserver: (observer: ToolCallTraceObserver) => () => void
  }
}
