<script setup lang="ts">
import {
  Bubble,
  BubbleList,
  BubbleProvider,
  BubbleRenderers,
  type BubbleMessage,
  type BubbleProps,
} from '@opentiny/tiny-robot'
import { ref } from 'vue'

defineProps<{ scene: 'image' | 'tools' | 'markdown' | 'reasoning' | 'multipart'; message?: BubbleProps }>()
const image = ref<string | { url: string }>('/missing-chart.svg')
const markdown = ref('**Draft**')
const calls: BubbleMessage = {
  role: 'assistant',
  content: 'Summary',
  reasoning_content: 'Compare forecasts',
  tool_calls: ['north', 'south'].map((id) => ({ id, type: 'function', function: { name: id, arguments: '{}' } })),
  state: { toolCall: { north: { open: true, status: 'success' }, south: { open: true, status: 'success' } } },
}
const results = ref<BubbleMessage[]>([
  { role: 'tool', tool_call_id: 'south', content: '{"forecast":"sunny"}' },
  { role: 'tool', tool_call_id: 'unknown', content: '{"forecast":"fog"}' },
  { role: 'tool', content: '{"forecast":"wind"}' },
])
const open = ref(true)
const event = ref()
const change = ref()
</script>

<template>
  <main>
    <Bubble v-if="scene === 'multipart'" v-bind="message" />
    <template v-else-if="scene === 'image'">
      <Bubble :content="[{ type: 'image_url', image_url: image, text: 'Sales chart' }]" />
      <button @click="image = { url: '/sales.svg' }">Replace chart</button>
    </template>
    <template v-else-if="scene === 'tools'">
      <BubbleList data-testid="first-list" :messages="[calls, ...results]" />
      <BubbleList
        data-testid="other-list"
        :messages="[calls, { role: 'tool', tool_call_id: 'north', content: JSON.stringify('snow') }]"
      />
      <button
        @click="results.push({ role: 'tool', tool_call_id: 'north', content: JSON.stringify({ forecast: 'rain' }) })"
      >
        Receive north
      </button>
      <button @click="results[0].content = JSON.stringify({ forecast: 'clouds' })">Update south</button>
    </template>
    <template v-else-if="scene === 'markdown'">
      <BubbleProvider :store="{ mdConfig: { html: true } }" :fallback-content-renderer="BubbleRenderers.Markdown">
        <Bubble :content="markdown" />
      </BubbleProvider>
      <button @click="markdown = '## Final\n\n<em>Approved</em><iframe></iframe>'">Update markdown</button>
    </template>
    <template v-else>
      <Bubble
        role="assistant"
        reasoning_content="Analysis details"
        content="Answer"
        :state="{ open }"
        @bubble-event="event = $event"
        @state-change="change = $event"
      />
      <button @click="open = !open">Toggle external state</button>
    </template>
    <output data-testid="change">{{ JSON.stringify(change) }}</output>
    <output data-testid="event">{{ JSON.stringify(event) }}</output>
  </main>
</template>
