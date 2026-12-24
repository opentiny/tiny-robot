<script setup lang="ts">
import { BubbleList, type BubbleMessage } from '@opentiny/tiny-robot'
import { ref } from 'vue'

const messages = ref<BubbleMessage[]>(
  ['North', 'South'].map((id) => ({
    id,
    role: 'assistant',
    content: [
      {
        type: 'ask_user',
        id: 'trip-' + id,
        heading: id,
        questions: [
          { id: 'city', question: 'City?' },
          { id: 'date', question: 'Date?' },
        ],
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
    <BubbleList :messages="messages" @state-change="writeBack" @bubble-event="lastEvent = $event" />
    <output data-testid="trip-event">{{ JSON.stringify(lastEvent) }}</output>
  </main>
</template>
