<script setup lang="ts">
import { computed, defineComponent, h, ref, type PropType } from 'vue'
import type { BubbleContentRendererProps } from '@opentiny/tiny-robot'
import ChatMessages from '../../../chat/src/ui/messages/ChatMessages.vue'
import { resolveChatUIOptions } from '../../../chat/src/ui/resolveOptions'
import type { ChatMessageItem } from '../../../chat/src/types'

const error = { message: 'Request failed' }
const messages = ref<ChatMessageItem[]>([
  { id: 'assistant-error', role: 'assistant', content: '', state: { error } },
  { id: 'user-1', role: 'user', content: 'Question', metadata: { source: 'fixture' } },
  { id: 'assistant-1', role: 'assistant', content: 'Finished answer' },
  { id: 'user-2', role: 'user', content: 'Follow-up' },
  { id: 'assistant-2', role: 'assistant', content: 'Streaming' },
])

/** Stands in for renderers that derive expensive output, such as parsed Markdown, from the message. */
const DerivedRenderer = defineComponent({
  props: {
    message: { type: Object as PropType<BubbleContentRendererProps['message']>, required: true },
    contentIndex: { type: Number, required: true },
  },
  setup(props) {
    let count = 0
    const derived = computed(() => {
      count++
      return { text: String(props.message.content), count }
    })
    return () => h('span', { 'data-message': props.message.id, 'data-count': derived.value.count }, derived.value.text)
  },
})
const options = resolveChatUIOptions({
  bubble: {
    bubbleProvider: {
      contentRendererMatches: [{ find: (message) => !message.state?.error, renderer: DerivedRenderer, priority: -100 }],
    },
  },
})
const append = () => {
  messages.value[4]!.content += '.'
}
const editHistory = () => {
  messages.value[2]!.content = 'Edited answer'
}
/** Hosts may update data they own and then submit new message objects that still share it. */
const resubmitWithUpdatedError = () => {
  error.message = 'Request timed out'
  messages.value = messages.value.map((message) => ({ ...message }))
}
</script>

<template>
  <div>
    <button type="button" data-testid="append" @click="append">Append</button>
    <button type="button" data-testid="edit-history" @click="editHistory">Edit history</button>
    <button type="button" data-testid="resubmit" @click="resubmitWithUpdatedError">Resubmit</button>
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
    />
  </div>
</template>
