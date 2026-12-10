<script setup lang="ts">
import { ref } from 'vue'
import BubbleList from '../../../components/src/bubble/BubbleList.vue'
import BubbleProvider from '../../../components/src/bubble/BubbleProvider.vue'
import type {
  BubbleContentRendererMatch,
  BubbleMessage,
  BubbleProps,
  BubbleProviderProps,
} from '../../../components/src/bubble/index.type'
import TestContentRenderer from './TestContentRenderer.vue'

const props = defineProps<{
  messages: BubbleMessage[]
  store?: BubbleProviderProps['store']
  customBody?: string
  customContentIndex?: number
  generatedBody?: string
}>()
const lastEvent = ref('')
const generateBody: BubbleProps['contentResolver'] = (message) =>
  message.role === 'assistant' && !message.tool_calls?.length ? props.generatedBody : message.content
const contentRendererMatches: BubbleContentRendererMatch[] = [
  {
    find: (message, part, index) =>
      (props.customContentIndex === undefined ? !message.tool_calls?.length : index === props.customContentIndex) &&
      part.type === 'text' &&
      part.text === props.customBody,
    renderer: TestContentRenderer,
  },
]
</script>

<template>
  <div>
    <BubbleProvider :store="store" :content-renderer-matches="customBody ? contentRendererMatches : undefined">
      <BubbleList
        :messages="messages"
        :content-resolver="generatedBody ? generateBody : undefined"
        @bubble-event="lastEvent = JSON.stringify($event)"
      />
    </BubbleProvider>
    <output v-if="lastEvent" data-testid="last-event">{{ lastEvent }}</output>
  </div>
</template>
