import type { BubbleEvent, BubbleMessageGroup } from './types'
import { resolveBubbleMessageIndex } from './messageGroups'

export function createBubbleStateUpdate(key: string, value: unknown) {
  return { name: 'state:update' as const, payload: { key, value } }
}

export function getBubbleStateChange(event: BubbleEvent, contentIndex: number) {
  const { payload } = event
  if (
    event.name !== 'state:update' ||
    !payload ||
    typeof payload !== 'object' ||
    !('key' in payload) ||
    typeof payload.key !== 'string' ||
    !('value' in payload)
  ) {
    return undefined
  }

  return { key: payload.key, value: payload.value, contentIndex }
}

export type IndexedBubbleEvent = BubbleEvent & { messageIndex: number; contentIndex: number }
export type BubbleStateChange = NonNullable<ReturnType<typeof getBubbleStateChange>> & { messageIndex: number }

export function createIndexedBubbleEmitter(
  group: Pick<BubbleMessageGroup, 'messageIndexes'> | undefined,
  localIndex: number,
  contentIndex: number,
  onEvent?: (event: IndexedBubbleEvent) => void,
  onChange?: (change: BubbleStateChange) => void,
) {
  return (event: BubbleEvent) => {
    const messageIndex = group ? resolveBubbleMessageIndex(group, localIndex) : 0
    if (messageIndex === undefined) return
    onEvent?.({ ...event, messageIndex, contentIndex })
    const change = getBubbleStateChange(event, contentIndex)
    if (change) onChange?.({ ...change, messageIndex })
  }
}
