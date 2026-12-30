import { resolveBubbleContentRenderer, firstBubbleLoadingIndex } from '@opentiny/tiny-robot-core/bubble'
import type { Component, ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, inject, provide, shallowReactive, toValue } from 'vue'
import {
  BUBBLE_CONTENT_ATTRIBUTES_KEY,
  BUBBLE_CONTENT_FALLBACK_RENDERER_KEY,
  BUBBLE_CONTENT_PROP_FALLBACK_RENDERER_KEY,
  BUBBLE_CONTENT_RENDERER_MATCHES_KEY,
} from '../constants'
import type {
  BubbleAttributes,
  BubbleContentAttributesConfig,
  BubbleContentRendererMatch,
  BubbleMessage,
} from '../index.type'
import { defaultContentRendererMatches, defaultFallbackContentRenderer } from '../renderers/defaultRenderers'
import { useContentResolver } from './useContentResolver'

export function setupBubbleContentRenderer(renderers: {
  contentRendererMatches?: MaybeRefOrGetter<Array<BubbleContentRendererMatch>>
  contentAttributes?: MaybeRefOrGetter<BubbleContentAttributesConfig | undefined>
  fallbackContentRenderer?: MaybeRefOrGetter<Component | undefined>
}): void {
  const { contentRendererMatches, contentAttributes, fallbackContentRenderer } = renderers
  if (contentRendererMatches) {
    provide(BUBBLE_CONTENT_RENDERER_MATCHES_KEY, contentRendererMatches)
  }
  if (contentAttributes) {
    provide(BUBBLE_CONTENT_ATTRIBUTES_KEY, contentAttributes)
  }
  if (fallbackContentRenderer) {
    provide(BUBBLE_CONTENT_FALLBACK_RENDERER_KEY, fallbackContentRenderer)
  }
}

/**
 * Setup prop-level fallback content renderer
 * Used in Bubble component to provide prop-level configuration that won't override parent provider
 */
export function setupBubblePropContentRenderer(renderers: {
  fallbackContentRenderer?: MaybeRefOrGetter<Component | undefined>
}): void {
  const { fallbackContentRenderer } = renderers
  if (fallbackContentRenderer) {
    provide(BUBBLE_CONTENT_PROP_FALLBACK_RENDERER_KEY, fallbackContentRenderer)
  }
}

export function useBubbleContentRenderer(
  message: MaybeRefOrGetter<BubbleMessage>,
  contentIndex: number,
): ComputedRef<{
  renderer: Component
  attributes?: BubbleAttributes
}> {
  const contentRendererMatches = inject(BUBBLE_CONTENT_RENDERER_MATCHES_KEY, defaultContentRendererMatches)
  const contentAttributes = inject(BUBBLE_CONTENT_ATTRIBUTES_KEY, undefined)
  const fallbackContentRenderer = inject(BUBBLE_CONTENT_FALLBACK_RENDERER_KEY, undefined)
  const propFallbackContentRenderer = inject(BUBBLE_CONTENT_PROP_FALLBACK_RENDERER_KEY, undefined)
  const contentResolver = useContentResolver()

  return computed(() =>
    resolveBubbleContentRenderer(toValue(message), contentIndex, {
      resolveContent: contentResolver,
      matches: toValue(contentRendererMatches),
      attributes: toValue(contentAttributes),
      get propFallback() {
        return toValue(propFallbackContentRenderer) || undefined
      },
      get providerFallback() {
        return toValue(fallbackContentRenderer) || undefined
      },
      defaultFallback: defaultFallbackContentRenderer,
    }),
  )
}

// 每条多项加载消息独立收集实际命中 Loading 的索引，按内容顺序选取第一个。
export function createLoadingGroup() {
  const indexes = shallowReactive(new Set<number>())
  const first = computed(() => firstBubbleLoadingIndex(indexes))
  return { indexes, first }
}
