export function createAnchorFeedback(view: Window) {
  let timer: number | undefined
  let target: HTMLElement | undefined
  let classes: string[] = []

  function clear() {
    view.clearTimeout(timer)
    target?.classList.remove(...classes)
    target = undefined
    classes = []
  }

  return {
    clear,
    activate(element: HTMLElement, className?: string, duration = 700) {
      if (!className) return
      const existing = element.classList
      classes = className.split(/\s+/).filter((name) => name && !existing.contains(name))
      if (!classes.length) return
      target = element
      void target.offsetWidth
      target.classList.add(...classes)
      timer = view.setTimeout(clear, Math.max(0, duration))
    },
  }
}
