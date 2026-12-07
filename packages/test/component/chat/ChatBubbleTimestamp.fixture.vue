<script setup lang="ts">
import { computed } from 'vue'
import {
  TrChatUI,
  type ChatBubbleActionsOptions,
  type ChatMessageItem,
  type ChatUIOptions,
} from '@opentiny/tiny-robot-chat'

const props = defineProps<{
  message: ChatMessageItem
  actions: false | ChatBubbleActionsOptions
  customFormat?: boolean
  throwFormat?: boolean
  historical?: boolean
}>()
const options = computed<ChatUIOptions>(() => ({
  header: false,
  welcome: false,
  prompts: false,
  sender: false,
  layout: { leftAside: false },
  bubble: {
    actions: props.actions && {
      ...props.actions,
      ...((props.customFormat || props.throwFormat) && {
        timestamp: {
          format: (timestamp, { message }) => {
            if (props.throwFormat) throw new Error('formatter failed')
            return `${message.id}: ${timestamp}`
          },
        },
      }),
    },
  },
}))
const messages = computed<ChatMessageItem[]>(() => [
  props.message,
  ...(props.historical ? [{ id: 'next-user', role: 'user', content: 'Next question' }] : []),
])
</script>

<template>
  <div style="padding: 32px">
    <TrChatUI :data="{ bubble: { messages } }" :ui="options" :is-empty="false">
      <template #bubble-action="{ item }">
        <button type="button" :data-action="item.id">{{ item.id }}</button>
      </template>
    </TrChatUI>
  </div>
</template>
