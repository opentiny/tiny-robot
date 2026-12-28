<script setup lang="ts">
import { orderBubbleRendererMatches } from '@opentiny/tiny-robot-core/bubble'
import { computed } from 'vue'
import {
  setupBubbleBoxRenderer,
  setupBubbleContentRenderer,
  setupBubbleErrorRenderer,
  setupBubbleStore,
} from './composables'
import type { BubbleProviderProps } from './index.type'
import { defaultBoxRendererMatches, defaultContentRendererMatches } from './renderers/defaultRenderers'

const props = defineProps<BubbleProviderProps>()

setupBubbleStore(props.store)

const boxRendererMatches = computed(() =>
  orderBubbleRendererMatches(props.boxRendererMatches, defaultBoxRendererMatches),
)
const contentRendererMatches = computed(() =>
  orderBubbleRendererMatches(props.contentRendererMatches, defaultContentRendererMatches),
)

const errorRenderer = computed(() => props.errorRenderer)

setupBubbleBoxRenderer({
  boxRendererMatches,
  boxAttributes: () => props.boxAttributes,
  fallbackBoxRenderer: () => props.fallbackBoxRenderer,
})
setupBubbleContentRenderer({
  contentRendererMatches,
  contentAttributes: () => props.contentAttributes,
  fallbackContentRenderer: () => props.fallbackContentRenderer,
})
setupBubbleErrorRenderer(errorRenderer)
</script>

<template>
  <slot></slot>
</template>
