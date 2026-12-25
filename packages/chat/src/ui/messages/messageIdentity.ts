import { isReactive, toRaw } from 'vue'
import type { BubbleMessageGroup } from '@opentiny/tiny-robot'
import type { ChatMessageItem, ChatRequestView } from '../../types'

export type ChatStreamMessageState = 'history' | 'current' | 'unknown'

export function createMessageIdentity(scope: string) {
  const objects = new WeakMap<ChatMessageItem, number>()
  let nextId = 0
  return (message: ChatMessageItem, conversationId?: string | null): string => {
    const metadataId = (message.metadata?.['chat_action_metadata'] as { id?: string } | undefined)?.id
    const key = message.renderKey
      ? ['key', message.renderKey]
      : message.id
        ? ['id', message.id]
        : metadataId
          ? ['metadata-id', metadataId]
          : null
    if (key) return JSON.stringify([scope, conversationId ?? null, ...key])

    const original = toRaw(message)
    if (!objects.has(original)) objects.set(original, ++nextId)
    return JSON.stringify([scope, conversationId ?? null, 'object', objects.get(original)])
  }
}

/**
 * Return the previously derived message when nothing visible to renderers changed, so that streaming one message does
 * not invalidate the others. Plain nested objects may be mutated in place without notifying renderers, so messages
 * holding them are never reused.
 */
export function reuseUnchangedMessage(previous: ChatMessageItem | undefined, next: ChatMessageItem): ChatMessageItem {
  if (!previous) return next
  const entries = Object.entries(next)
  const unchanged =
    entries.length === Object.keys(previous).length &&
    entries.every(
      ([key, value]) =>
        Object.is(previous[key as keyof ChatMessageItem], value) &&
        (typeof value !== 'object' || value === null || isReactive(value)),
    )
  return unchanged ? previous : next
}

export function resolveStreamState(
  message: ChatMessageItem,
  request?: ChatRequestView,
  messageState: ChatStreamMessageState = 'history',
): NonNullable<ChatMessageItem['streamState']> {
  if (message.streamState) return message.streamState
  if (request && ['completed', 'aborted', 'paused', 'error'].includes(request.state)) return 'finished'
  if (message.role === 'user' || message.role === 'system') return 'finished'
  if (request?.state === 'processing') {
    if (messageState === 'current' && !['calling-tools', 'pausing'].includes(request.processingState ?? '')) {
      return 'streaming'
    }
    return messageState === 'unknown' ? 'unknown' : 'finished'
  }
  return 'finished'
}

export function getMessageAnchorText(message: ChatMessageItem): string {
  const content = message.state?.content ?? message.content
  if (typeof content === 'string') return content.trim()
  if (Array.isArray(content))
    return content
      .filter((part) => part && part.type === 'text' && typeof part.text === 'string')
      .map((part) => part.text)
      .join(' ')
      .trim()
  return ''
}

export function getAdditionalAnchorIndexes(groups: BubbleMessageGroup[], messages: ChatMessageItem[]): Set<number> {
  return new Set(
    groups.flatMap((group) =>
      group.role === 'user' ? group.messageIndexes.slice(1).filter((index) => messages[index]?.role === 'user') : [],
    ),
  )
}
