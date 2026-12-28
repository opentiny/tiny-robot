import { assertBubbleBoxMessageCount, resolveBubbleBoxRenderer } from '@opentiny/tiny-robot-core/bubble'
import type { Component, ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, inject, provide, toValue } from 'vue'
import {
  BUBBLE_BOX_ATTRIBUTES_KEY,
  BUBBLE_BOX_FALLBACK_RENDERER_KEY,
  BUBBLE_BOX_PROP_FALLBACK_RENDERER_KEY,
  BUBBLE_BOX_RENDERER_MATCHES_KEY,
} from '../constants'
import type { BubbleAttributes, BubbleBoxAttributesConfig, BubbleBoxRendererMatch, BubbleMessage } from '../index.type'
import { defaultBoxRendererMatches, defaultFallbackBoxRenderer } from '../renderers/defaultRenderers'
import { useContentResolver } from './useContentResolver'

export function setupBubbleBoxRenderer(renderers: {
  boxRendererMatches?: MaybeRefOrGetter<Array<BubbleBoxRendererMatch>>
  boxAttributes?: MaybeRefOrGetter<BubbleBoxAttributesConfig | undefined>
  fallbackBoxRenderer?: MaybeRefOrGetter<Component | undefined>
}): void {
  const { boxRendererMatches, boxAttributes, fallbackBoxRenderer } = renderers
  if (boxRendererMatches) {
    provide(BUBBLE_BOX_RENDERER_MATCHES_KEY, boxRendererMatches)
  }
  if (boxAttributes) {
    provide(BUBBLE_BOX_ATTRIBUTES_KEY, boxAttributes)
  }
  if (fallbackBoxRenderer) {
    provide(BUBBLE_BOX_FALLBACK_RENDERER_KEY, fallbackBoxRenderer)
  }
}

/**
 * Setup prop-level fallback box renderer
 * Used in Bubble component to provide prop-level configuration that won't override parent provider
 */
export function setupBubblePropBoxRenderer(renderers: {
  fallbackBoxRenderer?: MaybeRefOrGetter<Component | undefined>
}): void {
  const { fallbackBoxRenderer } = renderers
  if (fallbackBoxRenderer) {
    provide(BUBBLE_BOX_PROP_FALLBACK_RENDERER_KEY, fallbackBoxRenderer)
  }
}

export function useBubbleBoxRenderer(
  messages: MaybeRefOrGetter<BubbleMessage[]>,
  contentIndex?: number,
): ComputedRef<{
  renderer: Component
  attributes?: BubbleAttributes
}> {
  const boxRendererMatches = inject(BUBBLE_BOX_RENDERER_MATCHES_KEY, defaultBoxRendererMatches)
  const boxAttributes = inject(BUBBLE_BOX_ATTRIBUTES_KEY, undefined)
  const fallbackBoxRenderer = inject(BUBBLE_BOX_FALLBACK_RENDERER_KEY, undefined)
  const propFallbackBoxRenderer = inject(BUBBLE_BOX_PROP_FALLBACK_RENDERER_KEY, undefined)
  const contentResolver = useContentResolver()

  // 保留公开组合式函数在 setup 阶段同步报错的行为。
  if (typeof contentIndex === 'number') assertBubbleBoxMessageCount(toValue(messages).length, contentIndex)

  return computed(() =>
    resolveBubbleBoxRenderer(toValue(messages), contentIndex, {
      resolveContent: contentResolver,
      matches: toValue(boxRendererMatches),
      attributes: toValue(boxAttributes),
      get propFallback() {
        return toValue(propFallbackBoxRenderer) || undefined
      },
      get providerFallback() {
        return toValue(fallbackBoxRenderer) || undefined
      },
      defaultFallback: defaultFallbackBoxRenderer,
    }),
  )
}
