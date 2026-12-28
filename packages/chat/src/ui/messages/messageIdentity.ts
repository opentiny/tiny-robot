import { toRaw } from 'vue'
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

/** Limits the properties inspected per message, which bounds the cost of checking messages that carry large data. */
const MAX_INSPECTED_PROPERTIES = 100
const messageSnapshots = new WeakMap<ChatMessageItem, readonly unknown[]>()
/**
 * Raw field values that cannot be recorded, and nested objects that exceed the limit on their own. They are never
 * inspected again, so messages holding them are never reused.
 */
const unsupportedValues = new WeakSet<object>()

const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null

/**
 * Flatten a message and its nested data into a list of values, object identities, key counts, keys and whether each key
 * is enumerable. Two equal lists describe the same data. Nested data is read from the raw objects, which avoids proxy
 * overhead and detects mutations that do not notify renderers.
 *
 * Only plain data is supported. Accessors, functions and class instances can return different results without any
 * recorded value changing, and accessors must not run outside their proxy, so messages holding them return undefined.
 */
function takeMessageSnapshot(message: ChatMessageItem): readonly unknown[] | undefined {
  const messageKeys = Reflect.ownKeys(message)
  if (messageKeys.length > MAX_INSPECTED_PROPERTIES) return undefined
  const fields = messageKeys.map((key) => [key, Reflect.get(message, key) as unknown] as const)
  if (fields.some(([, value]) => isObject(value) && unsupportedValues.has(toRaw(value)))) return undefined

  const snapshot: unknown[] = []
  const visited = new Set<object>()
  let remaining = MAX_INSPECTED_PROPERTIES - fields.length
  const record = (value: unknown): boolean => {
    snapshot.push(value)
    if (!isObject(value)) return typeof value !== 'function'
    const target = toRaw(value)
    if (unsupportedValues.has(target)) return false
    if (visited.has(target)) return true
    visited.add(target)
    const prototype = Object.getPrototypeOf(target)
    if (prototype !== Object.prototype && prototype !== Array.prototype && prototype !== null) return false
    const keys = Reflect.ownKeys(target)
    if (keys.length > MAX_INSPECTED_PROPERTIES) unsupportedValues.add(target)
    remaining -= keys.length
    if (remaining < 0) return false
    snapshot.push(keys.length)
    return keys.every((key) => {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key)
      snapshot.push(key, descriptor?.enumerable)
      return descriptor !== undefined && 'value' in descriptor && record(descriptor.value)
    })
  }
  for (const [key, value] of fields) {
    snapshot.push(key)
    if (record(value)) continue
    if (isObject(value)) unsupportedValues.add(toRaw(value))
    return undefined
  }
  return snapshot
}

/**
 * Return the previously derived message when its data has not changed since it was derived, so that streaming one
 * message does not invalidate the others. `previous` must be a message returned by this function.
 */
export function reuseUnchangedMessage(previous: ChatMessageItem | undefined, next: ChatMessageItem): ChatMessageItem {
  const snapshot = takeMessageSnapshot(next)
  if (!snapshot) return next
  const previousSnapshot = previous && messageSnapshots.get(previous)
  if (
    previousSnapshot?.length === snapshot.length &&
    snapshot.every((value, index) => Object.is(value, previousSnapshot[index]))
  ) {
    return previous!
  }
  messageSnapshots.set(next, snapshot)
  return next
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
