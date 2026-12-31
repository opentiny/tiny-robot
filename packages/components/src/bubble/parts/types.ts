import type { Component } from 'vue'
import type { BubbleAttributes, BubbleMessage, ChatMessageContentItem, ToolCall } from '../index.type'

interface BubblePartBase {
  readonly key: string
  /** 原始消息，保留业务字段和响应式状态。 */
  readonly parent: BubbleMessage
  /** 气泡组内索引，事件由 BubbleList 映射到原消息列表。 */
  readonly messageIndex: number
}

export interface BubbleReasoningPart extends BubblePartBase {
  readonly type: 'reasoning'
  readonly reasoning: string
}

export interface BubbleContentPart extends BubblePartBase {
  readonly type: 'content'
  readonly content: ChatMessageContentItem
  readonly contentIndex: number
}

export interface BubbleToolCallPart extends BubblePartBase {
  readonly type: 'tool_call'
  readonly toolCall: ToolCall
  readonly toolCallIndex: number
  readonly result?: BubbleMessage
}

export type BubblePart = BubbleReasoningPart | BubbleContentPart | BubbleToolCallPart

export interface BubblePartContext {
  readonly messages: readonly BubbleMessage[]
  readonly parts: readonly BubblePart[]
}

export interface BubblePartRendererProps {
  part: BubblePart
  context: BubblePartContext
}

export interface BubblePartRendererMatch {
  find: (part: BubblePart, context: BubblePartContext) => boolean
  renderer: Component<BubblePartRendererProps>
  /** 数值越小，优先级越高。 */
  priority?: number
  attributes?: BubbleAttributes | ((part: BubblePart, context: BubblePartContext) => BubbleAttributes)
}

export interface BubbleCollapseContext extends BubblePartContext {
  /** 当前单元在 parts 中的位置。 */
  readonly index: number
  /** 已确认本轮正常结束且能定位最终答复。 */
  readonly isCompleted: boolean
  /** 属于最终答复的正文始终可见。 */
  readonly isFinalAnswer: boolean
}

export interface BubbleStepCollapseOptions {
  /** 返回 true 加入相邻过程组，false 独立展示。支持读取响应式状态。 */
  shouldCollapse?: (part: BubblePart, context: BubbleCollapseContext) => boolean
}
