import type { AnchorProps } from './types'
import { isComposingKeyboardEvent } from '../interaction'
import { ANCHOR_TARGET_SELECTOR, queryAnchorTargetById } from './target'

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
  scheduleMeasure: () => void,
) {
  let pending: { id: string; element: HTMLElement; top: number } | undefined
  let timeout: number | undefined
  let selectionId: string | undefined
  const document = host.ownerDocument

  function target(id: string) {
    return queryAnchorTargetById(getOptions().scrollContainer ?? document, id)
  }

  function viewport(): AnchorViewport {
    const container = getOptions().scrollContainer
    if (container) {
      return {
        top: container.getBoundingClientRect().top + container.clientTop,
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
      const { id, element, top } = pending
      if (!element.isConnected || !(scrollContainer ?? document).contains(element) || element.dataset.anchorId !== id) {
        release()
      } else {
        if (Math.abs(bounds.scrollTop - top) > 2) return
        clearPending()
      }
    }

    // querySelectorAll is in document order. Consume the first target for each ID.
    const ids = new Set(items.map((item) => item.id))
    const anchors: { id: string; top: number }[] = []
    for (const element of (scrollContainer ?? document).querySelectorAll<HTMLElement>(ANCHOR_TARGET_SELECTOR)) {
      const id = element.dataset.anchorId!
      if (!ids.delete(id)) continue
      const rect = element.getBoundingClientRect()
      if (
        id === selectionId &&
        rect.bottom > bounds.top + Math.max(0, activeOffset) &&
        rect.top < bounds.top + bounds.clientHeight
      ) {
        setActiveId(id)
        return
      }
      anchors.push({ id, top: rect.top })
    }
    selectionId = undefined
    if (anchors.length === 0) return
    const id = resolveAnchorActiveId(bounds, anchors, activeOffset)
    if (id !== undefined) setActiveId(id)
  }

  function scrollTo(id: string) {
    release()
    const element = target(id)
    if (!element) return
    const request = { id, element, top: 0 }
    pending = request
    selectionId = id
    setActiveId(id)
    // A synchronous host can change the layout, replace the node or navigate again.
    if (pending !== request) return
    if (target(id) !== element) {
      release()
      return
    }
    const bounds = viewport()
    const margin = Number.parseFloat(view.getComputedStyle(element).scrollMarginTop) || 0
    const top = bounds.scrollTop + element.getBoundingClientRect().top - bounds.top - margin
    request.top = Math.max(0, Math.min(top, bounds.scrollHeight - bounds.clientHeight))
    const scrollRoot = getOptions().scrollContainer ?? view
    scrollRoot.scrollTo({
      top: request.top,
      behavior: view.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
    if (pending !== request) return
    if (Math.abs(viewport().scrollTop - request.top) <= 2) clearPending()
    else
      timeout = view.setTimeout(() => {
        if (pending === request) finish()
      }, 2000)
    return element
  }

  function clearPending() {
    view.clearTimeout(timeout)
    timeout = undefined
    pending = undefined
  }

  function finish() {
    if (!pending) return
    clearPending()
    scheduleMeasure()
  }

  function release() {
    clearPending()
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
    finish,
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
