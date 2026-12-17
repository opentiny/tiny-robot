export function createAnchorFeedback(view: Window, resolveTarget: (id: string) => HTMLElement | undefined) {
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
    activate(id: string, className?: string, duration = 700) {
      clear()
      if (!className) return
      target = resolveTarget(id)
      if (!target) return
      const existing = target.classList
      classes = className.split(/\s+/).filter((name) => name && !existing.contains(name))
      if (!classes.length) return
      void target.offsetWidth
      target.classList.add(...classes)
      timer = view.setTimeout(clear, Math.max(0, duration))
    },
  }
}
