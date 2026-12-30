// 组合输入首尾的 keydown 可能落在 composition 事件区间之外，仍需识别历史 IME 键码。
const IME_PROCESS_KEY_CODE = 229

/**
 * Returns true while an IME composition session is active (`isComposing` or legacy `keyCode === 229`)
 * so Enter, Arrow, Space, and Escape handlers never interrupt CJK / dead-key input.
 */
export function isComposingKeyboardEvent(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === IME_PROCESS_KEY_CODE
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
 * Returns true if the active element resides inside `element`, checking containment at each
 * active-element level before descending into open ShadowRoots (since `Node.contains` does not
 * cross shadow boundaries, this handles both shadow hosts inside `element` and `element` inside
 * a ShadowRoot).
 */
export function isFocusInsideElement(element: HTMLElement | null | undefined, doc?: Document | null): boolean {
  if (!element) {
    return false
  }
  let activeElement: Element | null = (doc ?? element.ownerDocument)?.activeElement ?? null
  while (activeElement) {
    if (element.contains(activeElement)) {
      return true
    }
    activeElement = activeElement.shadowRoot?.activeElement ?? null
  }
  return false
}

/** Opens a modal whose enabled buttons form the entire tab order. */
export function openButtonDialog(dialog: HTMLDialogElement): () => void {
  if (!dialog.showModal) return () => undefined

  const trigger = getDeepActiveElement(dialog.ownerDocument)
  // Keep hover-only actions visible until the browser has restored focus.
  trigger?.setAttribute('data-tr-dialog-trigger', '')
  dialog.showModal()

  let lastFocused = getDeepActiveElement(dialog.ownerDocument)
  function rememberFocus(event: FocusEvent) {
    lastFocused = event.target as Element
  }

  const Observer = dialog.ownerDocument.defaultView?.MutationObserver
  // A navigation button can lose focus before its disabled state is observed.
  const observer =
    Observer &&
    new Observer(() => {
      if (!dialog.open || !lastFocused?.matches('button:disabled')) return
      const active = getDeepActiveElement(dialog.ownerDocument)
      if (active !== lastFocused && active !== dialog && dialog.contains(active)) return
      dialog.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    })
  observer?.observe(dialog, { subtree: true, attributeFilter: ['disabled'] })
  dialog.addEventListener('focusin', rememberFocus)

  function wrapTab(event: KeyboardEvent) {
    if (event.key !== 'Tab' || event.defaultPrevented) return

    const buttons = dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
    const start = buttons[event.shiftKey ? buttons.length - 1 : 0]
    const end = buttons[event.shiftKey ? 0 : buttons.length - 1]
    if (start && (event.target === end || event.target === dialog)) {
      event.preventDefault()
      start.focus()
    }
  }

  dialog.addEventListener('keydown', wrapTab)
  return () => {
    dialog.removeEventListener('keydown', wrapTab)
    dialog.removeEventListener('focusin', rememberFocus)
    observer?.disconnect()
    if (dialog.open) dialog.close()
    trigger?.removeAttribute('data-tr-dialog-trigger')
  }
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
