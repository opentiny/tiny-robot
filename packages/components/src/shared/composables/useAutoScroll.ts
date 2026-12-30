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
import { USER_SCROLL_UP_EVENT } from '../utils'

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
  /** 等待确认用户是否使容器上滚。期间只暂停自动滚动，isFollowing 保持不变；top 为等待开始时的位置 */
  let hold: { top: number } | null = null

  const cancelPendingScroll = () => {
    hold = null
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

  const { isScrolling, arrivedState, measure } = useScroll(targetElement, { throttle: scrollThrottle })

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
    hold = null
    explicitlyPaused = false
    isFollowing.value = true
    const el = toValue(targetElement)
    if (!el) return

    await nextTick()
    if (revision !== scrollRevision || el !== toValue(targetElement)) return
    el.scrollTo({ top: el.scrollHeight, behavior })
    if (behavior !== 'smooth') measure()
    lastTop = el.scrollTop

    if (behavior === 'smooth' && !isNearBottom(el as HTMLElement, 1)) {
      const stopWatch = useOnceFallingEdge(isScrolling, () => {
        stopWatches.delete(stopWatch)
        if (!isFollowing.value) return
        el.scrollTo({ top: el.scrollHeight, behavior: 'auto' })
        measure()
      })
      stopWatches.add(stopWatch)
    }
  }

  const scheduleScroll = () => {
    if (scheduledFrame !== null || !automaticScrollingEnabled() || !isFollowing.value || hold) return

    scheduledFrame = requestAnimationFrame(async () => {
      scheduledFrame = null
      if (!automaticScrollingEnabled() || !isFollowing.value || hold) return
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
      if (hold && top < hold.top) {
        hold = null
        isFollowing.value = false
      }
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

  /** 嵌套区域设置 overscroll-behavior 后，滚动是否传到容器取决于浏览器和平台 */
  const mayIsolateScroll = (target: EventTarget | null, root: HTMLElement) => {
    let element = target instanceof Element ? target : null
    while (element && element !== root) {
      if (getComputedStyle(element).overscrollBehaviorY !== 'auto') return true
      element = element.parentElement
    }
    return false
  }

  /** 暂停自动滚动，返回确认函数。scrollTop 的更新晚于输入，因此数帧内位置仍未减小才恢复自动滚动 */
  const beginHold = (root: HTMLElement) => {
    cancelPendingScroll()
    lastTop = Math.max(lastTop, root.scrollTop)
    const current = { top: lastTop }
    hold = current
    let remainingFrames = 6
    const confirm = () => {
      if (hold !== current) return
      if (root.scrollTop < current.top) {
        hold = null
        isFollowing.value = false
        lastTop = root.scrollTop
      } else if (remainingFrames-- > 0) {
        requestAnimationFrame(confirm)
      } else {
        hold = null
        scheduleScroll()
      }
    }
    return { current, confirm }
  }

  /** 滚轮、触摸和按下滚动条不会中断浏览器正在执行的平滑滚动。上移 1px 是因为 Firefox 忽略目标为当前位置的滚动 */
  const interruptSmoothScroll = (root: HTMLElement) => {
    root.scrollTo({ top: root.scrollTop - 1, left: root.scrollLeft, behavior: 'instant' })
  }

  /**
   * 收到向上滚动的输入时立即停止跟随。scroll 事件晚于输入，等待期间内容增长会把视口拉回底部
   * @param uncertain 输入不一定使容器上滚，需要观察实际位置
   */
  const stopFollowingOnUpwardInput = (target: EventTarget | null, uncertain = false) => {
    const root = toValue(targetElement)
    const hasSettlingScroll = stopWatches.size > 0
    if (!(root instanceof HTMLElement) || (!isFollowing.value && !hasSettlingScroll)) return
    // 输入事件派发时 scrollTop 可能已包含本次位移，因此此前记录的位置也在顶部时才忽略
    if (Math.max(lastTop, root.scrollTop) <= 0) return
    if (hasNestedScrollableTarget(target, root, (element) => element.scrollTop > 0)) return

    // 平滑滚动期间，从位置无法区分输入是否使容器上滚，因此一律停止
    if (!hasSettlingScroll && (uncertain || mayIsolateScroll(target, root))) {
      beginHold(root).confirm()
      return
    }

    // 不检查实际位移：WebKit 在自动滚动的同一帧可能丢弃滚轮和按键产生的位移
    cancelPendingScroll()
    isFollowing.value = false
    lastTop = root.scrollTop
    if (hasSettlingScroll) interruptSmoothScroll(root)
  }

  // 等待状态和方向基准只对当前容器有效
  watch(
    targetElement,
    (el) => {
      hold = null
      if (el) lastTop = el.scrollTop
    },
    { flush: 'sync' },
  )

  /** 代理滚动条直接写入 scrollTop，不产生容器上的输入事件 */
  useEventListener(targetElement, USER_SCROLL_UP_EVENT, (e: Event) => stopFollowingOnUpwardInput(e.target))

  const isOnScrollbar = (e: PointerEvent, root: HTMLElement) => {
    const { direction, borderLeftWidth, borderRightWidth } = getComputedStyle(root)
    if (direction !== 'rtl') return e.offsetX >= root.clientWidth
    // 滚动条在左侧。WebKit 的 clientLeft 不含滚动条宽度，因此由总宽度推算
    return e.offsetX < root.offsetWidth - root.clientWidth - parseFloat(borderLeftWidth) - parseFloat(borderRightWidth)
  }

  let scrollbarPress: ({ root: HTMLElement; pointerId: number; startY: number } & ReturnType<typeof beginHold>) | null =
    null
  /** 拖动滚动条不产生滚轮、触摸或按键事件，因此按住期间暂停自动滚动 */
  useEventListener(
    targetElement,
    'pointerdown',
    (e: PointerEvent) => {
      const root = toValue(targetElement)
      // 右键不会拖动滚动条
      if (e.button === 2) return
      if (!(root instanceof HTMLElement) || e.target !== root || !isOnScrollbar(e, root)) return
      // 平滑滚动期间按下滚动条即由用户接管，与其他输入一致
      if (stopWatches.size > 0) stopFollowingOnUpwardInput(root)
      else if (isFollowing.value) {
        scrollbarPress = { root, pointerId: e.pointerId, startY: e.clientY, ...beginHold(root) }
      }
    },
    { passive: true },
  )
  // macOS 上 Ctrl+单击会打开右键菜单，此后可能收不到 pointerup，因此 contextmenu 也结束按住状态
  useEventListener(
    ['pointerup', 'pointercancel', 'contextmenu'],
    (e: PointerEvent) => {
      if (!scrollbarPress || (e.type !== 'contextmenu' && e.pointerId !== scrollbarPress.pointerId)) return
      const { root, startY, current, confirm } = scrollbarPress
      scrollbarPress = null
      if (hold !== current) return
      // Firefox 按住滑块时，scrollTop 随内容增长而增大，向上拖动后仍可能大于起始位置，因此以指针方向为准
      if (e.type === 'pointerup' && e.clientY < startY && root.scrollTop > 0) {
        hold = null
        isFollowing.value = false
        lastTop = root.scrollTop
      } else confirm()
    },
    { passive: true },
  )

  useEventListener(
    targetElement,
    'wheel',
    (e: WheelEvent) => {
      // ctrlKey 表示缩放
      if (e.defaultPrevented || e.ctrlKey || e.deltaY >= 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      // Shift+滚轮可能用于横向滚动
      stopFollowingOnUpwardInput(e.target, e.shiftKey)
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
      // 手指下移时内容向上滚动，但移动一段距离后浏览器才开始滚动
      if (isVertical && clientY > touch.lastY) stopFollowingOnUpwardInput(e.target, true)
      touch.lastY = clientY
    },
    { passive: true },
  )

  let lastPointerPath: EventTarget[] = []
  useEventListener('pointerdown', (e) => (lastPointerPath = e.composedPath()), { capture: true, passive: true })
  /** 点击消息正文后焦点在 body 上，此时按键滚动最近点击的区域。流式渲染可能已替换被点击的节点，因此取仍在文档中的祖先 */
  const getKeyboardTarget = (e: KeyboardEvent) =>
    e.target === document.body
      ? (lastPointerPath.find((node) => node instanceof Element && node.isConnected) ?? null)
      : e.target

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
