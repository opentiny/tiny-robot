<script setup lang="ts">
import { getBubbleStateChange } from '@opentiny/tiny-robot-core/bubble'
import { computed, watchEffect } from 'vue'
import Loading from './renderers/Loading.vue'
import { setupBubbleEventFn, useBubbleContentRenderer, type createLoadingGroup } from './composables'
import type { BubbleContentRendererProps, BubbleEvent } from './index.type'

const props = defineProps<
  BubbleContentRendererProps & {
    loadingGroup?: ReturnType<typeof createLoadingGroup>
  }
>()

const renderer = useBubbleContentRenderer(() => props.message, props.contentIndex)
// 自定义 Box 可以再提供 BubbleProvider，必须在内容项自身的上下文中完成匹配。
const isLoading = computed(() => renderer.value.renderer === Loading)
watchEffect(
  (onCleanup) => {
    const { loadingGroup, contentIndex } = props
    if (!loadingGroup || !isLoading.value) return
    loadingGroup.indexes.add(contentIndex)
    onCleanup(() => loadingGroup.indexes.delete(contentIndex))
  },
  { flush: 'sync' },
)
const visible = computed(
  () => !props.loadingGroup || !isLoading.value || props.loadingGroup.first.value === props.contentIndex,
)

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

  const change = getBubbleStateChange(event, props.contentIndex)
  if (change) emit('state-change', change)
}

setupBubbleEventFn(handleBubbleEvent)
</script>

<template>
  <component v-if="visible" :is="renderer.renderer" v-bind="componentProps"></component>
</template>
