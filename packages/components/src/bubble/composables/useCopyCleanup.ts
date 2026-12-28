import { bindCopyCleanup } from '@opentiny/tiny-robot-core/dom'
import { watch, type Ref } from 'vue'

export function useCopyCleanup(elementRef: Ref<HTMLElement | null>) {
  watch(
    elementRef,
    (element, _previous, onCleanup) => {
      if (element) onCleanup(bindCopyCleanup(element))
    },
    { immediate: true, flush: 'post' },
  )
}
