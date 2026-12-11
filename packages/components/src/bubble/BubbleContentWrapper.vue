<script setup lang="ts">
import { computed } from 'vue'
import { setupBubbleEventFn, useBubbleContentRenderer } from './composables'
import { setupBubbleHideToolCards } from './composables/useBubbleContentRenderer'
import type { BubbleContentRendererProps, BubbleEvent } from './index.type'
import Tool from './renderers/Tool.vue'

const props = defineProps<
  BubbleContentRendererProps & {
    /** Skip the nested tool list when BubbleContentSequence places the tool cards separately. */
    hideToolCards?: boolean
    /** Render the ordinary tool at this index in a mixed Skill and tool sequence. */
    toolCallIndex?: number
  }
>()

setupBubbleHideToolCards(() => props.hideToolCards === true)
const renderer = useBubbleContentRenderer(() => props.message, props.contentIndex)
const componentProps = computed(() => ({
  ...renderer.value.attributes,
  message: props.message,
  contentIndex: props.contentIndex,
}))

const emit = defineEmits<{
  (e: 'state-change', payload: { key: string; value: unknown; contentIndex: number }): void
  (e: 'bubble-event', payload: BubbleEvent & { contentIndex: number }): void
}>()

const handleBubbleEvent = (event: BubbleEvent) => {
  emit('bubble-event', {
    ...event,
    contentIndex: props.contentIndex,
  })

  if (event.name === 'state:update') {
    const payload = event.payload
    if (
      !payload ||
      typeof payload !== 'object' ||
      !('key' in payload) ||
      typeof payload.key !== 'string' ||
      !('value' in payload)
    ) {
      return
    }

    emit('state-change', {
      key: payload.key,
      value: payload.value,
      contentIndex: props.contentIndex,
    })
  }
}

setupBubbleEventFn(handleBubbleEvent)
</script>

<template>
  <Tool v-if="toolCallIndex !== undefined" v-bind="componentProps" :tool-call-index="toolCallIndex" />
  <component v-else :is="renderer.renderer" v-bind="componentProps" />
</template>
