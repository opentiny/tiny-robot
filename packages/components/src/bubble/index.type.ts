import type {
  BubbleAskUserQuestionOption,
  BubbleMessageGroup as CoreBubbleMessageGroup,
  BubbleRenderMessage,
  BubbleContent as ChatMessageContent,
  BubbleAttributes,
  BubbleBoxAttributesResolver as CoreBoxAttributesResolver,
  BubbleContentAttributesResolver as CoreContentAttributesResolver,
  BubbleBoxRendererMatch as CoreBoxMatch,
  BubbleContentRendererMatch as CoreContentMatch,
} from '@opentiny/tiny-robot-core/bubble'
import type { Component, VNode } from 'vue'

export interface AskUserOption extends BubbleAskUserQuestionOption {
  value: string
  disabled?: boolean
}

export type AskUserOptionsProps = {
  heading?: string
  options: readonly AskUserOption[]
  disabled?: boolean
} & (
  | { mode?: 'single'; modelValue?: string }
  | { mode: 'multiple'; modelValue?: string[] }
  | { mode: 'action'; modelValue?: never; 'onUpdate:modelValue'?: never }
)

export type {
  BubbleToolCall as ToolCall,
  BubbleContentItem as ChatMessageContentItem,
  BubbleContent as ChatMessageContent,
  BubbleAskUserQuestionOption as AskUserQuestionOption,
  BubbleAskUserQuestionBase as AskUserQuestionBase,
  BubbleAskUserTextQuestion as AskUserTextQuestion,
  BubbleAskUserChoiceQuestion as AskUserChoiceQuestion,
  BubbleAskUserQuestion as AskUserQuestion,
  BubbleAskUserContent as AskUserContent,
  BubbleAttributes,
  BubbleBoxRendererContext,
  BubbleContentRendererContext,
  BubbleEvent,
} from '@opentiny/tiny-robot-core/bubble'

export type AskUserStatus = 'active' | 'submitting' | 'submitted' | 'cancelled' | 'error'

export interface AskUserState {
  status: AskUserStatus
  currentStep: number
  answers: Record<string, unknown>
  completedStepIds: string[]
  expanded?: boolean
  error?: string
  retryable?: boolean
  updatedAt?: number
}

export type AskUserStateMap = Record<string, AskUserState>

export type AskUserStateValue = AskUserState | AskUserStateMap

export type BubbleMessage<
  T extends ChatMessageContent = ChatMessageContent,
  S extends Record<string, unknown> = Record<string, unknown>,
> = BubbleRenderMessage<T, S>

export interface BubbleErrorInfo {
  message: string
  name?: string
  code?: string | number
  details?: unknown
}

export interface BubbleErrorRendererProps {
  message: BubbleMessage
}

export type BubbleProps = BubbleMessage & {
  hidden?: boolean
  avatar?: VNode | Component
  placement?: 'start' | 'end'
  shape?: 'corner' | 'rounded' | 'none'
  contentRenderMode?: 'single' | 'split'
  contentResolver?: (message: BubbleMessage) => ChatMessageContent | undefined
  fallbackBoxRenderer?: Component<BubbleBoxRendererProps>
  fallbackContentRenderer?: Component<BubbleContentRendererProps>
}

export type BubbleMessageGroup = CoreBubbleMessageGroup<BubbleMessage>

export type BubbleBoxAttributesResolver = CoreBoxAttributesResolver
export type BubbleContentAttributesResolver = CoreContentAttributesResolver
// 显式保留联合类型，供 Vue SFC 编译器推导 Object 和 Function 两种运行时 prop 类型。
export type BubbleBoxAttributesConfig = BubbleAttributes | BubbleBoxAttributesResolver
export type BubbleContentAttributesConfig = BubbleAttributes | BubbleContentAttributesResolver
export type BubbleBoxRendererAttributeMap = BubbleAttributes
export type BubbleBoxRendererAttributesResolver = BubbleBoxAttributesResolver
export type BubbleBoxRendererMatch = CoreBoxMatch<Component<BubbleBoxRendererProps>>
export type BubbleContentRendererMatch = CoreContentMatch<Component<BubbleContentRendererProps>>

export type BubbleBoxRendererProps = Pick<BubbleProps, 'placement' | 'shape'>

export type BubbleContentRendererProps<
  T extends ChatMessageContent = ChatMessageContent,
  S extends Record<string, unknown> = Record<string, unknown>,
> = {
  message: BubbleMessage<T, S>
  contentIndex: number
}

type BubbleSlotProps = { messages: BubbleMessage[]; role?: string }

export interface BubbleSlots {
  prefix?: (slotProps: BubbleSlotProps) => VNode | VNode[]
  suffix?: (slotProps: BubbleSlotProps) => VNode | VNode[]
  after?: (slotProps: BubbleSlotProps) => VNode | VNode[]
  'content-footer'?: (slotProps: BubbleSlotProps & { contentIndex?: number }) => VNode | VNode[]
}

/**
 * 角色配置
 * 用于配置不同角色的气泡样式
 */
export type BubbleRoleConfig = Pick<
  BubbleProps,
  'avatar' | 'placement' | 'shape' | 'hidden' | 'fallbackBoxRenderer' | 'fallbackContentRenderer'
>

/**
 * 自定义分组函数类型
 */
type BubbleGroupFunction = (messages: BubbleMessage[], dividerRole?: string) => BubbleMessageGroup[]

export interface BubbleListProps {
  messages: BubbleMessage[]
  /**
   * 分组策略：
   * - 'consecutive': 连续相同角色的消息合并为一组
   * - 'divider': 按分割角色分组（每条分割角色消息单独成组，其他消息在两个分割角色之间合并为一组）
   * - 自定义函数: (messages, dividerRole) => BubbleMessageGroup[]
   *
   * 特殊情况：
   * - hidden 的消息需要单独分组，连续的 hidden 可以同一组
   */
  groupStrategy?: 'consecutive' | 'divider' | BubbleGroupFunction
  /**
   * 'divider' 策略的分割角色
   * 具有此角色的消息将作为分割线
   * @default 'user'
   */
  dividerRole?: string
  /**
   * 当消息没有角色或角色为空时，使用此角色
   * @default 'assistant'
   */
  fallbackRole?: string
  /**
   * 角色配置（头像、位置、形状）
   */
  roleConfigs?: Record<string, BubbleRoleConfig>
  contentRenderMode?: BubbleProps['contentRenderMode']
  contentResolver?: BubbleProps['contentResolver']
  /**
   * 是否跟随渲染内容的尺寸变化自动滚动到底部。
   * 图片、Markdown 和自定义渲染器等异步增高时会继续跟随；用户向上滚动时暂停，回到底部后恢复。
   * 支持运行时响应式切换，不影响 scrollToBottom() 的手动调用。
   *
   * @default false
   */
  autoScroll?: boolean
}

export interface BubbleProviderProps {
  boxRendererMatches?: BubbleBoxRendererMatch[]
  contentRendererMatches?: BubbleContentRendererMatch[]
  boxAttributes?: BubbleBoxAttributesConfig
  contentAttributes?: BubbleContentAttributesConfig
  fallbackBoxRenderer?: Component<BubbleBoxRendererProps>
  fallbackContentRenderer?: Component<BubbleContentRendererProps>
  errorRenderer?: Component<BubbleErrorRendererProps> | null
  store?: Record<string, unknown>
}

type BubbleListSlotProps = BubbleSlotProps & {
  messageIndexes: number[]
}

export interface BubbleListSlots {
  prefix?: (slotProps: BubbleListSlotProps) => VNode | VNode[]
  suffix?: (slotProps: BubbleListSlotProps) => VNode | VNode[]
  after?: (slotProps: BubbleListSlotProps) => VNode | VNode[]
  'content-footer'?: (slotProps: BubbleListSlotProps & { contentIndex?: number }) => VNode | VNode[]
}
