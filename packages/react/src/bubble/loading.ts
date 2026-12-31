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
  // A Box can omit its children. Only an actual suspension promises a retry.
  const suspended = new Set<number>()
  let candidate = Infinity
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
    suspend(index: number) {
      suspended.add(index)
    },
    retry(index: number) {
      if (!suspended.delete(index)) return
      resume?.()
      pending = undefined
      resume = undefined
    },
    initial(index: number) {
      candidate = Math.min(candidate, index)
      if (firstBubbleLoadingIndex(suspended) >= candidate) return candidate
      pending ??= new Promise<void>((resolve) => {
        resume = resolve
      })
      throw pending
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

type LoadingGroup = ReturnType<typeof createLoadingGroup>

// Watch the render call React actually makes, including the inner type of memo,
// the render function of forwardRef and a class instance's render method.
// Never mutate shared component definitions or change browser component identity.
export function observeServerRenderer<T extends object>(renderer: T, group: LoadingGroup, index: number): T {
  if (typeof window !== 'undefined') return renderer
  if (typeof renderer !== 'function') {
    if (
      'type' in renderer &&
      renderer.type &&
      (typeof renderer.type === 'function' || typeof renderer.type === 'object')
    ) {
      return { ...renderer, type: observeServerRenderer(renderer.type, group, index) }
    }
    if ('render' in renderer && typeof renderer.render === 'function') {
      return { ...renderer, render: observeServerRenderer(renderer.render, group, index) }
    }
    return renderer
  }

  function attempt<R>(run: () => R): R {
    group.retry(index)
    try {
      return run()
    } catch (error) {
      if (isSuspension(error)) group.suspend(index)
      throw error
    }
  }

  return new Proxy(renderer, {
    get(target, key, receiver) {
      const value = Reflect.get(target, key, receiver)
      if (key !== 'getDerivedStateFromProps' || typeof value !== 'function') return value
      return (...args: unknown[]) => attempt(() => Reflect.apply(value, target, args))
    },
    apply(target, receiver, args) {
      return attempt(() => Reflect.apply(target, receiver, args))
    },
    construct(target, args, newTarget) {
      return attempt(() => {
        const instance = Reflect.construct(target, args, newTarget)
        const render = instance.render.bind(instance)
        instance.render = () => attempt(render)
        return instance
      })
    },
  })
}

export function useContentRenderer(
  group: LoadingGroup | undefined,
  index: number,
  renderer: ComponentType<BubbleContentProps> | undefined,
) {
  const loading = renderer === BubbleRenderers.Loading
  const active = loading ? group : undefined
  useIsomorphicLayoutEffect(() => active?.register(index), [active, index])
  const first = useSyncExternalStore(
    active?.subscribe ?? noopSubscribe,
    active?.first ?? noMatch,
    () => active?.initial(index) ?? Infinity,
  )
  if (active && first !== index) return
  return group && renderer && !loading ? observeServerRenderer(renderer, group, index) : renderer
}
