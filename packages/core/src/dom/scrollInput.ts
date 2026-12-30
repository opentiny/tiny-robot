import { isComposingKeyboardEvent } from './interaction'

/** Dispatched before a proxy scrollbar moves its viewport upward. */
export const USER_SCROLL_UP_EVENT = 'tr-user-scroll-up'

interface ScrollInputHandlers {
  upward: (uncertain: boolean) => void
  end: () => void
  press: () => ((draggedUp: boolean) => void) | undefined
}

/** Input state belongs to a single viewport, including the last click used for body key events. */
export function bindScrollInput(root: HTMLElement, view: Window & typeof globalThis, handlers: ScrollInputHandlers) {
  const controller = new view.AbortController()
  const options = { passive: true, signal: controller.signal }
  let lastPointerPath: Element[] = []
  let press: { pointerId: number; startY: number; release: (draggedUp: boolean) => void } | undefined
  let touch: { startX: number; startY: number; lastY: number } | undefined

  function upward(target: EventTarget | null, uncertain = false) {
    for (let el = target instanceof view.Element ? target : null; el && el !== root; el = el.parentElement) {
      const style = view.getComputedStyle(el)
      if (
        el.scrollTop > 0 &&
        el.scrollHeight > el.clientHeight &&
        ['auto', 'scroll', 'overlay'].includes(style.overflowY)
      )
        return
      // Scroll chaining at a nested boundary varies by browser and platform.
      if (style.overscrollBehaviorY !== 'auto') uncertain = true
    }
    handlers.upward(uncertain)
  }

  root.addEventListener(USER_SCROLL_UP_EVENT, () => handlers.upward(false), options)
  root.addEventListener(
    'wheel',
    (event) => {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.deltaY >= 0 ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      )
        return
      upward(event.target, event.shiftKey)
    },
    options,
  )

  root.addEventListener(
    'touchstart',
    (event) => {
      const point = event.touches[0]
      touch =
        event.touches.length === 1 ? { startX: point.clientX, startY: point.clientY, lastY: point.clientY } : undefined
    },
    options,
  )
  root.addEventListener(
    'touchmove',
    (event) => {
      if (!touch || event.defaultPrevented || event.touches.length !== 1) return
      const { clientX, clientY } = event.touches[0]
      if (clientY > touch.lastY && Math.abs(clientY - touch.startY) > Math.abs(clientX - touch.startX)) {
        upward(event.target, true)
      }
      touch.lastY = clientY
    },
    options,
  )

  view.addEventListener(
    'pointerdown',
    (event) => {
      const path = event.composedPath()
      lastPointerPath = path.includes(root)
        ? path.filter((node): node is Element => node instanceof view.Element && root.contains(node))
        : []
    },
    { ...options, capture: true },
  )
  root.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button === 2 || event.target !== root) return
      const { direction, borderLeftWidth, borderRightWidth } = view.getComputedStyle(root)
      // WebKit excludes the left scrollbar from clientLeft.
      const onScrollbar =
        direction === 'rtl'
          ? event.offsetX <
            root.offsetWidth - root.clientWidth - parseFloat(borderLeftWidth) - parseFloat(borderRightWidth)
          : event.offsetX >= root.clientWidth
      if (!onScrollbar) return
      const release = handlers.press()
      if (release) press = { pointerId: event.pointerId, startY: event.clientY, release }
    },
    options,
  )
  function release(event: MouseEvent) {
    if (!press || (event.type !== 'contextmenu' && (event as PointerEvent).pointerId !== press.pointerId)) return
    const { startY, release } = press
    press = undefined
    // Firefox can increase scrollTop as content grows despite an upward thumb drag.
    release(event.type === 'pointerup' && event.clientY < startY && root.scrollTop > 0)
  }
  view.addEventListener('pointerup', release, options)
  view.addEventListener('pointercancel', release, options)
  view.addEventListener('contextmenu', release, options)

  view.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || isComposingKeyboardEvent(event)) return
      // Streaming can replace the clicked text while the keyboard target remains the body.
      const target =
        event.target === root.ownerDocument.body ? lastPointerPath.find((el) => el.isConnected) : event.target
      if (!(target instanceof view.Element) || !root.contains(target)) return
      if (target.closest('input, textarea, select') || (target instanceof view.HTMLElement && target.isContentEditable))
        return
      if (event.key === 'End') {
        for (let el: Element | null = target; el && el !== root; el = el.parentElement) {
          if (
            el.scrollHeight > el.clientHeight &&
            ['auto', 'scroll', 'overlay'].includes(view.getComputedStyle(el).overflowY)
          )
            return
        }
        handlers.end()
        return
      }
      const shiftSpace = event.key === ' ' && event.shiftKey && !target.closest('button, summary, [role="button"]')
      if (shiftSpace || ['ArrowUp', 'PageUp', 'Home'].includes(event.key)) upward(target)
    },
    options,
  )

  return () => controller.abort()
}
