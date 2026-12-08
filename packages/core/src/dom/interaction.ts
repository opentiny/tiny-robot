/**
 * Returns true while an IME composition session is active (`isComposing` or legacy `keyCode === 229`)
 * so Enter, Arrow, Space, and Escape handlers never interrupt CJK / dead-key input.
 */
export function isComposingKeyboardEvent(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === 229
}

/**
 * Traverses nested open ShadowRoots to locate the deepest active element in a document.
 */
export function getDeepActiveElement(doc: Document | null | undefined): Element | null {
  let activeElement = doc?.activeElement ?? null

  while (activeElement?.shadowRoot?.activeElement) {
    activeElement = activeElement.shadowRoot.activeElement
  }

  return activeElement
}

/**
 * Returns true if the active element (piercing open ShadowRoots) resides inside `element`.
 */
export function isFocusInsideElement(element: HTMLElement | null | undefined, doc?: Document | null): boolean {
  if (!element) {
    return false
  }
  const activeElement = getDeepActiveElement(doc ?? element.ownerDocument)
  return Boolean(activeElement && element.contains(activeElement))
}

/**
 * Tracks the widest rendered width (ceiled to integer px) of a mounted panel or floating container
 * so dynamic content filtering never causes abrupt shrinking, while wider content can still expand it.
 */
export function observeMaxElementWidth(element: HTMLElement, onMaxWidthChange: (maxWidth: number) => void): () => void {
  let maxObservedWidth = 0

  function recordExpandedWidth() {
    const width = Math.ceil(element.getBoundingClientRect().width)
    if (width > maxObservedWidth) {
      maxObservedWidth = width
      onMaxWidthChange(maxObservedWidth)
    }
  }

  recordExpandedWidth()

  const ResizeObserverCtor = element.ownerDocument.defaultView?.ResizeObserver
  if (!ResizeObserverCtor) {
    return () => undefined
  }

  const observer = new ResizeObserverCtor(recordExpandedWidth)
  observer.observe(element)

  return () => observer.disconnect()
}
