<script setup lang="ts">
import { BubbleList, BubbleProvider, type BubbleMessage, type BubbleBoxRendererMatch } from '@opentiny/tiny-robot'
import { ref } from 'vue'
import TestContentRenderer from './TestContentRenderer.vue'
import TestBoxRenderer from './TestBoxRenderer.vue'

const messages = ref<BubbleMessage[]>([
  { role: 'assistant', content: 'First' },
  { role: 'assistant', content: 'Second' },
])
const grouped = ref(true)
const split = ref(true)
const resolve = ref(true)
const last = ref()
const change = ref()
const incomplete = ref(false)
const incompleteGroup = (items: BubbleMessage[]) => [{ role: 'assistant', messages: items, messageIndexes: [0] }]
const box: BubbleBoxRendererMatch = {
  find: (items, _item, _index, { contentRenderMode, resolvedMessageContent }) => {
    if (items.length > 1) return resolvedMessageContent === undefined && contentRenderMode === 'single'
    return (
      contentRenderMode === (split.value ? 'split' : 'single') &&
      Array.isArray(resolvedMessageContent) &&
      resolvedMessageContent[0]?.text === items[0].content &&
      resolvedMessageContent[1]?.type === 'action'
    )
  },
  renderer: TestBoxRenderer,
  attributes: (_, item, index) => ({ 'data-item': item?.type ?? 'group', 'data-index': String(index) }),
}
const resolver = (message: BubbleMessage) => [
  { type: 'text', text: message.content },
  { type: 'action', text: 'Edit ' + message.content },
]
</script>

<template>
  <main>
    <button @click="grouped = !grouped">Change divider</button>
    <button @click="incomplete = true">Drop second index</button>
    <button @click="messages.reverse()">Reverse order</button>
    <button @click="messages.shift()">Remove first</button>
    <button @click="split = !split">Toggle split</button>
    <button @click="resolve = !resolve">Toggle resolver</button>
    <BubbleProvider
      :box-renderer-matches="[box]"
      :content-renderer-matches="[{ find: (_, item) => item.type === 'action', renderer: TestContentRenderer }]"
    >
      <BubbleList
        :messages="messages"
        :group-strategy="incomplete ? incompleteGroup : undefined"
        :divider-role="grouped ? 'user' : 'assistant'"
        :content-render-mode="split ? 'split' : 'single'"
        :content-resolver="resolve ? resolver : undefined"
        @bubble-event="last = $event"
        @state-change="change = $event"
      >
        <template #content-footer="{ contentIndex, messageIndexes }">
          <span data-testid="footer">{{ messageIndexes.join(',') }}/{{ contentIndex ?? 'all' }}</span>
        </template>
      </BubbleList>
    </BubbleProvider>
    <output data-testid="change">{{ JSON.stringify(change) }}</output>
    <output data-testid="last">{{ JSON.stringify(last) }}</output>
  </main>
</template>
