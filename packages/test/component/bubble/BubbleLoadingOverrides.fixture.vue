<script setup lang="ts">
import { Bubble, BubbleProvider, type BubbleContentRendererMatch } from '@opentiny/tiny-robot'
import { defineComponent, h } from 'vue'

const props = defineProps<{
  contentRenderMode: 'single' | 'split'
  loading: boolean
  nested?: boolean
  parts?: { type: string; text?: string }[]
}>()
const content = [{ type: 'field' }, { type: 'text', text: 'A' }, { type: 'text', text: 'B' }, { type: 'field' }]
const matches: BubbleContentRendererMatch[] = [
  {
    priority: -10,
    find: (_, item) => item.type === 'field',
    renderer: defineComponent({
      inheritAttrs: false,
      props: { contentIndex: Number },
      setup: (field) => () => h('input', { 'aria-label': `Field ${field.contentIndex}` }),
    }),
  },
]
const NestedBox = defineComponent({
  setup:
    (_, { slots }) =>
    () =>
      h('section', { 'data-box-type': 'custom' }, [h(BubbleProvider, { contentRendererMatches: matches }, slots)]),
})
</script>

<template>
  <Bubble
    v-if="props.nested"
    role="assistant"
    :content-render-mode="props.contentRenderMode"
    :loading="props.loading"
    :content="content"
    :fallback-box-renderer="NestedBox"
  >
    <template #content-footer="{ contentIndex }">
      <input :aria-label="'Footer ' + contentIndex" />
    </template>
  </Bubble>
  <BubbleProvider v-else :content-renderer-matches="matches">
    <Bubble role="assistant" :content-render-mode="contentRenderMode" :loading="loading" :content="parts ?? content">
      <template #content-footer="{ contentIndex }">
        <small v-if="parts && !loading" data-testid="part-footer">{{ contentIndex ?? 'all' }}</small>
      </template>
    </Bubble>
  </BubbleProvider>
</template>
