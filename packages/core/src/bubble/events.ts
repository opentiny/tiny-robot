import type { BubbleEvent } from './types'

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
