import type { AnchorProps } from '../../anchor/types'
import { isComposingKeyboardEvent } from '../interaction'
import { queryAnchorTargetById } from './target'

export function isAnchorEditable(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  return Boolean(element?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(element?.tagName ?? ''))
}

interface AnchorViewport {
  top: number
  scrollTop: number
  clientHeight: number
  scrollHeight: number
}

export function resolveAnchorActiveId(
  viewport: AnchorViewport,
  anchors: readonly { id: string; top: number }[],
  offset = 120,
) {
  const { top, scrollTop, clientHeight, scrollHeight } = viewport
  if (scrollHeight - clientHeight > 2 && scrollTop + clientHeight >= scrollHeight - 2) {
    return anchors.at(-1)?.id
  }
  const threshold = top + Math.max(0, offset)
  let activeId = anchors[0]?.id
  for (const anchor of anchors) {
    if (anchor.top > threshold) break
    activeId = anchor.id
  }
  return activeId
}

export function createAnchorScroll(
  host: HTMLElement,
  view: Window & typeof globalThis,
  getOptions: () => AnchorProps,
  setActiveId: (id: string) => void,
) {
  let pending: { id: string; element: HTMLElement; top: number; startedAt: number } | undefined
  let selectionId: string | undefined
  const document = host.ownerDocument

  function target(id: string) {
    return queryAnchorTargetById(getOptions().scrollContainer ?? document, id)
  }

  function viewport(): AnchorViewport {
    const container = getOptions().scrollContainer
    if (container) {
      return {
        top: container.getBoundingClientRect().top,
        scrollTop: container.scrollTop,
        clientHeight: container.clientHeight,
        scrollHeight: container.scrollHeight,
      }
    }
    return {
      top: 0,
      scrollTop: view.scrollY || document.scrollingElement?.scrollTop || 0,
      clientHeight: view.innerHeight,
      scrollHeight: Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0),
    }
  }

  function sync() {
    const { items, activeOffset = 120, scrollContainer } = getOptions()
    const bounds = viewport()
    if (pending) {
      // Smooth-scroll coordinates belong to the original node, even if its ID is reused.
      const { id, element, top, startedAt } = pending
      if (!element.isConnected || !(scrollContainer ?? document).contains(element) || element.dataset.anchorId !== id) {
        release()
      } else {
        if (Math.abs(bounds.scrollTop - top) > 2 && Date.now() - startedAt <= 2000) return
        pending = undefined
      }
    }

    if (selectionId !== undefined) {
      const selected = target(selectionId)
      if (selected?.isConnected) {
        const rect = selected.getBoundingClientRect()
        if (rect.bottom > bounds.top + Math.max(0, activeOffset) && rect.top < bounds.top + bounds.clientHeight) {
          setActiveId(selectionId)
          return
        }
      }
      selectionId = undefined
    }

    const anchors = items.flatMap(({ id }) => {
      const element = target(id)
      return element ? [{ id, element, top: element.getBoundingClientRect().top }] : []
    })
    anchors.sort((left, right) => {
      const position = left.element.compareDocumentPosition(right.element)
      if (position & 4 /* DOCUMENT_POSITION_FOLLOWING */) return -1
      if (position & 2 /* DOCUMENT_POSITION_PRECEDING */) return 1
      return left.top - right.top
    })
    if (anchors.length === 0) return
    const id = resolveAnchorActiveId(bounds, anchors, activeOffset)
    if (id !== undefined) setActiveId(id)
  }

  function scrollTo(id: string) {
    const element = target(id)
    if (!element) return
    const bounds = viewport()
    const margin = Number.parseFloat(view.getComputedStyle(element).scrollMarginTop) || 0
    const top = bounds.scrollTop + element.getBoundingClientRect().top - bounds.top - margin
    const nextTop = Math.max(0, Math.min(top, bounds.scrollHeight - bounds.clientHeight))
    const request = { id, element, top: nextTop, startedAt: Date.now() }
    pending = request
    selectionId = id
    const scrollRoot = getOptions().scrollContainer ?? view
    setActiveId(id)
    // A synchronous callback can destroy, rebind or start another navigation.
    if (pending !== request) return
    if (target(id) !== element) {
      release()
      return
    }
    scrollRoot.scrollTo({
      top: nextTop,
      behavior: view.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
    return pending === request ? element : undefined
  }

  function release() {
    pending = undefined
    selectionId = undefined
  }

  function handleKeydown(event: KeyboardEvent) {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      isComposingKeyboardEvent(event) ||
      (event.target instanceof view.Node && host.contains(event.target)) ||
      isAnchorEditable(event.target)
    ) {
      return
    }
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) release()
  }

  return {
    sync,
    scrollTo,
    release,
    handleKeydown,
    reconcileItems(items: AnchorProps['items']) {
      const id = pending?.id ?? selectionId
      if (id !== undefined && !items.some((item) => item.id === id)) release()
    },
    reconcileActiveId(id?: string) {
      if (selectionId !== id) selectionId = undefined
    },
  }
}
