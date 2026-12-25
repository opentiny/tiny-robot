export function getDeepActiveElement(doc: Document | null | undefined): Element | null {
  let activeElement = doc?.activeElement ?? null
  while (activeElement?.shadowRoot?.activeElement) {
    activeElement = activeElement.shadowRoot.activeElement
  }
  return activeElement
}

export function isFocusInsideElement(element: HTMLElement | null | undefined): boolean {
  if (!element) return false
  let activeElement = element.ownerDocument.activeElement
  while (activeElement) {
    if (element.contains(activeElement)) return true
    activeElement = activeElement.shadowRoot?.activeElement ?? null
  }
  return false
}
