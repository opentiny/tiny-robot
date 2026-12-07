<script setup lang="ts">
import { defineComponent, h, markRaw, type PropType } from 'vue'
import type { BubbleMessage } from '@opentiny/tiny-robot'
import { TrChatUI, type ChatMessageItem, type ChatUIOptions } from '@opentiny/tiny-robot-chat'

const baseUI: ChatUIOptions = { welcome: false, prompts: false, sender: false, layout: { leftAside: false } }
const messages: ChatMessageItem[] = [
  {
    id: 'chat-error-message',
    role: 'assistant',
    content: 'Partial chat response',
    state: { error: { message: 'Chat provider failed' } },
  },
]

const CustomErrorRenderer = markRaw(
  defineComponent({
    props: {
      message: {
        type: Object as PropType<BubbleMessage>,
        required: true,
      },
    },
    setup(props) {
      return () =>
        h(
          'div',
          { 'data-testid': 'custom-chat-error' },
          String((props.message.state?.error as { message?: unknown })?.message ?? ''),
        )
    },
  }),
)

const customRendererOptions = {
  bubbleProvider: {
    errorRenderer: CustomErrorRenderer,
  },
}

const disabledRendererOptions = {
  bubbleProvider: {
    errorRenderer: null,
  },
}
</script>

<template>
  <main>
    <section data-testid="default-chat-messages">
      <TrChatUI :data="{ bubble: { messages } }" :ui="baseUI" :is-empty="false" />
    </section>

    <section data-testid="custom-chat-messages">
      <TrChatUI :data="{ bubble: { messages } }" :ui="{ ...baseUI, bubble: customRendererOptions }" :is-empty="false" />
    </section>

    <section data-testid="disabled-chat-messages">
      <TrChatUI
        :data="{ bubble: { messages } }"
        :ui="{ ...baseUI, bubble: disabledRendererOptions }"
        :is-empty="false"
      />
    </section>
  </main>
</template>
