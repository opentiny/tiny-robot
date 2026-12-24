<script setup lang="ts">
import { BubbleList, type BubbleMessage } from '@opentiny/tiny-robot'
import { ref } from 'vue'

const props = defineProps<{ ids: 'shared' | 'distinct' | 'generated'; multiStep?: boolean; separateGroups?: boolean }>()
const questions = [{ id: 'city', question: 'City?' }]
if (props.multiStep) questions.push({ id: 'date', question: 'Date?' })

const messages = ref<BubbleMessage[]>(
  ['North', 'South'].map((id) => ({
    id,
    role: 'assistant',
    content: [
      {
        type: 'ask_user',
        id: props.ids === 'distinct' ? 'question-' + id : props.ids === 'shared' ? 'shared' : undefined,
        heading: id,
        questions,
      },
    ],
  })),
)
const lastEvent = ref()
const writeBack = ({ messageIndex, key, value }: { messageIndex: number; key: string; value: unknown }) => {
  const message = messages.value[messageIndex]
  message.state = { ...message.state, [key]: value }
}
</script>

<template>
  <main>
    <button @click="messages.reverse()">Reverse trips</button>
    <button @click="messages[0] = { id: 'West', role: 'assistant', content: 'West' }">Replace first trip</button>
    <BubbleList
      :messages="messages"
      :divider-role="separateGroups ? 'assistant' : 'user'"
      :content-render-mode="separateGroups ? 'split' : 'single'"
      @state-change="writeBack"
      @bubble-event="lastEvent = $event"
    />
    <output data-testid="trip-event">{{ JSON.stringify(lastEvent) }}</output>
  </main>
</template>
