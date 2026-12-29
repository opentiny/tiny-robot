import { computed } from 'vue'
import { useSenderContext } from '../../sender/context'
import { getSenderClearButtonState } from '@opentiny/tiny-robot-core'

export const useClearButtonState = () => {
  const { hasEditorContent, clearable, loading, defaultActions } = useSenderContext()

  const state = computed(() =>
    getSenderClearButtonState({
      clearable: clearable.value,
      hasEditorContent: hasEditorContent.value,
      loading: loading.value,
      clearDisabled: defaultActions.value?.clear?.disabled ?? false,
    }),
  )
  const isDisabled = computed(() => state.value.isDisabled)
  const show = computed(() => state.value.show)

  const tooltip = computed(() => defaultActions.value?.clear?.tooltip)

  const tooltipPlacement = computed(() => defaultActions.value?.clear?.tooltipPlacement ?? 'top')

  return {
    isDisabled,
    tooltip,
    tooltipPlacement,
    show,
  }
}
