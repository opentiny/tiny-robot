import {
  type MaybeComputedElementRef,
  type UseScrollReturn,
  unrefElement,
  useEventListener,
  useResizeObserver,
  useScroll,
  watchThrottled,
} from '@vueuse/core'
import {
  type MaybeRefOrGetter,
  nextTick,
  onMounted,
  onUnmounted,
  type Ref,
  ref,
  toValue,
  watch,
  type WatchHandle,
  type WatchSource,
} from 'vue'

/**
 * 监听下降沿 (True -> False)，且只触发一次
 * @param source 监听的 boolean ref
 * @param cb 触发的回调函数
 */
function useOnceFallingEdge(source: Ref<boolean>, cb: () => void) {
  const stop = watch(source, (newVal, oldVal) => {
    if (oldVal === true && newVal === false) {
      cb()
      stop() // 触发后自毁
    }
  })

  return stop
}

interface AutoScrollBehaviorOptions {
  /** 是否在组件挂载时滚动到底部，默认为 true */
  scrollOnMount?: boolean
  /** `arrivedState` 更新的节流时间（毫秒），默认为 0；不影响跟随判断 */
  scrollThrottle?: number
  /** 跟随期间允许的底部偏差（像素），默认为 20；停止跟随后，恢复跟随的距离不超过 10 */
  bottomThreshold?: number
  /** 是否启用自动滚动，可传入响应式值 */
  enabled?: MaybeRefOrGetter<boolean>
}

export interface UseAutoScrollOptions extends AutoScrollBehaviorOptions {
  /** 目标滚动容器的元素引用 */
  scrollRef: MaybeComputedElementRef
  /** 滚动容器内用于监听尺寸变化的内容元素引用 */
  contentRef: MaybeComputedElementRef
}

/** @deprecated 仅用于旧位置参数结构，请改用 `UseAutoScrollOptions` */
export interface LegacyUseAutoScrollOptions extends AutoScrollBehaviorOptions {
  contentTarget?: MaybeComputedElementRef
}

export interface UseAutoScrollReturn {
  pause: () => void
  scrollToBottom: (behavior?: ScrollBehavior) => Promise<void>
  arrivedState: UseScrollReturn['arrivedState']
}

/** 停止跟随后，向下滚动到距底部不超过该距离时恢复跟随 */
const RESUME_THRESHOLD_PX = 10

function isUseAutoScrollOptions(value: UseAutoScrollOptions | MaybeComputedElementRef): value is UseAutoScrollOptions {
  if (typeof value !== 'object' || value === null) return false

  const prototype = Object.getPrototypeOf(value)
  const isPlainObject = prototype === Object.prototype || prototype === null

  return isPlainObject && 'scrollRef' in value && 'contentRef' in value
}

/**
 * 当滚动容器保持跟随状态时，根据内容或容器尺寸变化自动滚动到底部
 * @param options 滚动容器、内容元素及行为配置
 * @returns 手动滚动方法和当前位置状态
 */
export function useAutoScroll(options: UseAutoScrollOptions): UseAutoScrollReturn

/**
 * @deprecated 请改用对象参数：`useAutoScroll({ scrollRef, contentRef, ...options })`
 */
export function useAutoScroll(
  target: MaybeComputedElementRef,
  source?: MaybeRefOrGetter<unknown>,
  options?: LegacyUseAutoScrollOptions,
): UseAutoScrollReturn

export function useAutoScroll(
  optionsOrTarget: UseAutoScrollOptions | MaybeComputedElementRef,
  legacySource?: MaybeRefOrGetter<unknown>,
  legacyOptions?: LegacyUseAutoScrollOptions,
): UseAutoScrollReturn {
  let scrollRef: MaybeComputedElementRef
  let contentRef: MaybeComputedElementRef | undefined
  let source: MaybeRefOrGetter<unknown> | undefined
  let options: AutoScrollBehaviorOptions | undefined

  if (arguments.length === 1 && isUseAutoScrollOptions(optionsOrTarget)) {
    scrollRef = optionsOrTarget.scrollRef
    contentRef = optionsOrTarget.contentRef
    source = undefined
    options = optionsOrTarget
  } else {
    scrollRef = optionsOrTarget as MaybeComputedElementRef
    contentRef = legacyOptions?.contentTarget
    source = legacySource
    options = legacyOptions
  }

  const { scrollOnMount = true, bottomThreshold = 20, scrollThrottle = 0, enabled = true } = options ?? {}

  const isFollowing = ref(true)
  let explicitlyPaused = false
  let scheduledFrame: number | null = null
  const stopWatches = new Set<WatchHandle>()
  let scrollRevision = 0
  /** 判断滚动方向的基准位置。自动滚动写入后立即更新，因为对应的 scroll 事件晚于用户输入 */
  let lastTop = 0

  const cancelPendingScroll = () => {
    scrollRevision++
    if (scheduledFrame !== null) cancelAnimationFrame(scheduledFrame)
    scheduledFrame = null
    stopWatches.forEach((stop) => stop())
    stopWatches.clear()
  }

  const pause = () => {
    explicitlyPaused = true
    isFollowing.value = false
    cancelPendingScroll()
  }

  const targetElement = () => unrefElement(scrollRef)
  const contentElement = () => (contentRef ? unrefElement(contentRef) : null)
  const automaticScrollingEnabled = () => toValue(enabled)

  const { isScrolling, arrivedState } = useScroll(targetElement, { throttle: scrollThrottle })

  /** 判断是否接近底部 */
  const isNearBottom = (el: HTMLElement, threshold = bottomThreshold) => {
    return el.scrollHeight - el.scrollTop - el.clientHeight <= threshold
  }

  const syncFollowingFromScrollPosition = () => {
    const el = toValue(targetElement)
    if (el) isFollowing.value = isNearBottom(el as HTMLElement)
  }

  const scrollToBottom = async (behavior: ScrollBehavior = 'auto') => {
    const revision = ++scrollRevision
    explicitlyPaused = false
    isFollowing.value = true
    const el = toValue(targetElement)
    if (!el) return

    await nextTick()
    if (revision !== scrollRevision || el !== toValue(targetElement)) return
    el.scrollTo({ top: el.scrollHeight, behavior })
    lastTop = el.scrollTop

    if (behavior === 'smooth' && !isNearBottom(el as HTMLElement, 1)) {
      const stopWatch = useOnceFallingEdge(isScrolling, () => {
        stopWatches.delete(stopWatch)
        if (!isFollowing.value) return
        el.scrollTo({ top: el.scrollHeight, behavior: 'auto' })
      })
      stopWatches.add(stopWatch)
    }
  }

  const scheduleScroll = () => {
    if (scheduledFrame !== null || !automaticScrollingEnabled() || !isFollowing.value) return

    scheduledFrame = requestAnimationFrame(async () => {
      scheduledFrame = null
      if (!automaticScrollingEnabled() || !isFollowing.value) return
      await scrollToBottom('auto')
    })
  }

  let initialized = false
  const handleResize = () => {
    if (!initialized) {
      initialized = true
      if (!scrollOnMount) {
        syncFollowingFromScrollPosition()
        return
      }
    }
    scheduleScroll()
  }

  /** 用户向上离开底部时停止跟随；内容增长本身不会清除跟随意图 */
  useEventListener(
    targetElement,
    'scroll',
    () => {
      const el = toValue(targetElement) as HTMLElement | null | undefined
      if (!el) return

      const previousTop = lastTop
      const top = el.scrollTop
      if (isFollowing.value && top < previousTop) {
        // 内容或视口高度变化也会让 scrollTop 变小，因此跟随期间保留 bottomThreshold 的偏差
        if (!isNearBottom(el)) isFollowing.value = false
        // WebKit 先派发 scroll 再派发 wheel，保留基准供随后的输入判断位移
        else if (!isNearBottom(el, 0.5)) return
      }
      lastTop = top
      if (explicitlyPaused || isFollowing.value) return
      if (top > previousTop && isNearBottom(el, Math.min(bottomThreshold, RESUME_THRESHOLD_PX))) {
        isFollowing.value = true
      }
    },
    { passive: true },
  )

  useResizeObserver(contentElement, handleResize)
  useResizeObserver(targetElement, handleResize)

  /** 保留旧版业务信号驱动方式 */
  if (source !== undefined) {
    watchThrottled(source as WatchSource<unknown>, scheduleScroll, { flush: 'post', throttle: 100 })
  }

  watch(
    automaticScrollingEnabled,
    (value) => {
      if (value && isFollowing.value) scheduleScroll()
    },
    { flush: 'post' },
  )

  onMounted(() => {
    if (scrollOnMount && automaticScrollingEnabled()) {
      scrollToBottom('smooth')
    }
  })

  onUnmounted(cancelPendingScroll)

  const isEditableTarget = (target: EventTarget | null) => {
    const element = target instanceof HTMLElement ? target : null
    return Boolean(element?.isContentEditable || element?.closest('input, textarea, select'))
  }

  const isScrollableElement = (element: Element) => {
    if (element.scrollHeight <= element.clientHeight) return false
    const overflowY = getComputedStyle(element).overflowY
    return overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay'
  }

  const hasNestedScrollableTarget = (
    target: EventTarget | null,
    root: HTMLElement,
    matches: (element: Element) => boolean = () => true,
  ) => {
    let element = target instanceof Element ? target : null
    while (element && element !== root) {
      if (isScrollableElement(element) && matches(element)) return true
      element = element.parentElement
    }
    return false
  }

  /** 收到向上滚动的输入时立即停止跟随。scroll 事件晚于输入，等待期间内容增长会把视口拉回底部 */
  const stopFollowingOnUpwardInput = (target: EventTarget | null) => {
    const root = toValue(targetElement)
    const hasSettlingScroll = stopWatches.size > 0
    if (!(root instanceof HTMLElement) || (!isFollowing.value && !hasSettlingScroll)) return
    if (root.scrollTop <= 0 || hasNestedScrollableTarget(target, root, (element) => element.scrollTop > 0)) return

    cancelPendingScroll()
    isFollowing.value = false
    // 滚轮事件派发时 scrollTop 可能已包含本次位移，因此优先取此前记录的位置
    const topBeforeInput = Math.max(lastTop, root.scrollTop)
    lastTop = topBeforeInput
    if (hasSettlingScroll) {
      // 滚轮和触摸输入不会中断浏览器正在执行的平滑滚动。上移 1px 是因为 Firefox 忽略目标为当前位置的滚动
      root.scrollTo({ top: root.scrollTop - 1, left: root.scrollLeft, behavior: 'instant' })
      return
    }

    // 输入不一定使容器上滚，例如滚动被嵌套区域隔离，或 Shift+滚轮用于横向滚动。数帧内位置未变则恢复跟随
    const revision = scrollRevision
    let remainingFrames = 6
    const resumeIfNotScrolled = () => {
      if (revision !== scrollRevision || isFollowing.value || root !== toValue(targetElement)) return
      if (root.scrollTop < topBeforeInput) {
        lastTop = root.scrollTop
        return
      }
      if (--remainingFrames > 0) {
        requestAnimationFrame(resumeIfNotScrolled)
        return
      }
      isFollowing.value = true
      scheduleScroll()
    }
    requestAnimationFrame(resumeIfNotScrolled)
  }

  useEventListener(
    targetElement,
    'wheel',
    (e: WheelEvent) => {
      // ctrlKey 表示缩放
      if (e.defaultPrevented || e.ctrlKey || e.deltaY >= 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      stopFollowingOnUpwardInput(e.target)
    },
    { passive: true },
  )

  let touch: { startX: number; startY: number; lastY: number } | null = null
  useEventListener(
    targetElement,
    'touchstart',
    (e: TouchEvent) => {
      const { clientX, clientY } = e.touches[0]
      touch = e.touches.length === 1 ? { startX: clientX, startY: clientY, lastY: clientY } : null
    },
    { passive: true },
  )
  useEventListener(
    targetElement,
    'touchmove',
    (e: TouchEvent) => {
      if (!touch || e.defaultPrevented) return
      const { clientX, clientY } = e.touches[0]
      const isVertical = Math.abs(clientY - touch.startY) > Math.abs(clientX - touch.startX)
      // 手指下移时内容向上滚动
      if (isVertical && clientY > touch.lastY) stopFollowingOnUpwardInput(e.target)
      touch.lastY = clientY
    },
    { passive: true },
  )

  let lastPointerTarget: EventTarget | null = null
  useEventListener('pointerdown', (e) => (lastPointerTarget = e.target), { capture: true, passive: true })
  /** 点击消息正文后焦点在 body 上，此时按键滚动最近点击的区域 */
  const getKeyboardTarget = (e: KeyboardEvent) => (e.target === document.body ? lastPointerTarget : e.target)

  useEventListener('keydown', (e) => {
    const target = getKeyboardTarget(e)
    if (e.defaultPrevented || !(target instanceof Element) || isEditableTarget(target)) return
    const isUpwardSpace = e.key === ' ' && e.shiftKey && !target.closest('button, summary, [role="button"]')
    if (!isUpwardSpace && !['ArrowUp', 'PageUp', 'Home'].includes(e.key)) return
    if (toValue(targetElement)?.contains(target)) stopFollowingOnUpwardInput(target)
  })

  // 处理用户按下 End 键的滚动行为
  useEventListener('keydown', (e) => {
    const target = getKeyboardTarget(e)
    if (e.key !== 'End' || e.defaultPrevented || isFollowing.value || isEditableTarget(target)) return
    const root = toValue(targetElement)
    if (
      !(root instanceof HTMLElement) ||
      !(target instanceof Node) ||
      !root.contains(target) ||
      hasNestedScrollableTarget(target, root)
    )
      return
    const stopWatch = useOnceFallingEdge(isScrolling, () => {
      scrollToBottom('auto')
      stopWatches.delete(stopWatch)
    })
    stopWatches.add(stopWatch)
  })

  return {
    pause,
    scrollToBottom,
    arrivedState,
  }
}

export default useAutoScroll
