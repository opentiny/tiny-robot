<script setup lang="ts">
import { computed, defineComponent, h, reactive, ref, type PropType } from 'vue'
import type { BubbleContentRendererProps } from '@opentiny/tiny-robot'
import ChatMessages from '../../../chat/src/ui/messages/ChatMessages.vue'
import { resolveChatUIOptions } from '../../../chat/src/ui/resolveOptions'
import type { ChatMessageItem } from '../../../chat/src/types'

const error = { message: 'Request failed' }
/** The accessor only works through the reactive proxy, which unwraps `title`. */
const accessorMetadata = reactive({
  get summary(): string {
    return (this.title as unknown as string).toUpperCase()
  },
  title: ref('ready'),
})
const messages = ref<ChatMessageItem[]>([
  { id: 'assistant-accessor', role: 'assistant', content: 'Accessor answer', metadata: accessorMetadata },
  { id: 'assistant-loading', role: 'assistant', content: 'Loaded answer', state: {}, loading: true },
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
      contentRendererMatches: [
        { find: (message) => !message.loading && !message.state?.error, renderer: DerivedRenderer, priority: -100 },
      ],
    },
  },
})
const getMessage = (id: string) => messages.value.find((message) => message.id === id)!
const append = () => {
  getMessage('assistant-2').content += '.'
}
const editHistory = () => {
  getMessage('assistant-1').content = 'Edited answer'
}
const moveLoadingIntoState = () => {
  const message = getMessage('assistant-loading')
  message.state!.loading = true
  delete message.loading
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
    <button type="button" data-testid="move-loading" @click="moveLoadingIntoState">Move loading</button>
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
