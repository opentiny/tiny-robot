<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import type { BubblePartRendererProps, BubblePartRendererMatch } from './index.type'
import Loading from './renderers/Loading.vue'
import { setupBubbleEventFn, useContentRenderer, type createLoadingGroup } from './composables'
import { Reasoning, Tool } from './renderers/defaultRenderers'
import type { BubbleContentRendererProps, BubbleEvent } from './index.type'

const props = defineProps<
  BubbleContentRendererProps & {
    unit?: BubblePartRendererProps & { match?: BubblePartRendererMatch }
    loadingGroup?: ReturnType<typeof createLoadingGroup>
  }
>()

const renderer = useContentRenderer(() => props.message, props.contentIndex, !!props.unit)
const unitProps = computed(() => {
  const { part, context, match } = props.unit!
  const attributes = match?.attributes
  return {
    ...renderer.value.attributes,
    ...(typeof attributes === 'function' ? attributes(part, context) : attributes),
    part,
    context,
  }
})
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
  <component v-if="unit?.match" :is="unit.match.renderer" v-bind="unitProps" />
  <Reasoning v-else-if="unit?.part.type === 'reasoning'" v-bind="componentProps" standalone />
  <Tool
    v-else-if="unit?.part.type === 'tool_call'"
    v-bind="componentProps"
    :tool-call-index="unit.part.toolCallIndex"
    :result-message="unit.part.result"
  />
  <component v-else-if="visible" :is="renderer.renderer" v-bind="componentProps"></component>
</template>
