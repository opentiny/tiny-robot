<script setup lang="ts">
import {
  TrBubbleList,
  TrBubbleProvider,
  type BubbleContentRendererMatch,
  type BubbleMessage,
  type BubbleProps,
  type BubbleProviderProps,
} from '@opentiny/tiny-robot'
import { ref } from 'vue'
import TestContentRenderer from './TestContentRenderer.vue'

const props = defineProps<{
  messages: BubbleMessage[]
  store?: BubbleProviderProps['store']
  customBody?: string
  customContentIndex?: number
  generatedBody?: string
  customSkillRenderer?: boolean
  markContent?: boolean
  groupStrategy?: 'divider' | 'consecutive'
}>()
const lastEvent = ref('')
const generateBody: BubbleProps['contentResolver'] = (message) =>
  message.role === 'assistant' && !message.tool_calls?.length ? props.generatedBody : message.content
const contentRendererMatches: BubbleContentRendererMatch[] = [
  {
    find: (message) => Boolean(props.customSkillRenderer && !message.reasoning_content && message.tool_calls?.length),
    renderer: TestContentRenderer,
  },
  {
    find: (message, part, index) =>
      (props.customContentIndex === undefined ? !message.tool_calls?.length : index === props.customContentIndex) &&
      part.type === 'text' &&
      part.text === props.customBody,
    renderer: TestContentRenderer,
  },
]
const contentAttributes: BubbleProviderProps['contentAttributes'] = (message, _, index) => ({
  'data-source-message': message.id,
  'data-source-content': index,
})
</script>

<template>
  <div>
    <tr-bubble-provider
      :store="store"
      :content-renderer-matches="customBody || customSkillRenderer ? contentRendererMatches : undefined"
      :content-attributes="markContent ? contentAttributes : undefined"
    >
      <tr-bubble-list
        :messages="messages"
        :group-strategy="groupStrategy"
        :content-resolver="generatedBody ? generateBody : undefined"
        @bubble-event="lastEvent = JSON.stringify($event)"
      />
    </tr-bubble-provider>
    <output v-if="lastEvent" data-testid="last-event">{{ lastEvent }}</output>
  </div>
</template>
