<script setup lang="ts">
import { BUBBLE_PART_OPTIONS_KEY } from './constants'
import { computed, provide } from 'vue'
import {
  setupBubbleBoxRenderer,
  setupBubbleContentRenderer,
  setupBubbleErrorRenderer,
  setupBubbleStore,
} from './composables'
import type { BubbleProviderProps } from './index.type'
import {
  defaultBoxRendererMatches,
  defaultContentRendererMatches,
  defaultFallbackBoxRenderer,
  defaultFallbackContentRenderer,
} from './renderers/defaultRenderers'

const props = defineProps<BubbleProviderProps>()

setupBubbleStore(props.store)
provide(BUBBLE_PART_OPTIONS_KEY, props)

const boxRendererMatches = computed(() => {
  return (props.boxRendererMatches || [])
    .concat(defaultBoxRendererMatches)
    .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0))
})

const contentRendererMatches = computed(() => {
  return (props.contentRendererMatches || [])
    .concat(defaultContentRendererMatches)
    .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0))
})

const fallbackBoxRenderer = computed(() => {
  return props.fallbackBoxRenderer || defaultFallbackBoxRenderer
})

const fallbackContentRenderer = computed(() => {
  return props.fallbackContentRenderer || defaultFallbackContentRenderer
})

const errorRenderer = computed(() => props.errorRenderer)

setupBubbleBoxRenderer({
  boxRendererMatches,
  boxAttributes: () => props.boxAttributes,
  fallbackBoxRenderer,
})
setupBubbleContentRenderer({
  contentRendererMatches,
  contentAttributes: () => props.contentAttributes,
  fallbackContentRenderer,
})
setupBubbleErrorRenderer(errorRenderer)
</script>

<template>
  <slot></slot>
</template>
