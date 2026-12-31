<script setup lang="ts">
import { h, ref } from 'vue'
import { TrBubbleList, TrBubbleProvider } from '@opentiny/tiny-robot'
import type {
  BubbleMessage,
  BubblePartRendererMatch,
  BubbleStepCollapseOptions,
  BubbleContentRendererMatch,
} from '@opentiny/tiny-robot'

const props = defineProps<{ messages: BubbleMessage[]; collapse?: boolean; policy?: boolean; compact?: boolean }>()
const options: BubbleStepCollapseOptions = {
  shouldCollapse(part, { isCompleted }) {
    if (part.type === 'tool_call' && part.toolCall.function.name === 'agent') return isCompleted
    if (part.type === 'reasoning') return !!props.compact
    return true
  },
}
const legacy: BubbleContentRendererMatch[] = [
  {
    find: (message) => message.name === 'report',
    renderer: ({ message }) => h('article', String(message.content)),
  },
]
const lastEvent = ref()

const renderers: BubblePartRendererMatch[] = [
  {
    find: (part) => part.type === 'tool_call',
    renderer: ({ part }) =>
      part.type === 'tool_call'
        ? h('output', [part.parent.id, part.toolCallIndex, part.toolCall.function.name, part.result?.content].join('/'))
        : null,
  },
]
</script>
<template>
  <TrBubbleProvider
    :content-renderer-matches="policy ? legacy : undefined"
    :part-renderer-matches="collapse ? undefined : renderers"
    :collapse-intermediate-steps="policy ? options : collapse"
  >
    <TrBubbleList :messages="messages" @bubble-event="lastEvent = $event" />
    <output data-testid="event" v-if="lastEvent">{{ JSON.stringify(lastEvent) }}</output>
  </TrBubbleProvider>
</template>
