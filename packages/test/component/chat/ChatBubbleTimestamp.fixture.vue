<script setup lang="ts">
import { computed, ref } from 'vue'
import ChatMessages from '../../../chat/src/ui/messages/ChatMessages.vue'
import { resolveChatUIOptions } from '../../../chat/src/ui/resolveOptions'
import type { ChatBubbleActionsOptions, ChatMessageItem } from '../../../chat/src/types'

const props = defineProps<{
  message: ChatMessageItem
  actions: false | ChatBubbleActionsOptions
  customFormat?: boolean
  throwFormat?: boolean
  appendable?: boolean
}>()
const options = computed(() =>
  resolveChatUIOptions({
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
  }),
)
const historical = ref(false)
const messages = computed<ChatMessageItem[]>(() => [
  props.message,
  ...(historical.value ? [{ id: 'next-user', role: 'user', content: 'Next question' }] : []),
])
</script>

<template>
  <div style="padding: 32px">
    <ChatMessages
      :messages="messages"
      :scroll-target="null"
      :options="options.bubble"
      :welcome="false"
      :prompts="false"
      :labels="options.labels"
      :is-empty="false"
      :center-empty-state="false"
      :center-welcome-composer="false"
    >
      <template #bubble-action="{ item }">
        <button type="button" :data-action="item.id">{{ item.id }}</button>
      </template>
    </ChatMessages>
    <button v-if="appendable && !historical" type="button" @click="historical = true">Append question</button>
  </div>
</template>
