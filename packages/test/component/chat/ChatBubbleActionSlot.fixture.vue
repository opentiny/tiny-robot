<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import TrChat from '../../../chat/src/Chat.vue'
import TrChatUI from '../../../chat/src/ChatUI.vue'
import type { ChatBubbleActionSlotProps, ChatRuntime, ChatUIData, ChatUIOptions } from '../../../chat/src/types'

const props = defineProps<{ standalone?: boolean; disabled?: boolean; historical?: boolean; grouped?: boolean }>()
const open = shallowRef(false)
const source = shallowRef('')
function toggleSource({ context, setOpen }: ChatBubbleActionSlotProps) {
  open.value = !open.value
  setOpen(open.value)
  source.value = String(context.message.metadata?.source)
}
const messages = [
  { role: 'assistant', content: 'Answer', metadata: { source: 'Guide' } },
  ...(props.grouped ? [{ content: 'Role omitted' }, { role: 'system', content: 'Hidden' }] : []),
  ...(props.historical ? [{ role: 'user', content: 'Next question' }] : []),
]
const data: ChatUIData = { bubble: { messages } }
const runtime: ChatRuntime = {
  conversations: shallowRef([]),
  activeConversation: shallowRef({ id: 'slot-test', title: 'Slot test', messages, requestState: 'completed' }),
  composer: {},
  actions: {
    send: async () => true,
    clearActiveConversation() {},
    createConversation() {},
    switchConversation() {},
    renameConversation() {},
    deleteConversation() {},
  },
}
const ui = computed<ChatUIOptions>(() => ({
  layout: { leftAside: false, rightAside: false },
  sender: false,
  bubble: {
    bubbleList: props.grouped
      ? {
          fallbackRole: 'system',
          groupStrategy: (items) =>
            items.map((message, index) => ({
              role: message.role || 'assistant',
              messages: [message],
              messageIndexes: [index],
            })),
        }
      : undefined,
    actions: {
      display: props.historical ? 'hover' : 'always',
      assistant: [{ type: 'slot', id: 'source', disabled: props.disabled }],
    },
  },
}))
</script>

<template>
  <main>
    <component :is="standalone ? TrChatUI : TrChat" v-bind="standalone ? { data } : { runtime }" :ui="ui">
      <template #bubble-action="scope">
        <output v-if="grouped">{{ scope.context.message.content }}:{{ scope.context.isLatest }}</output>
        <button v-if="scope.item.id === 'source'" type="button" :disabled="scope.disabled" @click="toggleSource(scope)">
          {{ open ? 'Close source' : 'View source' }}
        </button>
        <p v-if="open" role="status">{{ source }}</p>
      </template>
    </component>
    <button v-if="historical" type="button">Outside actions</button>
  </main>
</template>
