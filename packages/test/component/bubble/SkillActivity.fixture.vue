<script setup lang="ts">
import {
  TrBubbleList,
  TrBubbleProvider,
  type BubbleContentRendererMatch,
  type BubbleListProps,
  type BubbleMessage,
  type BubbleProps,
  type BubbleProviderProps,
} from '@opentiny/tiny-robot'
import { ref } from 'vue'
import TestContentRenderer from './TestContentRenderer.vue'

interface FixtureProps {
  messages: BubbleMessage[]
  providerOptions?: Pick<BubbleProviderProps, 'skillCard'>
  store?: BubbleProviderProps['store']
  customBody?: string
  customResultAfterReasoning?: boolean
  customContentIndex?: number
  generatedBody?: string
  customSkillRenderer?: boolean
  markContent?: boolean
  groupStrategy?: 'divider' | 'consecutive'
  redactGroupedResults?: boolean
}

const props = withDefaults(defineProps<FixtureProps>(), { providerOptions: () => ({ skillCard: true }) })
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
      (!props.customResultAfterReasoning || (message.role === 'tool' && !message.reasoning_content)) &&
      (props.customContentIndex === undefined ? !message.tool_calls?.length : index === props.customContentIndex) &&
      part.type === 'text' &&
      part.text === props.customBody,
    renderer: TestContentRenderer,
  },
]
const groupWithRedactedResults: Exclude<NonNullable<BubbleListProps['groupStrategy']>, string> = (messages) =>
  messages.map((message, index) => ({
    role: message.role ?? 'assistant',
    messages: [{ ...message, content: message.role === 'tool' ? '{"error":"file_not_found"}' : message.content }],
    messageIndexes: [index],
  }))
const contentAttributes: BubbleProviderProps['contentAttributes'] = (message, _, index) => ({
  'data-source-message': message.id,
  'data-source-content': index,
})
</script>

<template>
  <div>
    <tr-bubble-provider
      v-bind="providerOptions"
      :store="store"
      :content-renderer-matches="customBody || customSkillRenderer ? contentRendererMatches : undefined"
      :content-attributes="markContent ? contentAttributes : undefined"
    >
      <tr-bubble-list
        :messages="messages"
        :group-strategy="redactGroupedResults ? groupWithRedactedResults : groupStrategy"
        :content-resolver="generatedBody ? generateBody : undefined"
        @bubble-event="lastEvent = JSON.stringify($event)"
      />
    </tr-bubble-provider>
    <output v-if="lastEvent" data-testid="last-event">{{ lastEvent }}</output>
  </div>
</template>
