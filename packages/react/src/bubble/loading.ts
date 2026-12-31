import { useSyncExternalStore } from 'react'
import { firstBubbleLoadingIndex } from '@opentiny/tiny-robot-core/bubble'
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect'

// Content can be mounted under a different Provider inside each custom Box.
// Register only committed matches so suspended renders cannot hide the active spinner.
export function createLoadingGroup() {
  const matches = new Map<symbol, number>()
  const listeners = new Set<() => void>()
  // SSR and the initial hydration pass visit the actual Loading outlets in
  // render order. Keep this snapshot separate from committed subscriptions.
  let initial: number | undefined
  let first = Infinity
  function notify() {
    const next = firstBubbleLoadingIndex(matches.values())
    if (next === first) return
    first = next
    listeners.forEach((listener) => listener())
  }
  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    first: () => first,
    initial(index: number) {
      return (initial ??= index)
    },
    register(index: number) {
      const id = Symbol()
      matches.set(id, index)
      notify()
      return () => {
        matches.delete(id)
        notify()
      }
    },
  }
}

export function useFirstLoading(group: ReturnType<typeof createLoadingGroup>, index: number) {
  useIsomorphicLayoutEffect(() => group.register(index), [group, index])
  return useSyncExternalStore(group.subscribe, group.first, () => group.initial(index)) === index
}
