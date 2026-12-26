<script setup lang="ts">
import { Bubble, BubbleProvider, BubbleRenderers } from '@opentiny/tiny-robot'
import { ref } from 'vue'

const ready = ref(false)
const expanded = ref(true)
const reply = {
  reasoning_content: 'Compare routes',
  content: [
    { type: 'text', text: 'By train' },
    {
      type: 'image_url',
      text: 'Rail map',
      image_url: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>',
    },
    { type: 'ask_user', id: 'train', questions: [{ id: 'station', question: 'Which station?' }] },
  ],
}
const toolCalls = ['flights', 'trains'].map((id) => ({
  id,
  type: 'function',
  function: { name: id, arguments: '{}' },
}))
</script>

<template>
  <main>
    <BubbleProvider :fallback-content-renderer="BubbleRenderers.Text">
      <BubbleRenderers.Box>
        <BubbleRenderers.Loading v-if="!ready" :message="reply" :content-index="0" />
        <template v-else>
          <BubbleRenderers.Reasoning :message="reply" :content-index="0" />
          <BubbleRenderers.Image :message="reply" :content-index="1" />
          <BubbleRenderers.AskUser :message="reply" :content-index="2" />
        </template>
      </BubbleRenderers.Box>
    </BubbleProvider>
    <button @click="ready = true">Show itinerary</button>
    <BubbleProvider
      :content-renderer-matches="[
        { find: (message) => message.role === 'result', renderer: BubbleRenderers.ToolRole },
        { find: (message) => !!message.tool_calls, renderer: BubbleRenderers.Tools },
      ]"
    >
      <Bubble data-testid="early-result" role="result" tool_call_id="trains" content='{"duration":"2 hours"}' />
      <template v-if="ready">
        <Bubble
          data-testid="all-routes"
          role="assistant"
          :tool_calls="toolCalls"
          :state="{ toolCall: { trains: { open: true } } }"
          content="Available routes"
        />
        <section data-testid="selected-route">
          <BubbleRenderers.Tool
            :message="{ tool_calls: toolCalls, state: { toolCall: { trains: { open: expanded } } } }"
            :content-index="0"
            :tool-call-index="1"
          />
        </section>
        <button @click="expanded = !expanded">Toggle selected details</button>
      </template>
    </BubbleProvider>
  </main>
</template>
