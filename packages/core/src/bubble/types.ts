export interface BubbleMessageIdentity {
  id?: string
  renderKey?: string
}

export interface BubbleGroupMessage extends BubbleMessageIdentity {
  role?: string
}

export interface BubbleGroupRoleConfig {
  hidden?: boolean
}

export type BubbleMessageGroup<M extends BubbleGroupMessage = BubbleGroupMessage> = {
  role: string
  messages: M[]
  messageIndexes: number[]
  /** @deprecated Use messageIndexes instead. Custom groups may contain non-contiguous messages. */
  startIndex?: number
}

export type BubbleGroupStrategy<M extends BubbleGroupMessage> =
  'divider' | 'consecutive' | ((messages: M[], dividerRole?: string) => BubbleMessageGroup<M>[])

export interface BubbleGroupHistory {
  readonly groupKeys: ReadonlyMap<string, string>
  readonly nextKey: number
}

export interface KeyedBubbleMessageGroup<M extends BubbleGroupMessage> {
  group: BubbleMessageGroup<M>
  key: string | number
}

/**
 * 工具调用接口（支持 OpenAI 格式）
 */
export interface BubbleToolCall {
  id: string
  type: 'function' | string
  function: {
    name: string
    arguments: string
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [x: string]: any
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type BubbleContentItem = { type: string; [key: string]: any }

export type BubbleContent = string | BubbleContentItem[]

export interface BubbleAskUserQuestionOption {
  label: string
  description?: string
}

export interface BubbleAskUserQuestionBase {
  id: string
  summary?: string
  question: string
}

export interface BubbleAskUserTextQuestion extends BubbleAskUserQuestionBase {
  options?: never
  multiSelect?: never
  allowCustom?: never
}

export interface BubbleAskUserChoiceQuestion extends BubbleAskUserQuestionBase {
  options: BubbleAskUserQuestionOption[]
  multiSelect: boolean
  allowCustom: boolean
}

export type BubbleAskUserQuestion = BubbleAskUserTextQuestion | BubbleAskUserChoiceQuestion

/** Content emitted by the `ask_user` tool protocol. */
export interface BubbleAskUserContent {
  type: 'ask_user'
  id?: string
  heading?: string
  questions: BubbleAskUserQuestion[]
}

export type BubbleRenderMessage<
  T extends BubbleContent = BubbleContent,
  S extends Record<string, unknown> = Record<string, unknown>,
> = {
  id?: string
  role?: string
  content?: T
  reasoning_content?: string
  tool_calls?: BubbleToolCall[]
  tool_call_id?: string
  name?: string
  loading?: boolean
  state?: S
}

export type BubbleContentResolver<M extends BubbleRenderMessage = BubbleRenderMessage> = (
  message: M,
) => BubbleContent | undefined

export type BubbleAttributes = Record<string, unknown>

export type BubbleBoxRendererContext = {
  contentRenderMode: 'single' | 'split'
  resolvedMessageContent: BubbleContent | undefined
}

export type BubbleBoxAttributesResolver<M extends BubbleRenderMessage = BubbleRenderMessage> = (
  messages: M[],
  content: BubbleContentItem | undefined,
  contentIndex: number | undefined,
) => BubbleAttributes | undefined

export type BubbleContentAttributesResolver<M extends BubbleRenderMessage = BubbleRenderMessage> = (
  message: M,
  content: BubbleContentItem,
  contentIndex: number,
) => BubbleAttributes | undefined

export type BubbleBoxAttributesConfig<M extends BubbleRenderMessage = BubbleRenderMessage> =
  BubbleAttributes | BubbleBoxAttributesResolver<M>
export type BubbleContentAttributesConfig<M extends BubbleRenderMessage = BubbleRenderMessage> =
  BubbleAttributes | BubbleContentAttributesResolver<M>

export type BubbleContentRendererContext = {
  resolvedMessageContent: BubbleContent | undefined
}

export type BubbleBoxRendererMatch<R, M extends BubbleRenderMessage = BubbleRenderMessage> = {
  /**
   * 匹配函数，用于判断是否应该使用此渲染器
   * @param messages - 消息数组
   * @param content - Box 仅包含一条消息时传入的内容项。single 模式为解析后内容的第一项，split 模式为 contentIndex 对应的内容项；Box 包含多条消息时为 undefined
   * @param contentIndex - Box 仅包含一条消息时传入的内容索引。single 模式为 0，split 模式为当前索引；Box 包含多条消息时为 undefined
   * @param context - Box 的渲染模式，以及单条消息经过 contentResolver 解析后的完整内容
   * @returns 如果匹配则返回 true，否则返回 false
   */
  find: (
    messages: M[],
    content: BubbleContentItem | undefined,
    contentIndex: number | undefined,
    context: BubbleBoxRendererContext,
  ) => boolean
  renderer: R
  priority?: number
  attributes?: BubbleBoxAttributesConfig<M>
}

export type BubbleContentRendererMatch<R, M extends BubbleRenderMessage = BubbleRenderMessage> = {
  /**
   * 匹配函数，用于判断是否应该使用此渲染器
   * @param message - 消息对象
   * @param content - 解析后的当前项。字符串转为文本项，缺失时使用空文本项。
   * @param contentIndex - 数组取当前索引，字符串取 0
   * @param context - 单条消息的完整解析结果
   * @returns 如果匹配则返回 true，否则返回 false
   */
  find: (
    message: M,
    content: BubbleContentItem,
    contentIndex: number,
    context?: BubbleContentRendererContext,
  ) => boolean
  renderer: R
  priority?: number
  attributes?: BubbleAttributes
}

export type BubbleEvent =
  | {
      name: 'state:update'
      payload: {
        key: string
        value: unknown
      }
    }
  | {
      name: string
      payload?: unknown
    }

/** 渲染身份仅用于视图复用，事件使用分组保存的消息下标。 */
export type BubbleViewMessage = BubbleRenderMessage & BubbleMessageIdentity

export interface BubbleViewSlot {
  messages: BubbleViewMessage[]
  role?: string
  messageIndexes?: number[]
  contentIndex?: number
}

export interface BubbleViewRole<Avatar, Box, Content> {
  avatar?: Avatar
  placement?: 'start' | 'end'
  shape?: 'corner' | 'rounded' | 'none'
  hidden?: boolean
  fallbackBoxRenderer?: Box
  fallbackContentRenderer?: Content
}

export interface BubbleViewContent<Body> {
  message: BubbleViewMessage
  content: BubbleContentItem
  contentIndex: number
  attributes: BubbleAttributes
  store: Record<string, unknown>
  emit: (event: BubbleEvent) => void
  renderContent: (message: BubbleViewMessage) => Body
}
