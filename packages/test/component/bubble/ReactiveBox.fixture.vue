<script setup lang="ts">
import {
  BubbleProvider,
  useBubbleBoxRenderer,
  type BubbleBoxRendererMatch,
  type BubbleMessage,
} from '@opentiny/tiny-robot'
import { defineComponent, h, reactive } from 'vue'
import FallbackBoxRenderer from './FallbackBoxRenderer.vue'
import TestBoxRenderer from './TestBoxRenderer.vue'

const props = defineProps<{ initiallyEmpty?: boolean }>()
const image = { content: [{ type: 'image_url', image_url: 'map.png' }] }
const messages = reactive<BubbleMessage[]>(props.initiallyEmpty ? [] : [image])
const matches: BubbleBoxRendererMatch[] = [
  {
    find: (group, item, index, context) =>
      group.length === 2 &&
      context.contentRenderMode === 'split' &&
      context.resolvedMessageContent === undefined &&
      item === undefined &&
      index === undefined,
    renderer: TestBoxRenderer,
  },
]
const ReactiveBox = defineComponent({
  setup() {
    try {
      const box = useBubbleBoxRenderer(messages, 0)
      return () => h(box.value.renderer, box.value.attributes)
    } catch (error) {
      return () => h('div', { role: 'alert' }, String(error))
    }
  },
})
</script>

<template>
  <main>
    <BubbleProvider :box-renderer-matches="matches" :fallback-box-renderer="FallbackBoxRenderer">
      <ReactiveBox />
    </BubbleProvider>
    <button @click="messages.push({ content: 'Details' })">Append</button>
    <button @click="messages.length = 0">Clear</button>
    <button @click="messages.push(image)">Restore</button>
  </main>
</template>
