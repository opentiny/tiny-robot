import { isComposingKeyboardEvent } from './interaction'

export interface AutoScrollControllerOptions {
  enabled?: boolean
  scrollOnMount?: boolean
  bottomThreshold?: number
  scrollThrottle?: number
  /** Wait for the adapter to commit pending DOM updates before issuing a command. */
  afterRender?: () => Promise<void>
  onArrivedChange?: (edges: { top: boolean; bottom: boolean; left: boolean; right: boolean }) => void
}

function scrollEdges(root: Element, view: Window) {
  const { display, flexDirection } = view.getComputedStyle(root)
  const x = Math.abs(root.scrollLeft)
  const y = Math.abs(root.scrollTop)
  const left = x === 0
  const right = x + root.clientWidth >= root.scrollWidth - 1
  const top = y === 0
  const bottom = y + root.clientHeight >= root.scrollHeight - 1
  return {
    ...(display === 'flex' && flexDirection === 'row-reverse' ? { left: right, right: left } : { left, right }),
    ...(display === 'flex' && flexDirection === 'column-reverse' ? { top: bottom, bottom: top } : { top, bottom }),
  }
}

function ownsEnd(event: KeyboardEvent, root: Element, view: Window & typeof globalThis) {
  if (event.key !== 'End' || event.defaultPrevented || isComposingKeyboardEvent(event)) return false
  for (const target of event.composedPath()) {
    if (!(target instanceof view.Element)) continue
    if (target.matches('input, textarea, select') || (target instanceof view.HTMLElement && target.isContentEditable))
      return false
    if (target === root) return true
    if (
      target.scrollHeight > target.clientHeight &&
      ['auto', 'scroll', 'overlay'].includes(view.getComputedStyle(target).overflowY)
    )
      return false
  }
  return false
}

export function createAutoScrollController({
  enabled = true,
  scrollOnMount = true,
  bottomThreshold = 20,
  scrollThrottle = 0,
  afterRender,
  onArrivedChange,
}: AutoScrollControllerOptions = {}) {
  let root: Element | null = null
  let content: Element | null = null
  let view: (Window & typeof globalThis) | null = null
  let observer: ResizeObserver | undefined
  let frame: number | undefined
  let throttleTimer: number | undefined
  let idleTimer: number | undefined
  let revision = 0
  let cancelRenderWait: (() => void) | undefined
  let destroyed = false
  let following: 'initial' | 'active' | 'reading' | 'paused' = 'initial'
  let pendingEnd: 'automatic' | 'manual' | 'keyboard' | undefined
  let previousTop = 0

  const nearBottom = (el: Element) => el.scrollHeight - el.clientHeight - el.scrollTop <= bottomThreshold

  function cancelFrame() {
    if (frame !== undefined) view?.cancelAnimationFrame(frame)
    frame = undefined
  }

  function cancelPending() {
    revision++
    cancelRenderWait?.()
    cancelRenderWait = undefined
    cancelFrame()
    view?.clearTimeout(idleTimer)
    idleTimer = undefined
    pendingEnd = undefined
  }

  function stopScrolling() {
    const smooth = pendingEnd === 'automatic' || pendingEnd === 'manual'
    cancelPending()
    // Native smooth scrolling outlives animation frames and event listeners.
    if (smooth && root) root.scrollTo({ top: root.scrollTop, left: root.scrollLeft, behavior: 'instant' })
  }

  function pause() {
    following = 'paused'
    stopScrolling()
  }

  function moveToBottom(target: Element, behavior: ScrollBehavior, source: 'automatic' | 'manual') {
    target.scrollTo({ top: target.scrollHeight, behavior })
    // The browser may coalesce this scroll event with the user's first upward movement.
    previousTop = target.scrollTop
    const moving =
      target.scrollHeight - target.clientHeight - previousTop > 1 &&
      (behavior === 'smooth' || (behavior === 'auto' && view?.getComputedStyle(target).scrollBehavior === 'smooth'))
    pendingEnd = moving ? source : undefined
  }

  async function issueScroll(behavior: ScrollBehavior, source: 'automatic' | 'manual') {
    stopScrolling()
    following = 'active'
    if (!root) return
    const command = revision
    if (afterRender) {
      // An adapter's render hook may never complete once its viewport is gone.
      const cancelled = new Promise<void>((resolve) => {
        cancelRenderWait = resolve
      })
      try {
        await Promise.race([afterRender(), cancelled])
      } finally {
        if (command === revision) cancelRenderWait = undefined
      }
    } else {
      await Promise.resolve()
    }
    if (!root || command !== revision || (source === 'automatic' && !enabled)) return
    moveToBottom(root, behavior, source)
  }

  function scrollToBottom(behavior: ScrollBehavior = 'auto') {
    return issueScroll(behavior, 'manual')
  }

  function scheduleScroll() {
    if (!view || frame !== undefined || !enabled || following !== 'active') return
    frame = view.requestAnimationFrame(() => {
      frame = undefined
      if (root && enabled && following === 'active') moveToBottom(root, 'auto', 'automatic')
    })
  }

  function setEnabled(value: boolean) {
    if (value === enabled) return
    enabled = value
    if (enabled) scheduleScroll()
    else if (pendingEnd === 'automatic') stopScrolling()
    else cancelFrame()
  }

  function publishEdges() {
    view?.clearTimeout(throttleTimer)
    throttleTimer = undefined
    if (root && view) onArrivedChange?.(scrollEdges(root, view))
  }

  function finishScroll() {
    if (throttleTimer !== undefined) publishEdges()
    if (pendingEnd) {
      const source = pendingEnd === 'keyboard' ? 'manual' : pendingEnd
      pendingEnd = undefined
      void issueScroll('auto', source)
    }
  }

  function onScroll() {
    if (!view || !root) return
    // A reversal can start and finish between two throttled edge notifications.
    const current = root.scrollTop
    if (following !== 'paused') {
      if (current > previousTop && nearBottom(root)) following = 'active'
      else if (current < previousTop && !nearBottom(root)) {
        following = 'reading'
        cancelPending()
      }
    }
    previousTop = current
    if (!scrollThrottle) publishEdges()
    else if (throttleTimer === undefined) throttleTimer = view.setTimeout(publishEdges, scrollThrottle)

    // Browsers without scrollend still need to settle a smooth scroll or End key.
    if (pendingEnd) {
      view.clearTimeout(idleTimer)
      idleTimer = view.setTimeout(finishScroll, scrollThrottle + 200)
    }
  }

  function onKeydown(event: KeyboardEvent) {
    if (root && view && following !== 'active' && ownsEnd(event, root, view)) pendingEnd = 'keyboard'
  }

  function detach() {
    root?.removeEventListener('scroll', onScroll)
    root?.removeEventListener('scrollend', finishScroll)
    view?.removeEventListener('keydown', onKeydown)
    stopScrolling()
    view?.clearTimeout(throttleTimer)
    throttleTimer = undefined
    observer?.disconnect()
    observer = undefined
    root = content = view = null
  }

  function handleResize() {
    if (following === 'initial' && root) {
      // With scrollOnMount disabled the first layout establishes the reading position.
      previousTop = root.scrollTop
      following = nearBottom(root) ? 'active' : 'reading'
      publishEdges()
      return
    }
    scheduleScroll()
  }

  function setElements(target: Element | null, body: Element | null = null) {
    if (destroyed || (target === root && body === content)) return
    const rootChanged = target !== root
    if (rootChanged) {
      detach()
      if (!target) return
      root = target
      view = target.ownerDocument.defaultView
      if (!view) return
      previousTop = target.scrollTop
      target.addEventListener('scroll', onScroll, { passive: true })
      target.addEventListener('scrollend', finishScroll)
      view.addEventListener('keydown', onKeydown)
    }

    if (!root || !view) return
    // Publish only after binding both nodes. An edge callback can synchronously rebind them.
    content = body
    observer?.disconnect()
    if (view.ResizeObserver) {
      const resize = new view.ResizeObserver(() => {
        if (observer === resize) handleResize()
      })
      observer = resize
      resize.observe(root)
      if (content && content !== root) resize.observe(content)
    }

    if (rootChanged) {
      onArrivedChange?.(scrollEdges(root, view))
      if (root !== target) return
      // Only the initial mount starts a smooth scroll. A replacement root follows on resize.
      if (following === 'initial' && scrollOnMount) {
        following = 'active'
        if (enabled) void issueScroll('smooth', 'automatic')
      }
    }
    if (root === target && !observer) handleResize()
  }

  function destroy() {
    destroyed = true
    detach()
  }

  return { setElements, setEnabled, scheduleScroll, pause, scrollToBottom, destroy }
}
