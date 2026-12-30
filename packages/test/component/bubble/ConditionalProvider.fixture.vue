<script setup lang="ts">
import { Bubble, BubbleProvider, BubbleRenderers } from '@opentiny/tiny-robot'
import { ref, type Component } from 'vue'
import FallbackBoxRenderer from './FallbackBoxRenderer.vue'
import FallbackContentRenderer from './FallbackContentRenderer.vue'
import TestBoxRenderer from './TestBoxRenderer.vue'
import TestContentRenderer from './TestContentRenderer.vue'

const local = ref(false)
const provider = ref(true)
const state: { error?: string } = {}
const showError = ref(false)
const content = [
  { type: 'text', text: 'One' },
  { type: 'text', text: 'Two' },
]

// JavaScript 调用方可以用 && 条件绑定组件。
function fallbacks(enabled: boolean, box: Component, content: Component): Record<string, unknown> {
  return { fallbackBoxRenderer: enabled && box, fallbackContentRenderer: enabled && content }
}

function fail() {
  state.error = 'Timeout'
  showError.value = true
}
</script>

<template>
  <main>
    <button @click="local = !local">Toggle local</button>
    <button @click="provider = false">Disable provider fallback</button>
    <button @click="fail">Show error</button>
    <BubbleProvider v-bind="fallbacks(provider, FallbackBoxRenderer, FallbackContentRenderer)">
      <Bubble
        data-testid="conditional"
        content="Details"
        v-bind="fallbacks(local, TestBoxRenderer, TestContentRenderer)"
      />
    </BubbleProvider>
    <BubbleProvider :error-renderer="showError ? BubbleRenderers.Error : null">
      <Bubble data-testid="single" :content="content" :state="state" />
      <Bubble data-testid="split" :content="content" :state="state" content-render-mode="split" />
    </BubbleProvider>
  </main>
</template>
