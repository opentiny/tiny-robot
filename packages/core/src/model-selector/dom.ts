export function isComposingKeyboardEvent(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === 229
}

export function getDeepActiveElement(doc: Document | null | undefined): Element | null {
  let activeElement = doc?.activeElement ?? null

  while (activeElement?.shadowRoot?.activeElement) {
    activeElement = activeElement.shadowRoot.activeElement
  }

  return activeElement
}

export function isFocusInsideElement(element: HTMLElement | null | undefined, doc?: Document | null): boolean {
  if (!element) {
    return false
  }
  const activeElement = getDeepActiveElement(doc ?? element.ownerDocument)
  return Boolean(activeElement && element.contains(activeElement))
}

export function focusTriggerInRoot(root: HTMLElement | null | undefined): void {
  root?.querySelector<HTMLButtonElement>('.tr-model-selector__trigger')?.focus({ preventScroll: true })
}

export function scrollOptionIntoView(container: HTMLElement | null | undefined, optionKey: string | null): void {
  if (!container || !optionKey) {
    return
  }

  const optionElement = Array.from(container.querySelectorAll<HTMLElement>('[data-model-selector-option-key]')).find(
    (element) => element.dataset.modelSelectorOptionKey === optionKey,
  )

  if (typeof optionElement?.scrollIntoView === 'function') {
    optionElement.scrollIntoView({ block: 'nearest' })
  }
}

/**
 * Tracks the widest rendered width of an open panel so filtering or model changes
 * never cause the panel to shrink abruptly, while allowing wider items to expand it.
 */
export function observePanelMinWidth(panel: HTMLElement, onMinWidthChange: (minWidth: number) => void): () => void {
  let maxObservedWidth = 0

  function recordExpandedWidth() {
    const width = Math.ceil(panel.getBoundingClientRect().width)
    if (width > maxObservedWidth) {
      maxObservedWidth = width
      onMinWidthChange(maxObservedWidth)
    }
  }

  recordExpandedWidth()

  const ResizeObserverCtor = panel.ownerDocument.defaultView?.ResizeObserver
  if (!ResizeObserverCtor) {
    return () => undefined
  }

  const observer = new ResizeObserverCtor(recordExpandedWidth)
  observer.observe(panel)

  return () => observer.disconnect()
}

export function handleTriggerKeydown(
  event: KeyboardEvent,
  handlers: {
    onEnter: (event: KeyboardEvent) => void
  },
): void {
  if (event.key === 'Enter' && !event.defaultPrevented) {
    event.preventDefault()
    handlers.onEnter(event)
  }
}

export function handleSearchKeydown(
  event: KeyboardEvent,
  handlers: {
    onMoveHighlight: (step: 1 | -1) => void
    onSelectHighlighted: () => void
    onClose: () => void
  },
): void {
  if (event.defaultPrevented || isComposingKeyboardEvent(event)) {
    return
  }

  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    handlers.onMoveHighlight(event.key === 'ArrowDown' ? 1 : -1)
    return
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    handlers.onSelectHighlighted()
    return
  }

  if (event.key === 'Escape') {
    event.preventDefault()
    handlers.onClose()
  }
}

export function handleListboxKeydown(
  event: KeyboardEvent,
  handlers: {
    onMoveHighlight: (step: 1 | -1) => void
    onHighlightBoundary: (boundary: 'first' | 'last') => void
    onSelectHighlighted: () => void
  },
): void {
  if (event.defaultPrevented || isComposingKeyboardEvent(event)) {
    return
  }

  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    handlers.onMoveHighlight(event.key === 'ArrowDown' ? 1 : -1)
    return
  }

  if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault()
    handlers.onHighlightBoundary(event.key === 'Home' ? 'first' : 'last')
    return
  }

  if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
    event.preventDefault()
    handlers.onSelectHighlighted()
  }
}

export function handlePanelKeydown(
  event: KeyboardEvent,
  handlers: {
    onClose: () => void
  },
): void {
  if (event.defaultPrevented) {
    return
  }

  if (event.key === 'Escape') {
    event.preventDefault()
    handlers.onClose()
  }
}
