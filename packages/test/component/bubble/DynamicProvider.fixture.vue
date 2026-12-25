<script setup lang="ts">
import { Bubble, BubbleProvider, BubbleRenderers } from '@opentiny/tiny-robot'
import { ref } from 'vue'
import TestContentRenderer from './TestContentRenderer.vue'
import TestBoxRenderer from './TestBoxRenderer.vue'
import TestErrorRenderer from './TestErrorRenderer.vue'
import SecondaryContentRenderer from './SecondaryContentRenderer.vue'
import FallbackBoxRenderer from './FallbackBoxRenderer.vue'
import FallbackContentRenderer from './FallbackContentRenderer.vue'

const nested = ref(true)
const alternate = ref(false)
const matched = ref(true)
const local = ref(true)
const fallback = ref(true)
const message = { role: 'assistant', content: 'Details', state: { error: { message: 'Failed' } } }
</script>

<template>
  <main>
    <button @click="alternate = !alternate">Replace renderers</button>
    <button @click="nested = !nested">Toggle provider</button>
    <button @click="matched = false">Clear matches</button>
    <button @click="local = false">Clear local fallback</button>
    <button @click="fallback = false">Clear provider fallback</button>
    <BubbleProvider :fallback-content-renderer="SecondaryContentRenderer">
      <Bubble data-testid="sibling" v-bind="message" />
      <section data-testid="target">
        <BubbleProvider
          v-if="nested"
          :content-renderer-matches="
            matched
              ? [
                  {
                    find: () => true,
                    renderer: alternate ? SecondaryContentRenderer : TestContentRenderer,
                    attributes: { 'data-owner': 'match' },
                  },
                ]
              : []
          "
          :content-attributes="{ 'data-owner': 'provider', 'data-version': alternate ? 'new' : 'old' }"
          :box-renderer-matches="
            matched ? [{ find: () => true, renderer: alternate ? FallbackBoxRenderer : TestBoxRenderer }] : []
          "
          :fallback-box-renderer="fallback ? FallbackBoxRenderer : undefined"
          :error-renderer="alternate ? BubbleRenderers.Error : TestErrorRenderer"
          :fallback-content-renderer="fallback ? SecondaryContentRenderer : undefined"
        >
          <Bubble
            v-bind="message"
            :fallback-box-renderer="local ? TestBoxRenderer : undefined"
            :fallback-content-renderer="local ? FallbackContentRenderer : undefined"
          />
        </BubbleProvider>
        <Bubble v-else v-bind="message" />
      </section>
    </BubbleProvider>
  </main>
</template>
