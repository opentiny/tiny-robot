<script setup lang="ts">
import { computed } from 'vue'
import { setupBubbleEventFn, useBubbleContentRenderer, type ResolvedContentRenderer } from './composables'
import type { BubbleContentRendererProps, BubbleEvent } from './index.type'

const props = defineProps<
  BubbleContentRendererProps & {
    loadingRenderer?: ResolvedContentRenderer
  }
>()

const contentRenderer = useBubbleContentRenderer(() => props.message, props.contentIndex)
const renderer = computed(() => props.loadingRenderer ?? contentRenderer.value)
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
  <component :is="renderer.renderer" v-bind="componentProps"></component>
</template>
