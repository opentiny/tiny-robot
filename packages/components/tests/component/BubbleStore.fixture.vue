<script setup lang="ts">
import { defineComponent, h, markRaw, type PropType } from 'vue'
import { Bubble, BubbleProvider } from '../../src/bubble'
import type { BubbleContentRendererProps } from '../../src/bubble/index.type'
import { useBubbleStore } from '../../src/bubble/composables'

const content = [{ type: 'text', text: 'Provider content' }]
const renderer = markRaw(
  defineComponent({
    props: {
      message: { type: Object as PropType<BubbleContentRendererProps['message']>, required: true },
      contentIndex: { type: Number, required: true },
    },
    setup() {
      const store = useBubbleStore<{ label?: string }>()
      return () => h('span', { 'data-testid': 'test-content-renderer', 'data-store-label': store.label || '' })
    },
  }),
)
const contentMatches = [{ find: () => true, renderer, priority: -10 }]
</script>

<template>
  <main>
    <section data-testid="matched-provider">
      <BubbleProvider :content-renderer-matches="contentMatches" :store="{ label: 'provider-store' }">
        <Bubble role="assistant" :content="content" content-render-mode="split" />
      </BubbleProvider>
    </section>
    <section data-testid="nested-provider">
      <BubbleProvider :content-renderer-matches="contentMatches" :store="{ label: 'outer-store' }">
        <BubbleProvider :content-renderer-matches="contentMatches" :store="{ label: 'inner-store' }">
          <Bubble role="assistant" :content="content" />
        </BubbleProvider>
      </BubbleProvider>
    </section>
  </main>
</template>
