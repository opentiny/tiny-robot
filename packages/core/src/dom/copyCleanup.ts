/** Bind once per standalone bubble or enclosing list. */
export function bindCopyCleanup(root: HTMLElement) {
  function copy(event: ClipboardEvent) {
    const selection = root.ownerDocument.getSelection()
    if (!selection || selection.isCollapsed || !event.clipboardData || event.defaultPrevented) return
    if (!root.contains(selection.anchorNode) || !root.contains(selection.focusNode)) return

    event.clipboardData.setData('text/plain', selection.toString().replace(/\n{2,}/g, '\n'))
    event.preventDefault()
  }

  root.addEventListener('copy', copy)
  return () => root.removeEventListener('copy', copy)
}
