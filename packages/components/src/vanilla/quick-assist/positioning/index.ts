import type { QuickAssistPlacement, SelectionSnapshot } from '../types'

const VIEWPORT_MARGIN = 8

export interface PositionElementOptions {
  element: HTMLElement
  anchor: DOMRectReadOnly
  lineAnchors?: SelectionLineAnchors
  placement: QuickAssistPlacement
  offset: number
  viewport?: { width: number; height: number }
}

export interface SelectionLineAnchors {
  top: DOMRectReadOnly
  bottom: DOMRectReadOnly
}

function unionRect(root: Document, rects: DOMRectReadOnly[]): DOMRectReadOnly {
  const left = Math.min(...rects.map((rect) => rect.left))
  const top = Math.min(...rects.map((rect) => rect.top))
  const right = Math.max(...rects.map((rect) => rect.right))
  const bottom = Math.max(...rects.map((rect) => rect.bottom))
  const width = right - left
  const height = bottom - top
  if (root.defaultView?.DOMRect) return new root.defaultView.DOMRect(left, top, width, height)
  return {
    x: left,
    y: top,
    left,
    top,
    right,
    bottom,
    width,
    height,
    toJSON: () => ({ left, top, right, bottom, width, height }),
  }
}

const inheritsUserSelect = new WeakMap<Document, boolean>()

function userSelectOf(element: Element): string | undefined {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element)
  return style?.userSelect || style?.getPropertyValue('-webkit-user-select')
}

// Some engines compute an unset child's user-select as none under none.
// Others report auto, so only those engines need to walk the ancestors.
function inheritsNone(doc: Document): boolean {
  const cached = inheritsUserSelect.get(doc)
  if (cached !== undefined) return cached

  const host = doc.createElement('div')
  host.hidden = true
  host.style.setProperty('-webkit-user-select', 'none', 'important')
  host.style.setProperty('user-select', 'none', 'important')
  const child = host.attachShadow({ mode: 'closed' }).appendChild(doc.createElement('span'))
  doc.documentElement.appendChild(host)
  try {
    const inherits = userSelectOf(child) === 'none'
    inheritsUserSelect.set(doc, inherits)
    return inherits
  } finally {
    host.remove()
  }
}

function isUnselectable(node: Node): boolean {
  for (let element = node.parentElement; element; element = element.parentElement) {
    const value = userSelectOf(element)
    if (value !== 'auto' || inheritsNone(element.ownerDocument)) return value === 'none'
  }
  return false
}

function* getSelectionTextFragments(snapshot: SelectionSnapshot) {
  const { range, root } = snapshot
  const common = range.commonAncestorContainer
  const walker = root.createTreeWalker(common, 4 /* SHOW_TEXT */)
  const fragment = root.createRange()
  for (let node: Node | null = common.nodeType === 3 ? common : walker.nextNode(); node; node = walker.nextNode()) {
    if (!range.intersectsNode(node) || isUnselectable(node)) continue
    fragment.setStart(node, node === range.startContainer ? range.startOffset : 0)
    fragment.setEnd(node, node === range.endContainer ? range.endOffset : node.textContent!.length)
    const rects = Array.from(fragment.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0)
    if (rects.length) yield { node, rects }
  }
}

/** Merge text fragments on each visual line, excluding enclosing element boxes. */
export function getSelectionLineAnchors(snapshot: SelectionSnapshot): SelectionLineAnchors | undefined {
  const rects: DOMRectReadOnly[] = []
  for (const fragment of getSelectionTextFragments(snapshot)) rects.push(...fragment.rects)
  if (!rects.length) return undefined
  rects.sort((a, b) => a.top - b.top || a.left - b.left)
  const lines: DOMRectReadOnly[][] = []
  for (const rect of rects) {
    const line = lines.find((items) =>
      items.some(
        (item) =>
          Math.min(item.bottom, rect.bottom) - Math.max(item.top, rect.top) > Math.min(item.height, rect.height) / 2,
      ),
    )
    if (line) line.push(rect)
    else lines.push([rect])
  }
  return { top: unionRect(snapshot.root, lines[0]), bottom: unionRect(snapshot.root, lines[lines.length - 1]) }
}

export interface ObserveAnchorOptions {
  element: HTMLElement
  snapshot: SelectionSnapshot
  clipToScrollContainers?: boolean
  onChange: () => void
  onInvalid: () => void
}

/**
 * Return the currently usable rectangle for a retained selection range.
 * The union rectangle is used for visibility and movement checks; placement
 * uses the first/last line anchors. Only the captured Range is read.
 */
export function getSnapshotRect(snapshot: SelectionSnapshot): DOMRectReadOnly | null {
  const range = snapshot.range
  if (!range || !range.startContainer.isConnected || !range.endContainer.isConnected) {
    return null
  }

  const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 || rect.height > 0)
  const rangeRect = range.getBoundingClientRect()
  if (!rects.length && rangeRect.width <= 0 && rangeRect.height <= 0) {
    return null
  }
  if (!rects.length) return rangeRect

  return unionRect(snapshot.root, rects)
}

function getViewport(
  element: HTMLElement,
  viewport?: { width: number; height: number },
): { width: number; height: number } {
  if (viewport) return viewport
  const view = element.ownerDocument.defaultView
  return {
    width: view?.innerWidth ?? element.ownerDocument.documentElement.clientWidth,
    height: view?.innerHeight ?? element.ownerDocument.documentElement.clientHeight,
  }
}

/** Shared selection/line placement rules for both the trigger and the popover. */
export function computePosition(options: {
  anchor: DOMRectReadOnly
  lineAnchors?: SelectionLineAnchors
  placement: QuickAssistPlacement
  offset: number
  width: number
  height: number
  viewport: { width: number; height: number }
}): { left: number; top: number; placement: QuickAssistPlacement } {
  const { offset, width, height, viewport } = options
  const requested = options.placement.startsWith('top') ? 'top' : 'bottom'
  const alignment = options.placement.endsWith('-start')
    ? 'start'
    : options.placement.endsWith('-end')
      ? 'end'
      : 'center'
  const topAnchor = options.lineAnchors?.top ?? options.anchor
  const bottomAnchor = options.lineAnchors?.bottom ?? options.anchor
  const roomBelow = viewport.height - bottomAnchor.bottom - offset - VIEWPORT_MARGIN
  const roomAbove = topAnchor.top - offset - VIEWPORT_MARGIN
  const shouldFlip =
    requested === 'bottom' ? roomBelow < height && roomAbove > roomBelow : roomAbove < height && roomBelow > roomAbove
  const side = shouldFlip ? (requested === 'bottom' ? 'top' : 'bottom') : requested
  const anchor = side === 'top' ? topAnchor : bottomAnchor
  const rawLeft =
    alignment === 'start'
      ? anchor.left - width
      : alignment === 'end'
        ? anchor.right
        : anchor.left + anchor.width / 2 - width / 2
  const left = Math.max(VIEWPORT_MARGIN, Math.min(rawLeft, viewport.width - width - VIEWPORT_MARGIN))
  const rawTop = side === 'top' ? anchor.top - height - offset : anchor.bottom + offset
  const top = Math.max(VIEWPORT_MARGIN, Math.min(rawTop, viewport.height - height - VIEWPORT_MARGIN))
  return {
    left: Math.round(left),
    top: Math.round(top),
    placement: alignment === 'center' ? side : `${side}-${alignment}`,
  }
}

/** Position a fixed element below/above an anchor, flipping and shifting it into view. */
export function positionElement(options: PositionElementOptions): void {
  const { element } = options
  const position = computePosition({
    ...options,
    viewport: getViewport(element, options.viewport),
    width: element.getBoundingClientRect().width || element.offsetWidth || 1,
    height: element.getBoundingClientRect().height || element.offsetHeight || 1,
  })
  element.style.position = 'fixed'
  element.style.left = `${position.left}px`
  element.style.top = `${position.top}px`
  element.dataset.placement = position.placement
}

function isVisibleAnchor(rect: DOMRectReadOnly, viewport: { width: number; height: number }): boolean {
  return (
    rect.right > 0 &&
    rect.bottom > 0 &&
    rect.left < viewport.width &&
    rect.top < viewport.height &&
    (rect.width > 0 || rect.height > 0)
  )
}

function hasContainment(style: CSSStyleDeclaration): boolean {
  const contain = style.contain
  if (contain && contain !== 'none') return true
  return style.containerType?.split(' ').some((type) => type === 'size' || type === 'inline-size') === true
}

function getOverflowClipBounds(element: HTMLElement, style: CSSStyleDeclaration) {
  const box = element.getBoundingClientRect()
  const clipX = style.overflowX === 'clip'
  const clipY = style.overflowY === 'clip'
  if (!clipX && !clipY) return box

  const value = style.getPropertyValue('overflow-clip-margin').trim()
  if (!value || value === '0px') return box
  const parts = value.split(/\s+/)
  const margin = Number.parseFloat(parts.find((part) => part.endsWith('px')) ?? '0')
  const fromBorder = parts.includes('border-box')
  const fromContent = parts.includes('content-box')
  const outset = (border: string, padding: string) =>
    margin - (fromBorder ? 0 : Number.parseFloat(border)) - (fromContent ? Number.parseFloat(padding) : 0)

  const left = outset(style.borderLeftWidth, style.paddingLeft)
  const right = outset(style.borderRightWidth, style.paddingRight)
  const top = outset(style.borderTopWidth, style.paddingTop)
  const bottom = outset(style.borderBottomWidth, style.paddingBottom)
  // Transforms can reflect or swap clip edges; use the largest outset on every side to avoid early closure.
  const expansion = Math.max(0, left, right, top, bottom)
  const scale = Math.max(
    element.offsetWidth ? box.width / element.offsetWidth : 1,
    element.offsetHeight ? box.height / element.offsetHeight : 1,
  )
  const marginInViewport = expansion * scale
  return {
    left: box.left - (clipX ? marginInViewport : 0),
    right: box.right + (clipX ? marginInViewport : 0),
    top: box.top - (clipY ? marginInViewport : 0),
    bottom: box.bottom + (clipY ? marginInViewport : 0),
  }
}

function hasVisibleSelectionText(snapshot: SelectionSnapshot, viewport: { width: number; height: number }): boolean {
  const { root } = snapshot
  const view = root.defaultView
  if (!view) return true

  const viewportBounds = { left: 0, top: 0, right: viewport.width, bottom: viewport.height }
  const boundsByAncestor = new Map<Element, typeof viewportBounds>()
  const getVisibleBounds = (element: Element | null): typeof viewportBounds => {
    if (!element || element === root.documentElement) return viewportBounds
    const cached = boundsByAncestor.get(element)
    if (cached) return cached

    const style = view.getComputedStyle(element)
    const htmlElement = element instanceof view.HTMLElement ? element : undefined
    // Only elements with a positioning box can escape overflow below their containing block.
    const parent =
      style.display !== 'contents' && (style.position === 'absolute' || style.position === 'fixed') && htmlElement
        ? htmlElement.offsetParent
        : element.parentElement
    let bounds = getVisibleBounds(parent)
    const clipsX = style.overflowX !== 'visible'
    const clipsY = style.overflowY !== 'visible'
    if ((clipsX || clipsY) && style.display !== 'inline' && style.display !== 'contents') {
      const rootStyle = element === root.body ? view.getComputedStyle(root.documentElement) : undefined
      // Overflow propagated from body to the viewport is already accounted for.
      const propagatesToViewport =
        rootStyle?.overflowX === 'visible' &&
        rootStyle.overflowY === 'visible' &&
        rootStyle.contentVisibility !== 'auto' &&
        !hasContainment(rootStyle) &&
        !hasContainment(style)
      if (!propagatesToViewport) {
        const box = htmlElement ? getOverflowClipBounds(htmlElement, style) : element.getBoundingClientRect()
        bounds = {
          left: clipsX ? Math.max(bounds.left, box.left) : bounds.left,
          right: clipsX ? Math.min(bounds.right, box.right) : bounds.right,
          top: clipsY ? Math.max(bounds.top, box.top) : bounds.top,
          bottom: clipsY ? Math.min(bounds.bottom, box.bottom) : bounds.bottom,
        }
      }
    }
    boundsByAncestor.set(element, bounds)
    return bounds
  }

  // Range rectangles include clipped content and can span different scroll containers.
  for (const { node, rects } of getSelectionTextFragments(snapshot)) {
    const { left, top, right, bottom } = getVisibleBounds(node.parentElement)
    if (
      left < right &&
      top < bottom &&
      rects.some((rect) => rect.right > left && rect.left < right && rect.bottom > top && rect.top < bottom)
    ) {
      return true
    }
  }
  return false
}

/**
 * Reposition a visible element as the page moves.  Scroll is captured so
 * nested scrolling containers are covered; all listeners/observers are
 * removed by the returned cleanup function.
 */
export function observeAnchor(options: ObserveAnchorOptions): () => void {
  const { element, snapshot, clipToScrollContainers, onChange, onInvalid } = options
  const root = snapshot.root
  const view = root.defaultView
  let disposed = false
  let frame: number | undefined

  const check = () => {
    if (disposed) return
    const rect = getSnapshotRect(snapshot)
    const viewport = {
      width: view?.innerWidth ?? root.documentElement.clientWidth,
      height: view?.innerHeight ?? root.documentElement.clientHeight,
    }
    if (
      !element.isConnected ||
      !rect ||
      !isVisibleAnchor(rect, viewport) ||
      !root.documentElement.contains(snapshot.range.commonAncestorContainer) ||
      (clipToScrollContainers && !hasVisibleSelectionText(snapshot, viewport))
    ) {
      onInvalid()
      return
    }
    onChange()
  }

  const schedule = () => {
    if (disposed || frame !== undefined) return
    if (view?.requestAnimationFrame) {
      frame = view.requestAnimationFrame(() => {
        frame = undefined
        check()
      })
    } else {
      check()
    }
  }

  const onScroll = () => schedule()
  const onResize = () => schedule()
  view?.addEventListener('resize', onResize)
  // Capture catches scrolling elements without needing to discover every
  // ancestor; it does not treat scrolling inside the popover itself as a
  // host scroll because the popover is mounted outside that subtree.
  root.addEventListener('scroll', onScroll, true)

  const Observer = view?.MutationObserver
  const observer = Observer ? new Observer(() => schedule()) : undefined
  if (observer) observer.observe(root.documentElement, { childList: true, subtree: true })

  schedule()
  return () => {
    disposed = true
    if (frame !== undefined && view?.cancelAnimationFrame) view.cancelAnimationFrame(frame)
    view?.removeEventListener('resize', onResize)
    root.removeEventListener('scroll', onScroll, true)
    observer?.disconnect()
  }
}
