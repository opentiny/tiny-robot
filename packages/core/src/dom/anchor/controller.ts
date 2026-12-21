import type { AnchorProps } from './types'
import type { AnchorItem, AnchorSnapshot } from '../../anchor/types'
import type { createAnchorStore } from '../../anchor/store'
import { getDeepActiveElement, isComposingKeyboardEvent } from '../interaction'
import { createAnchorFeedback } from './effects'
import { createAnchorLayout } from './layout'
import { createAnchorScroll, isAnchorEditable } from './scroll'
import { ANCHOR_ITEM_SELECTOR, ANCHOR_TARGET_SELECTOR, queryAnchorItemById } from './target'

export interface AnchorViewState {
  hoveredId?: string
  tooltip?: { text: string; top: number }
}

export interface AnchorDomOptions {
  onSelect: (item: AnchorItem) => void
  onViewChange: (state: AnchorViewState) => void
}

export function connectAnchor(
  host: HTMLElement,
  overlay: HTMLElement,
  nav: HTMLElement,
  store: ReturnType<typeof createAnchorStore>,
  callbacks: AnchorDomOptions,
) {
  const document = host.ownerDocument
  const view = document.defaultView!
  const lifetime = new view.AbortController()
  let scrollListeners: AbortController | undefined
  let options: AnchorProps = { items: [] }
  let rendered: AnchorSnapshot | undefined
  let searchCap: Element | null = null
  let measureFrame: number | undefined
  let hoverTimer: number | undefined
  let hoverEvent: MouseEvent | undefined
  let tooltipTimer: number | undefined
  let browsing = false
  let pointerRow: HTMLElement | undefined
  let retained: { row: HTMLElement; x: number; y: number } | undefined
  let tooltip: AnchorViewState['tooltip']
  let published: AnchorViewState = {}
  let selection = 0
  let destroyed = false
  let revealOnResize = false

  const layout = createAnchorLayout(host, overlay, nav, view, () => options.scrollContainer)
  const scroll = createAnchorScroll(host, view, () => options, store.setActiveId, scheduleMeasure)
  const feedback = createAnchorFeedback(view)
  const observer = typeof view.ResizeObserver === 'function' ? new view.ResizeObserver(scheduleResize) : undefined
  const canAutoExpand = () => options.expandTrigger !== 'manual'
  const hovered = () => retained?.row ?? pointerRow

  function rowAt(target: EventTarget | null) {
    const row = (target as Element | null)?.closest?.<HTMLElement>(ANCHOR_ITEM_SELECTOR)
    return row && nav.contains(row) ? row : undefined
  }

  function publishView() {
    const hoveredId = hovered()?.dataset.itemId
    if (published.hoveredId === hoveredId && published.tooltip === tooltip) return
    published = { hoveredId, tooltip }
    callbacks.onViewChange(published)
  }

  function clearTooltip() {
    view.clearTimeout(tooltipTimer)
    tooltip = undefined
    publishView()
  }

  function measureTooltip() {
    const row = hovered()
    const label = row?.querySelector<HTMLElement>('.tr-anchor__item-label')
    const item = row && options.items.find(({ id }) => id === row.dataset.itemId)
    if (!row || !nav.contains(row) || !item || !label || label.scrollWidth <= label.clientWidth) return clearTooltip()
    const rect = row.getBoundingClientRect()
    const text = item.tooltipText || item.label
    const panel = overlay.getBoundingClientRect()
    const left = host.classList.contains('is-left')
    const space = left ? view.innerWidth - panel.right : panel.left
    // If the side cannot fit a short line, use the space above or below the row.
    const stacked = space < 100
    const above = stacked && rect.top > view.innerHeight - rect.bottom
    const y = stacked ? (above ? rect.top - 6 : rect.bottom + 6) : rect.top + rect.height / 2
    host.toggleAttribute('data-tooltip-stacked', stacked)
    if (stacked) {
      const inset = left ? panel.left : view.innerWidth - panel.right
      host.style.setProperty('--tr-anchor-tooltip-inset', `${inset}px`)
    }
    host.style.setProperty('--tr-anchor-tooltip-panel-width', `${panel.width}px`)
    host.style.setProperty('--tr-anchor-tooltip-space', `${space}px`)
    host.style.setProperty('--tr-anchor-tooltip-y', `${y}px`)
    host.style.setProperty('--tr-anchor-tooltip-shift', stacked ? (above ? '-100%' : '0%') : '-50%')
    const top = y - host.getBoundingClientRect().top
    if (tooltip?.text === text && tooltip.top === top) return
    tooltip = { text, top }
    publishView()
  }

  function scheduleTooltip() {
    clearTooltip()
    if (store.getSnapshot().expanded && hovered()) {
      tooltipTimer = view.setTimeout(measureTooltip, Math.max(0, options.tooltipDelay ?? 260))
    }
  }

  function cancelHover() {
    view.clearTimeout(hoverTimer)
    hoverEvent = undefined
  }

  function expandFromHover() {
    const event = hoverEvent
    if (!event) return
    hoverEvent = undefined
    const row = layout.pinItem(event)
    if (row?.contains(document.elementFromPoint?.(event.clientX, event.clientY) ?? null)) {
      retained = { row, x: event.clientX, y: event.clientY }
      publishView()
    }
    store.setExpanded(true)
  }

  function handleMouseEnter(event: MouseEvent) {
    browsing = true
    if (!canAutoExpand() || store.getSnapshot().expanded) return
    hoverEvent = event
    const delay = options.hoverExpandDelay ?? 300
    if (delay <= 0) expandFromHover()
    else hoverTimer = view.setTimeout(expandFromHover, delay)
  }

  function collapse() {
    browsing = false
    if (!canAutoExpand() || !store.getSnapshot().expanded) return
    layout.pinItem()
    store.setExpanded(false)
  }

  function handleMouseLeave() {
    cancelHover()
    retained = undefined
    pointerRow = undefined
    clearTooltip()
    const focused = getDeepActiveElement(document)
    if (!overlay.contains(focused) || !isAnchorEditable(focused)) collapse()
  }

  function handleMouseMove(event: MouseEvent) {
    if (hoverEvent) hoverEvent = event
    if (retained && (event.clientX !== retained.x || event.clientY !== retained.y)) {
      retained = undefined
      pointerRow = rowAt(event.target)
      scheduleTooltip()
    }
  }

  function handleMouseOver(event: MouseEvent) {
    const row = rowAt(event.target)
    if (pointerRow === row) return
    pointerRow = row
    if (!retained) scheduleTooltip()
  }

  function handleMouseOut(event: MouseEvent) {
    const row = rowAt(event.relatedTarget)
    if (pointerRow === row) return
    pointerRow = row
    if (!retained) scheduleTooltip()
  }

  function select(id: string) {
    const item = options.items.find((entry) => entry.id === id)
    if (!item) return
    const request = ++selection
    feedback.clear()
    const target = scroll.scrollTo(id)
    if (destroyed || selection !== request) return
    if (target) feedback.activate(target, options.targetFeedbackClass, options.targetFeedbackDuration)
    scheduleMeasure()
    callbacks.onSelect(item)
  }

  function retainedPress(event: MouseEvent) {
    if (
      !retained ||
      event.button !== 0 ||
      event.detail === 0 ||
      event.clientX !== retained.x ||
      event.clientY !== retained.y ||
      !nav.contains(retained.row) ||
      retained.row.contains(event.target as Node)
    ) {
      return
    }
    event.preventDefault()
    if (event.type === 'click') {
      event.stopImmediatePropagation()
      const { row } = retained
      row.focus({ preventScroll: true })
      if (!destroyed && retained?.row === row && nav.contains(row)) select(row.dataset.itemId!)
    }
  }

  function click(event: MouseEvent) {
    // Custom content can move or remove itself before the click bubbles to the overlay.
    const row = event
      .composedPath()
      .find(
        (node): node is HTMLButtonElement =>
          node instanceof view.HTMLButtonElement && node.matches(ANCHOR_ITEM_SELECTOR),
      )
    if (row && nav.contains(row)) select(row.dataset.itemId!)
  }

  function focusIn(event: FocusEvent) {
    cancelHover()
    browsing = true
    if (canAutoExpand() && !store.getSnapshot().expanded) {
      layout.pinItem(event)
      store.setExpanded(true)
    }
  }

  function focusOut(event: FocusEvent) {
    const next = event.relatedTarget
    if (!(next instanceof view.Node && overlay.contains(next)) && !overlay.matches(':hover')) collapse()
  }

  function keydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || isAnchorEditable(event.target))
      return
    const focusedId = rowAt(event.target)?.dataset.itemId
    if (focusedId === undefined && event.key !== 'Escape') return
    if (isComposingKeyboardEvent(event)) {
      if (event.key === 'Enter' || event.key === ' ') event.preventDefault()
      return
    }
    if (retained) {
      retained = undefined
      scheduleTooltip()
    }
    browsing = true
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
      case 'Home':
      case 'End': {
        event.preventDefault()
        const id = store.moveFocus(event.key, focusedId)
        const item = id === undefined ? undefined : queryAnchorItemById(nav, id)
        if (item) {
          item.focus({ preventScroll: true })
          layout.reveal(item)
        }
        break
      }
      case 'Enter':
      case ' ': {
        if (focusedId !== undefined) {
          event.preventDefault()
          select(focusedId)
        }
        break
      }
      case 'Escape':
        if (canAutoExpand()) {
          cancelHover()
          if (!store.getSnapshot().expanded) return
          event.preventDefault()
          layout.pinItem()
          store.setExpanded(false)
        }
    }
  }

  function revealCurrent() {
    const id = store.getSnapshot().activeId
    const item = id === undefined ? undefined : queryAnchorItemById(nav, id)
    if (item && !browsing) layout.reveal(item)
  }

  function scheduleMeasure() {
    if (destroyed || measureFrame !== undefined) return
    measureFrame = view.requestAnimationFrame(() => {
      measureFrame = undefined
      scroll.sync()
      if (destroyed) return
      if (layout.sync()) revealCurrent()
      if (revealOnResize) {
        layout.revealFocus()
      }
      if (tooltip) measureTooltip()
      revealOnResize = false
    })
  }

  function scheduleResize() {
    revealOnResize = true
    scheduleMeasure()
  }

  function browse() {
    retained = undefined
    browsing = true
    layout.finishTransition()
    clearTooltip()
  }

  function rebind(container?: HTMLElement | null) {
    scrollListeners?.abort()
    scrollListeners = new view.AbortController()
    const target = container ?? view
    const listener = { passive: true, signal: scrollListeners.signal }
    target.addEventListener('scrollend', scroll.finish, listener)
    target.addEventListener('wheel', scroll.release, listener)
    target.addEventListener('touchmove', scroll.release, listener)
  }

  function update(next: AnchorProps, snapshot: AnchorSnapshot) {
    const previous = options
    const expandedChanged = rendered && rendered.expanded !== snapshot.expanded
    const contentChanged = !rendered || rendered.filteredItems !== snapshot.filteredItems
    const activeChanged = !rendered || rendered.activeId !== snapshot.activeId
    options = next
    rendered = snapshot

    if (!scrollListeners || previous.scrollContainer !== next.scrollContainer) {
      rebind(next.scrollContainer)
      if (previous.scrollContainer) observer?.unobserve(previous.scrollContainer)
      if (next.scrollContainer) observer?.observe(next.scrollContainer)
      scroll.release()
      scheduleResize()
    }
    if (previous.items !== next.items) {
      scroll.reconcileItems(next.items)
      scheduleMeasure()
    }
    if (previous.activeId !== next.activeId) scroll.reconcileActiveId(next.activeId)
    if (previous.activeOffset !== next.activeOffset) scheduleMeasure()
    if (previous.targetFeedbackClass !== next.targetFeedbackClass) feedback.clear()
    if (previous.expandTrigger !== next.expandTrigger) {
      cancelHover()
      retained = undefined
    }
    const previousRow = hovered()
    if (retained && !nav.contains(retained.row)) retained = undefined
    if (pointerRow && !nav.contains(pointerRow)) pointerRow = undefined
    if (previousRow !== hovered()) clearTooltip()
    if (expandedChanged) {
      if (!snapshot.expanded) retained = undefined
      layout.startTransition()
      scheduleTooltip()
    }
    const cap = overlay.querySelector('.tr-anchor__search-cap')
    if (searchCap !== cap) {
      if (searchCap) observer?.unobserve(searchCap)
      if (cap) observer?.observe(cap)
      searchCap = cap
      layout.sync()
    }
    if ((contentChanged || previous.placement !== next.placement) && tooltip) measureTooltip()
    if (contentChanged || activeChanged) {
      revealCurrent()
      scheduleMeasure()
    }
    publishView()
  }

  const signal = { signal: lifetime.signal }
  const capture = { ...signal, capture: true }
  const passive = { ...signal, passive: true }
  overlay.addEventListener('mouseenter', handleMouseEnter, signal)
  overlay.addEventListener('mouseleave', handleMouseLeave, signal)
  overlay.addEventListener('mousemove', handleMouseMove, signal)
  overlay.addEventListener('mouseover', handleMouseOver, signal)
  overlay.addEventListener('mouseout', handleMouseOut, signal)
  overlay.addEventListener('keydown', keydown, signal)
  overlay.addEventListener('mousedown', retainedPress, capture)
  overlay.addEventListener('click', retainedPress, capture)
  overlay.addEventListener('click', click, signal)
  overlay.addEventListener('focusin', focusIn, signal)
  overlay.addEventListener('focusout', focusOut, signal)
  overlay.addEventListener(
    'transitionend',
    (event) => {
      if (tooltip && event.propertyName === 'max-width') measureTooltip()
    },
    signal,
  )
  overlay.addEventListener('scroll', clearTooltip, passive)
  nav.addEventListener('wheel', browse, passive)
  nav.addEventListener('touchmove', browse, passive)
  nav.addEventListener(
    'scroll',
    () => {
      if (retained) scheduleTooltip()
      else clearTooltip()
    },
    passive,
  )
  view.addEventListener('keydown', scroll.handleKeydown, signal)
  view.addEventListener(
    'scroll',
    ({ target }) => {
      if (target === nav || target === overlay) return
      if (target === view || target === document) return scheduleMeasure()
      if (!(target instanceof view.Element)) return
      const root = options.scrollContainer ?? document
      if (
        target.contains(host) ||
        target.contains(root) ||
        (root.contains(target) && target.querySelector(ANCHOR_TARGET_SELECTOR))
      ) {
        scheduleMeasure()
      }
    },
    { ...passive, capture: true },
  )
  view.addEventListener('resize', scheduleResize, passive)
  observer?.observe(host)
  observer?.observe(overlay)

  return {
    update,
    destroy() {
      destroyed = true
      scroll.release()
      lifetime.abort()
      scrollListeners?.abort()
      observer?.disconnect()
      cancelHover()
      view.clearTimeout(tooltipTimer)
      if (measureFrame !== undefined) view.cancelAnimationFrame(measureFrame)
      layout.finishTransition()
      feedback.clear()
    },
  }
}
