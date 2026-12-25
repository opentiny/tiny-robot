<script setup lang="ts">
import {
  useBubbleEventFn,
  useBubbleStateChangeFn,
  useMessageContent,
  type BubbleContentRendererProps,
} from '@opentiny/tiny-robot'

const props = defineProps<BubbleContentRendererProps>()
const emitBubbleEvent = useBubbleEventFn()
const emitStateChange = useBubbleStateChangeFn()
const { content } = useMessageContent(props)
</script>

<template>
  <article data-testid="test-content-renderer" :data-content-index="props.contentIndex">
    <span>{{ content?.text || content?.label || 'custom content' }}</span>
    <button type="button" @click="emitStateChange('expanded', true)">Update bubble state</button>
    <button type="button" @click="emitBubbleEvent({ name: 'retry', payload: { source: 'renderer' } })">
      Retry bubble
    </button>
  </article>
</template>
