import { createBubbleStateUpdate } from '@opentiny/tiny-robot-core/bubble'
import { useBubbleEventFn } from './useBubbleEvent'

export function useBubbleStateChangeFn() {
  const handleBubbleEvent = useBubbleEventFn()

  return (key: string, value: unknown) => handleBubbleEvent(createBubbleStateUpdate(key, value))
}
