import {
  observeLayoutMode,
  resolveOverlayTarget,
  type ResolveOverlayTargetOptions,
} from '@opentiny/tiny-robot-core/dom'
import { onMounted, shallowRef, toValue, watch, type MaybeRefOrGetter, type ShallowRef } from 'vue'

export type OverlayTargetInput = string | HTMLElement | null | undefined

/**
 * Resolves and tracks a `<Teleport>` mount target for Vue overlay components.
 *
 * Lifecycle contract (must be called inside Vue component `setup()`):
 * - Stays `null` during SSR and prior to `onMounted` so `<Teleport>` never runs before hydration.
 * - Watches `referenceEl` and ancestor `[data-tr-layout-mode]` mutations via `observeLayoutMode`,
 *   disconnecting automatically when `referenceEl` changes or the component unmounts.
 * - Runs target resolution with `{ flush: 'post' }` and tracks `isOpen` so dynamic `appendTo`
 *   containers rendered in the same update batch as opening are resolved after DOM patching;
 *   when `isOpen` turns `false`, the resolved target is retained to avoid unnecessary teleport
 *   container churn while inner panel rendering is gated by `v-if`.
 */
export function useResolvedOverlayTarget(
  referenceEl: MaybeRefOrGetter<Element | null | undefined>,
  appendTo: MaybeRefOrGetter<OverlayTargetInput>,
  isOpen: MaybeRefOrGetter<boolean>,
  options: Pick<ResolveOverlayTargetOptions, 'fallback'> = {},
): ShallowRef<HTMLElement | ShadowRoot | null> {
  const isMounted = shallowRef(false)
  const layoutModeRevision = shallowRef(0)
  const target = shallowRef<HTMLElement | ShadowRoot | null>(null)

  onMounted(() => {
    isMounted.value = true
  })

  watch(
    [isMounted, () => toValue(referenceEl)],
    ([mounted, el], _prev, onCleanup) => {
      if (!mounted || !el) {
        return
      }
      const stop = observeLayoutMode(el, () => {
        layoutModeRevision.value += 1
      })
      onCleanup(stop)
    },
    { flush: 'post', immediate: true },
  )

  watch(
    [isMounted, () => toValue(referenceEl), () => toValue(appendTo), layoutModeRevision, () => toValue(isOpen)],
    ([mounted, el, requestedTarget]) => {
      if (!mounted) {
        target.value = null
        return
      }
      target.value = resolveOverlayTarget(el, {
        requestedTarget,
        fallback: options.fallback,
      })
    },
    { flush: 'post', immediate: true },
  )

  return target
}
