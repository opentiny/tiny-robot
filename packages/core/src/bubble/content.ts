import type {
  BubbleAskUserContent,
  BubbleAskUserQuestion,
  BubbleContent,
  BubbleRenderMessage,
  BubbleToolCall,
} from './types'

const QUESTION_ID_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,99}$/
const MAX_HEADING_LENGTH = 200
const MAX_QUESTION_SUMMARY_LENGTH = 100
const MAX_QUESTION_LENGTH = 1000
const MAX_QUESTION_COUNT = 20
const MAX_OPTION_COUNT = 50
const MAX_OPTION_LABEL_LENGTH = 200
const MAX_OPTION_DESCRIPTION_LENGTH = 500

const hasOnlyKeys = (value: Record<string, unknown>, keys: readonly string[]) => {
  const allowed = new Set(keys)
  return Object.keys(value).every((key) => allowed.has(key))
}

function isNonEmptyString(value: unknown, maxLength: number): value is string {
  if (typeof value !== 'string') return false
  const length = value.trim().length
  return length > 0 && length <= maxLength
}

const isAskUserQuestion = (value: unknown): value is BubbleAskUserQuestion => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const question = value as Record<string, unknown>
  if (
    !hasOnlyKeys(question, ['id', 'summary', 'question', 'options', 'multiSelect', 'allowCustom']) ||
    typeof question.id !== 'string' ||
    !QUESTION_ID_PATTERN.test(question.id) ||
    (question.summary !== undefined && !isNonEmptyString(question.summary, MAX_QUESTION_SUMMARY_LENGTH)) ||
    !isNonEmptyString(question.question, MAX_QUESTION_LENGTH)
  ) {
    return false
  }

  if (question.options === undefined) {
    return question.multiSelect === undefined && question.allowCustom === undefined
  }

  const optionLabels = new Set<string>()
  const hasValidOptions =
    Array.isArray(question.options) &&
    question.options.length > 0 &&
    question.options.length <= MAX_OPTION_COUNT &&
    question.options.every((option) => {
      if (!option || typeof option !== 'object') {
        return false
      }
      const choice = option as Record<string, unknown>
      if (
        !hasOnlyKeys(choice, ['label', 'description']) ||
        !isNonEmptyString(choice.label, MAX_OPTION_LABEL_LENGTH) ||
        (choice.description !== undefined && !isNonEmptyString(choice.description, MAX_OPTION_DESCRIPTION_LENGTH))
      ) {
        return false
      }

      const normalizedLabel = choice.label.trim()
      if (optionLabels.has(normalizedLabel)) {
        return false
      }
      optionLabels.add(normalizedLabel)
      return true
    })

  return hasValidOptions && typeof question.multiSelect === 'boolean' && typeof question.allowCustom === 'boolean'
}

export const isBubbleAskUserContent = (value: unknown): value is BubbleAskUserContent => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const content = value as Record<string, unknown>
  return (
    content.type === 'ask_user' &&
    hasOnlyKeys(content, ['type', 'id', 'heading', 'questions']) &&
    (content.id === undefined || (typeof content.id === 'string' && content.id.trim().length > 0)) &&
    (content.heading === undefined || isNonEmptyString(content.heading, MAX_HEADING_LENGTH)) &&
    Array.isArray(content.questions) &&
    content.questions.length > 0 &&
    content.questions.length <= MAX_QUESTION_COUNT &&
    content.questions.every(isAskUserQuestion) &&
    new Set(content.questions.map((question) => question.id)).size === content.questions.length
  )
}

const getAskUserContentFromToolCall = (toolCall: BubbleToolCall | undefined): BubbleAskUserContent | undefined => {
  if (
    toolCall?.function?.name !== 'ask_user' ||
    typeof toolCall.id !== 'string' ||
    typeof toolCall.function.arguments !== 'string'
  ) {
    return undefined
  }

  try {
    const argumentsValue: unknown = JSON.parse(toolCall.function.arguments)
    if (
      !argumentsValue ||
      typeof argumentsValue !== 'object' ||
      Array.isArray(argumentsValue) ||
      !hasOnlyKeys(argumentsValue as Record<string, unknown>, ['heading', 'questions'])
    ) {
      return undefined
    }

    const content = { ...(argumentsValue as Record<string, unknown>), type: 'ask_user', id: toolCall.id }
    return isBubbleAskUserContent(content) ? content : undefined
  } catch {
    return undefined
  }
}

export const resolveBubbleMessageContent = (message: BubbleRenderMessage): BubbleContent | undefined => {
  const askUserRuntime = message.state?.askUserRuntime as { toolCallId?: unknown } | undefined
  const toolCallStates = message.state?.toolCall as Record<string, { status?: unknown }> | undefined
  const askUserContents =
    message.tool_calls?.flatMap((toolCall) => {
      const toolCallStatus = toolCallStates?.[toolCall.id]?.status
      if (
        toolCallStatus !== 'awaiting-approval' ||
        (typeof askUserRuntime?.toolCallId === 'string' && askUserRuntime.toolCallId !== toolCall.id)
      ) {
        return []
      }

      const content = getAskUserContentFromToolCall(toolCall)
      return content ? [content] : []
    }) ?? []

  if (askUserContents.length === 0) {
    return message.content
  }

  if (Array.isArray(message.content) && message.content.some(isBubbleAskUserContent)) {
    return message.content
  }

  if (Array.isArray(message.content)) {
    return [...message.content, ...askUserContents]
  }

  if (typeof message.content === 'string' && message.content.length > 0) {
    return [{ type: 'text', text: message.content }, ...askUserContents]
  }

  return askUserContents
}

export const getBubbleAskUserInteractionId = (
  content: Pick<BubbleAskUserContent, 'id'>,
  contentIndex: number,
  messageId?: string,
) => {
  return content.id ?? `ask-user-${messageId ?? 'message'}-${contentIndex}`
}

export function getBubbleAskUserIds(content: BubbleContent | undefined, messageId?: string): string[] {
  if (!Array.isArray(content)) return []
  return content.flatMap((item, index) =>
    isBubbleAskUserContent(item) ? [getBubbleAskUserInteractionId(item, index, messageId)] : [],
  )
}

export function resolveBubbleTools(message: BubbleRenderMessage, resolved: BubbleContent | undefined, index: number) {
  const hasCard = Array.isArray(resolved) && resolved.some(isBubbleAskUserContent)
  const askUserOwnsAttributes = Array.isArray(resolved) && isBubbleAskUserContent(resolved[index])
  const syntheticAskUser =
    askUserOwnsAttributes && !(Array.isArray(message.content) && isBubbleAskUserContent(message.content[index]))
  const toolCalls =
    message.tool_calls?.flatMap((toolCall, index) =>
      hasCard && getAskUserContentFromToolCall(toolCall) ? [] : [{ toolCall, index }],
    ) ?? []
  return { toolCalls, syntheticAskUser, askUserOwnsAttributes }
}
