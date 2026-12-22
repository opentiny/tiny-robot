import { revealAnchorItem } from './reveal'
import { ANCHOR_ITEM_SELECTOR } from './target'

export function createAnchorLayout(
  host: HTMLElement,
  overlay: HTMLElement,
  nav: HTMLElement,
  view: Window,
  getContainer: () => HTMLElement | null | undefined,
) {
  let openingListHeight: number | undefined
  let transitionFrame: number | undefined
  let pinnedItem: HTMLElement | null = null
  let pinnedCenter = 0
  let pinnedFrameTop = 0
  let transitionUntil = 0
  let previousHeight: number | undefined

  function frameElement() {
    let frame = host.parentElement
    // Angular's display: contents host has no box. Measure the same frame as the other adapters.
    while (frame && view.getComputedStyle(frame).display === 'contents') frame = frame.parentElement
    return frame
  }

  function pinItem(event?: MouseEvent | FocusEvent) {
    const target = event?.target as Element | null
    const hovered =
      event && 'clientY' in event
        ? Array.from(nav.querySelectorAll<HTMLElement>(ANCHOR_ITEM_SELECTOR)).find((el) => {
            const rect = el.getBoundingClientRect()
            return event.clientY >= rect.top && event.clientY < rect.bottom
          })
        : undefined
    pinnedItem =
      hovered ??
      target?.closest<HTMLElement>(ANCHOR_ITEM_SELECTOR) ??
      nav.querySelector<HTMLElement>(`${ANCHOR_ITEM_SELECTOR}:focus`) ??
      nav.querySelector<HTMLElement>(`${ANCHOR_ITEM_SELECTOR}[aria-current]`)
    if (pinnedItem && nav.contains(pinnedItem)) {
      const rect = pinnedItem.getBoundingClientRect()
      pinnedCenter = rect.top + rect.height / 2
      pinnedFrameTop = frameElement()?.getBoundingClientRect().top ?? 0
    }
    return pinnedItem
  }

  function sync() {
    const frameEl = frameElement()
    if (!frameEl) return false

    const frame = frameEl.getBoundingClientRect()
    const container = getContainer()?.getBoundingClientRect() ?? frame
    const top = Math.max(0, frame.top, container.top)
    const bottom = Math.min(view.innerHeight, frame.bottom, container.bottom)
    const height = Math.max(0, bottom - top)
    const gap = Math.min(12, height / 8)
    const availableHeight = Math.max(0, height - gap * 2)
    const floating = overlay.getBoundingClientRect()
    const searchCap = overlay.querySelector<HTMLElement>('.tr-anchor__search-cap')
    const surface = nav.parentElement
    const wasSearchBelow = searchCap?.classList.contains('is-below')
    let searchBelow = false
    let scrollOverlay = false
    let maxHeight = availableHeight
    let offset = top - frame.top + (height - Math.min(floating.height, availableHeight)) / 2

    if (searchCap && surface) {
      const searchHeight = searchCap.getBoundingClientRect().height
      const listHeight = nav.scrollHeight + surface.getBoundingClientRect().height - nav.getBoundingClientRect().height
      searchBelow = Boolean(wasSearchBelow)
      if (openingListHeight === undefined) {
        openingListHeight = listHeight
        const roomAbove = (availableHeight - listHeight) / 2
        searchBelow = roomAbove < searchHeight && Boolean(pinnedItem) && pinnedCenter < top + height / 2
      }
      const inset = Math.max(0, (availableHeight - openingListHeight) / 2)
      const outerInset = Math.max(0, inset - searchHeight)
      maxHeight = availableHeight - inset - outerInset
      const rowHeight = nav.querySelector(ANCHOR_ITEM_SELECTOR)?.getBoundingClientRect().height ?? 0
      scrollOverlay = searchHeight + rowHeight + (listHeight - nav.scrollHeight) > maxHeight
      const expandedHeight = Math.min(listHeight + searchHeight, maxHeight)
      const expandedTop = searchBelow ? bottom - gap - outerInset - expandedHeight : top + gap + outerInset
      offset = expandedTop - frame.top
    } else {
      openingListHeight = undefined
    }

    // Read the old layout before writing the next one so the pin adjustment is in the nav's scroll coordinates.
    if (transitionUntil && pinnedItem && nav.contains(pinnedItem) && (!searchCap || wasSearchBelow === searchBelow)) {
      const item = pinnedItem.getBoundingClientRect()
      const localCenter = item.top + item.height / 2 - floating.top
      nav.scrollTop += frame.top + offset + localCenter - pinnedCenter
    }
    searchCap?.classList.toggle('is-below', searchBelow)
    // In very short frames the cap alone can exceed the viewport. Scroll the whole panel.
    overlay.classList.toggle('is-scrollable', scrollOverlay)
    overlay.style.transform = `translate3d(0, ${offset}px, 0)`
    overlay.style.maxHeight = `${maxHeight}px`
    const resized = availableHeight !== previousHeight
    previousHeight = availableHeight
    return resized
  }

  function finishTransition() {
    if (transitionFrame !== undefined) view.cancelAnimationFrame(transitionFrame)
    transitionFrame = undefined
    pinnedItem = null
    transitionUntil = 0
  }

  function reveal(item: HTMLElement) {
    revealAnchorItem(overlay.classList.contains('is-scrollable') ? overlay : nav, item)
  }

  function revealFocus() {
    const focused = nav.querySelector<HTMLElement>(`${ANCHOR_ITEM_SELECTOR}:focus`)
    if (focused) reveal(focused)
  }

  function startTransition() {
    if (!pinnedItem?.isConnected) pinItem()
    // A controlled open can follow a frame move while focus stays on the same row.
    const frameTop = frameElement()?.getBoundingClientRect().top ?? 0
    pinnedCenter += frameTop - pinnedFrameTop
    pinnedFrameTop = frameTop
    if (transitionFrame !== undefined) view.cancelAnimationFrame(transitionFrame)
    transitionUntil = view.performance.now() + 240
    const tick = () => {
      sync()
      revealFocus()
      if (view.performance.now() < transitionUntil) {
        transitionFrame = view.requestAnimationFrame(tick)
      } else {
        finishTransition()
      }
    }
    transitionFrame = view.requestAnimationFrame(tick)
  }

  return { sync, reveal, pinItem, startTransition, finishTransition, revealFocus }
}
