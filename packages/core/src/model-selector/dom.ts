import { getDeepActiveElement, isComposingKeyboardEvent, isFocusInsideElement, observeMaxElementWidth } from '../dom'

export { getDeepActiveElement, isComposingKeyboardEvent, isFocusInsideElement }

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
  return observeMaxElementWidth(panel, onMinWidthChange)
}

export function handleTriggerKeydown(
  event: KeyboardEvent,
  handlers: {
    onEnter: (event: KeyboardEvent) => void
  },
): void {
  if (event.key === 'Enter' && !event.defaultPrevented && !isComposingKeyboardEvent(event)) {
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
  if (event.defaultPrevented || isComposingKeyboardEvent(event)) {
    return
  }

  if (event.key === 'Escape') {
    event.preventDefault()
    handlers.onClose()
  }
}
