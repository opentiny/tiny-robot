import { createFloatingController, type Placement } from '@opentiny/tiny-robot-core'
import { nextTick, onScopeDispose, shallowRef, watch, type Ref } from 'vue'

interface UseModelSelectorFloatingOptions {
  referenceEl: Ref<HTMLElement | null>
  floatingEl: Ref<HTMLElement | null>
  open: () => boolean
  placement: () => Placement
  offset: () => number
  teleportTarget: () => Node | null
  onOutsidePointerDown: (event: PointerEvent) => void
}

export function useModelSelectorFloating(options: UseModelSelectorFloatingOptions) {
  const isPositioned = shallowRef(false)

  const stopWatching = watch(
    () =>
      [
        options.open(),
        options.referenceEl.value,
        options.floatingEl.value,
        options.placement(),
        options.offset(),
        options.teleportTarget(),
      ] as const,
    async ([open, referenceEl, floatingEl, placement, offsetValue], _previous, onCleanup) => {
      isPositioned.value = false

      if (!open || !referenceEl || !floatingEl) {
        return
      }

      let active = true
      let cleanupController: (() => void) | undefined

      onCleanup(() => {
        active = false
        cleanupController?.()
        cleanupController = undefined
        isPositioned.value = false
      })

      await nextTick()

      if (
        !active ||
        !options.open() ||
        options.referenceEl.value !== referenceEl ||
        options.floatingEl.value !== floatingEl
      ) {
        return
      }

      cleanupController = createFloatingController({
        reference: referenceEl,
        floating: floatingEl,
        placement,
        offsetValue,
        onPositionedChange: (positioned) => {
          if (active) {
            isPositioned.value = positioned
          }
        },
        onOutsidePointerDown: options.onOutsidePointerDown,
      })
    },
    { flush: 'post', immediate: true },
  )

  onScopeDispose(() => {
    stopWatching()
  })

  return {
    isPositioned,
  }
}
