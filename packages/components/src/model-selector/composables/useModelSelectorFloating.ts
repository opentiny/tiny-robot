import { createFloatingController, type Placement } from '@opentiny/tiny-robot-core/dom'
import { computed, nextTick, onScopeDispose, shallowRef, watch, type Ref } from 'vue'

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
  const open = computed(() => options.open())
  const placement = computed(() => options.placement())
  const offset = computed(() => options.offset())
  const teleportTarget = computed(() => options.teleportTarget())

  const stopWatching = watch(
    [open, options.referenceEl, options.floatingEl, placement, offset, teleportTarget],
    async ([isOpen, referenceEl, floatingEl, nextPlacement, nextOffset], _previous, onCleanup) => {
      isPositioned.value = false

      if (!isOpen || !referenceEl || !floatingEl) {
        return
      }

      let active = true
      let stopController: (() => void) | undefined

      onCleanup(() => {
        active = false
        stopController?.()
        stopController = undefined
        isPositioned.value = false
      })

      await nextTick()

      if (!active || !open.value) {
        return
      }

      stopController = createFloatingController({
        reference: referenceEl,
        floating: floatingEl,
        placement: nextPlacement,
        offsetValue: nextOffset,
        cssVarPrefix: '--tr-model-selector',
        onPositionedChange: (positioned) => {
          if (active) {
            isPositioned.value = positioned
          }
        },
        onOutsidePointerDown: (event) => {
          options.onOutsidePointerDown(event)
        },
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
