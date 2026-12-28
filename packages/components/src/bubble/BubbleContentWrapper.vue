<script setup lang="ts">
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
  <component v-if="visible" :is="renderer.renderer" v-bind="componentProps"></component>
</template>
