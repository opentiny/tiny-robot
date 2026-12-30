import { bindScrollInput } from './scrollInput'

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
  let renderWait: { automatic: boolean; cancel: () => void } | undefined
  let unbindInput: (() => void) | undefined
  let hold: { top: number } | 'interrupted' | undefined
  let destroyed = false
  let following: 'initial' | 'active' | 'reading' | 'paused' = 'initial'
  let pendingEnd: 'automatic' | 'manual' | 'keyboard' | undefined
  let previousTop = 0

  const nearBottom = (el: Element, threshold = bottomThreshold) =>
    el.scrollHeight - el.clientHeight - el.scrollTop <= threshold
  const resumeThreshold = Math.min(10, bottomThreshold)

  function cancelFrame() {
    if (frame !== undefined) view?.cancelAnimationFrame(frame)
    frame = undefined
  }

  function cancelPending() {
    revision++
    hold = undefined
    renderWait?.cancel()
    renderWait = undefined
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

  async function issueScroll(behavior: ScrollBehavior, source: 'automatic' | 'manual' | 'settle') {
    stopScrolling()
    following = 'active'
    if (!root) return
    const command = revision
    if (afterRender) {
      // An adapter's render hook may never complete once its viewport is gone.
      const cancelled = new Promise<void>((resolve) => {
        renderWait = { automatic: source === 'automatic', cancel: resolve }
      })
      try {
        await Promise.race([afterRender(), cancelled])
      } catch (error) {
        // Only an explicit command has a caller to receive a failed render.
        if (command === revision && source === 'manual') throw error
        return
      } finally {
        if (command === revision) renderWait = undefined
      }
    } else {
      await Promise.resolve()
    }
    if (!root || command !== revision || (source === 'automatic' && !enabled)) return
    moveToBottom(root, behavior, source === 'settle' ? 'manual' : source)
  }

  function scrollToBottom(behavior: ScrollBehavior = 'auto') {
    return issueScroll(behavior, 'manual')
  }

  function scheduleScroll() {
    // An in-flight command already reads the latest height after render. Do not
    // supersede its behavior (notably smooth scrolling) with a resize.
    if (!view || frame !== undefined || !enabled || following !== 'active' || hold || renderWait) return
    frame = view.requestAnimationFrame(() => {
      frame = undefined
      if (root && enabled && following === 'active') void issueScroll('auto', 'automatic')
    })
  }

  function setEnabled(value: boolean) {
    if (value === enabled) return
    enabled = value
    if (enabled) scheduleScroll()
    else if (pendingEnd === 'automatic' || renderWait?.automatic) stopScrolling()
    else if (!hold) cancelFrame()
  }

  function publishEdges() {
    view?.clearTimeout(throttleTimer)
    throttleTimer = undefined
    if (root && view) onArrivedChange?.(scrollEdges(root, view))
  }

  function finishScroll() {
    if (throttleTimer !== undefined) publishEdges()
    if (pendingEnd) {
      const source = pendingEnd === 'automatic' ? 'automatic' : 'settle'
      pendingEnd = undefined
      void issueScroll('auto', source)
    }
  }

  function onScroll() {
    if (!view || !root) return
    // A reversal can start and finish between two throttled edge notifications.
    const current = root.scrollTop
    if (following !== 'paused' && hold !== 'interrupted') {
      if ((hold && current < hold.top) || (current < previousTop && !nearBottom(root))) {
        stopFollowing()
      } else if (current > previousTop && nearBottom(root, resumeThreshold)) {
        following = 'active'
      }
    }
    // WebKit can dispatch scroll before wheel. Keep the baseline for a small
    // upward movement until input confirms it or the viewport reaches bottom.
    if (following !== 'active' || current >= previousTop || nearBottom(root, 0.5)) previousTop = current
    if (!scrollThrottle) publishEdges()
    else if (throttleTimer === undefined) throttleTimer = view.setTimeout(publishEdges, scrollThrottle)

    // Browsers without scrollend still need to settle a smooth scroll or End key.
    if (pendingEnd) {
      view.clearTimeout(idleTimer)
      idleTimer = view.setTimeout(finishScroll, scrollThrottle + 200)
    }
  }

  function stopFollowing() {
    if (!root) return
    cancelPending()
    if (following !== 'paused') following = 'reading'
    previousTop = root.scrollTop
  }

  // Touch and isolated nested scrolls may not move the viewport. Defer following
  // until the browser reports the movement or the input has settled.
  function beginHold() {
    if (!root) return
    cancelPending()
    previousTop = Math.max(previousTop, root.scrollTop)
    const current = { top: previousTop }
    hold = current
    let remaining = 6
    function confirm() {
      if (hold !== current || !root || !view) return
      frame = undefined
      if (root.scrollTop < current.top) stopFollowing()
      else if (remaining-- > 0) frame = view.requestAnimationFrame(confirm)
      else {
        hold = undefined
        scheduleScroll()
      }
    }
    return (draggedUp: boolean) => {
      if (hold !== current) return
      if (draggedUp) stopFollowing()
      else confirm()
    }
  }

  function onUpwardInput(uncertain: boolean) {
    if (!root || (following !== 'active' && !pendingEnd)) return
    if (!pendingEnd && Math.max(previousTop, root.scrollTop) <= 0) return
    if (uncertain && !pendingEnd) return beginHold()?.(false)
    const settling = pendingEnd !== undefined
    stopFollowing()
    // Firefox may ignore an instant scroll to the current position during an animation.
    if (settling) root.scrollTo({ top: Math.max(0, previousTop - 1), left: root.scrollLeft, behavior: 'instant' })
  }

  function onScrollbarPress() {
    if (pendingEnd) {
      onUpwardInput(false)
      // An animation can deliver its last downward step after the press. It
      // must not count as the user's decision to return to the bottom.
      hold = 'interrupted'
      return () => {
        if (hold === 'interrupted') hold = undefined
      }
    }
    if (following === 'active') return beginHold()
  }

  function detach() {
    root?.removeEventListener('scroll', onScroll)
    root?.removeEventListener('scrollend', finishScroll)
    unbindInput?.()
    unbindInput = undefined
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
      if (target instanceof view.HTMLElement) {
        unbindInput = bindScrollInput(target, view, {
          upward: onUpwardInput,
          press: onScrollbarPress,
          end: () => {
            if (following !== 'active') pendingEnd = 'keyboard'
          },
        })
      }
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
