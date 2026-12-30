import { createAutoScrollController } from '@opentiny/tiny-robot-core/dom'
import { type MaybeComputedElementRef, type UseScrollReturn, unrefElement, watchThrottled } from '@vueuse/core'
import {
  type MaybeRefOrGetter,
  nextTick,
  onMounted,
  onScopeDispose,
  reactive,
  toValue,
  watch,
  type WatchSource,
} from 'vue'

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

  const arrivedState = reactive({ left: true, right: false, top: true, bottom: false })
  const controller = createAutoScrollController({
    scrollOnMount,
    bottomThreshold,
    scrollThrottle,
    enabled: toValue(enabled),
    afterRender: () => nextTick(),
    onArrivedChange: (edges) => Object.assign(arrivedState, edges),
  })

  const targetElement = () => unrefElement(scrollRef) ?? null
  const contentElement = () => (contentRef ? (unrefElement(contentRef) ?? null) : null)
  function syncElements() {
    controller.setElements(targetElement(), contentElement())
  }

  function scrollToBottom(behavior?: ScrollBehavior) {
    // An earlier mount hook may already have a usable external viewport.
    syncElements()
    return controller.scrollToBottom(behavior)
  }

  // Chat can issue a command synchronously when its external scroll root changes.
  watch(targetElement, syncElements, { flush: 'sync' })
  watch(contentElement, syncElements, { flush: 'post' })
  watch(() => toValue(enabled), controller.setEnabled, { flush: 'sync' })
  if (source !== undefined) {
    watchThrottled(source as WatchSource<unknown>, controller.scheduleScroll, { flush: 'post', throttle: 100 })
  }

  onMounted(syncElements)
  onScopeDispose(controller.destroy)

  return { pause: controller.pause, scrollToBottom, arrivedState }
}

export default useAutoScroll
