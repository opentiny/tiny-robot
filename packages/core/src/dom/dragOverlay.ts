export type DragOverlayPosition = {
  position: 'fixed'
  top: string
  left: string
  width: string
  height: string
}

export function observeDragOverlay(target: HTMLElement, onPosition: (position: DragOverlayPosition) => void) {
  const view = target.ownerDocument.defaultView
  let active = true

  function measure() {
    if (!active) return
    const { top, left, width, height } = target.getBoundingClientRect()
    onPosition({ position: 'fixed', top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${height}px` })
  }

  const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
  const mutation = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(measure)
  const root = target.getRootNode()
  const scrollHosts = new Set<EventTarget>([root, target.ownerDocument])
  for (const host of scrollHosts) host.addEventListener('scroll', measure, { capture: true, passive: true })
  view?.addEventListener('resize', measure)
  resize?.observe(target)
  mutation?.observe(target, { attributes: true, attributeFilter: ['class', 'style'] })
  measure()

  return () => {
    if (!active) return
    active = false
    mutation?.disconnect()
    resize?.disconnect()
    for (const host of scrollHosts) host.removeEventListener('scroll', measure, true)
    view?.removeEventListener('resize', measure)
  }
}
