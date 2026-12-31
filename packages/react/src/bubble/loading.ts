import { useSyncExternalStore } from 'react'
import { firstBubbleLoadingIndex } from '@opentiny/tiny-robot-core/bubble'
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect'

// Content can be mounted under a different Provider inside each custom Box.
// Register only committed matches so suspended renders cannot hide the active spinner.
export function createLoadingGroup() {
  const matches = new Map<symbol, number>()
  const listeners = new Set<() => void>()
  // Streaming SSR may visit a later Box first. Only publish a spinner once
  // all preceding outlets have matched in their own Provider scopes.
  const visited = new Set<number>()
  let candidate = Infinity
  let cursor = 0
  let pending: Promise<void> | undefined
  let resume: (() => void) | undefined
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
    initial(index: number, loading: boolean) {
      visited.add(index)
      if (loading) candidate = Math.min(candidate, index)
      while (visited.has(cursor)) cursor++
      if (candidate < cursor) {
        resume?.()
        return candidate
      }
      if (loading) {
        pending ??= new Promise<void>((resolve) => {
          resume = resolve
        })
        throw pending
      }
      return Infinity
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

const noopSubscribe = () => () => {}
const noMatch = () => Infinity

export function useContentVisibility(
  group: ReturnType<typeof createLoadingGroup> | undefined,
  index: number,
  loading: boolean,
) {
  const active = loading ? group : undefined
  useIsomorphicLayoutEffect(() => active?.register(index), [active, index])
  const first = useSyncExternalStore(
    active?.subscribe ?? noopSubscribe,
    active?.first ?? noMatch,
    () => group?.initial(index, loading) ?? Infinity,
  )
  return !active || first === index
}
