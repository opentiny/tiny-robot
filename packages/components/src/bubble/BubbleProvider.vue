<script setup lang="ts">
import { computed, provide } from 'vue'
import {
  setupBubbleBoxRenderer,
  setupBubbleContentRenderer,
  setupBubbleErrorRenderer,
  setupBubbleStore,
} from './composables'
import { BUBBLE_SKILL_CARD_KEY } from './constants'
import type { BubbleProviderProps } from './index.type'
import {
  defaultBoxRendererMatches,
  defaultContentRendererMatches,
  defaultFallbackBoxRenderer,
  defaultFallbackContentRenderer,
} from './renderers/defaultRenderers'

const props = defineProps<BubbleProviderProps>()

setupBubbleStore(props.store)
provide(BUBBLE_SKILL_CARD_KEY, () => props.skillCard === true)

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
