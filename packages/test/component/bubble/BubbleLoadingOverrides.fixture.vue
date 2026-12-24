<script setup lang="ts">
import { Bubble, BubbleProvider, type BubbleContentRendererMatch } from '@opentiny/tiny-robot'
import { defineComponent, h } from 'vue'

const props = defineProps<{ contentRenderMode: 'single' | 'split'; loading: boolean }>()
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
</script>

<template>
  <BubbleProvider :content-renderer-matches="matches">
    <Bubble role="assistant" v-bind="props" :content="content" />
  </BubbleProvider>
</template>
