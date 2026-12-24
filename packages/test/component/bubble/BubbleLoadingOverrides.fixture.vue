<script setup lang="ts">
import { Bubble, BubbleProvider, type BubbleContentRendererMatch } from '@opentiny/tiny-robot'
import { defineComponent, h } from 'vue'

const props = defineProps<{ contentRenderMode: 'single' | 'split'; loading: boolean; nested?: boolean }>()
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
    <Bubble role="assistant" v-bind="props" :content="content" />
  </BubbleProvider>
</template>
