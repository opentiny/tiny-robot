import { useSyncExternalStore, type ComponentType } from 'react'
import { firstBubbleLoadingIndex } from '@opentiny/tiny-robot-core/bubble'
import type { BubbleContentProps } from './types'
import { BubbleRenderers } from './renderers'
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
    // A recursive outlet can suspend even after its parent returned JSX.
    begin(index: number) {
      if (visited.delete(index)) cursor = Math.min(cursor, index)
    },
    initial(index: number, loading: boolean) {
      visited.add(index)
      if (loading) candidate = Math.min(candidate, index)
      while (visited.has(cursor)) cursor++
      if (candidate < cursor) {
        resume?.()
        pending = undefined
        resume = undefined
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

// React retries thrown thenables and the opaque signal thrown by React 19 use().
// Neither should let a later spinner through before the retry.
function isSuspension(error: unknown) {
  if (error instanceof Error && error.message.startsWith('Suspense Exception: This is not a real error!')) return true
  return typeof (error as PromiseLike<unknown> | null)?.then === 'function'
}

export function useContentRenderer(
  group: ReturnType<typeof createLoadingGroup> | undefined,
  index: number,
  renderer: ComponentType<BubbleContentProps> | undefined,
) {
  const loading = renderer === BubbleRenderers.Loading
  // A custom function can suspend before returning a recursive renderContent.
  // Let React run it with its own hooks and only advance the server cursor on
  // a successful return. Never change the component identity in the browser.
  const defer =
    typeof window === 'undefined' &&
    group &&
    !loading &&
    typeof renderer === 'function' &&
    !renderer.prototype?.isReactComponent
  const active = loading ? group : undefined
  useIsomorphicLayoutEffect(() => active?.register(index), [active, index])
  const first = useSyncExternalStore(active?.subscribe ?? noopSubscribe, active?.first ?? noMatch, () =>
    defer ? Infinity : (group?.initial(index, loading) ?? Infinity),
  )
  if (active && first !== index) return
  if (!defer) return renderer
  return new Proxy(renderer, {
    apply(target, receiver, args) {
      group.begin(index)
      try {
        const result = Reflect.apply(target, receiver, args)
        group.initial(index, false)
        return result
      } catch (error) {
        // A failed boundary emits its fallback and will not retry on the server.
        if (!isSuspension(error)) group.initial(index, false)
        throw error
      }
    },
  })
}
