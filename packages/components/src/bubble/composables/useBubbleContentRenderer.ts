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
import {
  defaultContentRendererMatches,
  defaultFallbackContentRenderer,
  Reasoning,
  Tools,
} from '../renderers/defaultRenderers'
import { useContentResolver } from './useContentResolver'

export function setupBubbleContentRenderer(renderers: {
  contentRendererMatches?: MaybeRefOrGetter<Array<BubbleContentRendererMatch>>
  contentAttributes?: MaybeRefOrGetter<BubbleContentAttributesConfig | undefined>
  fallbackContentRenderer?: MaybeRefOrGetter<Component>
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

export function useBubbleContentRenderer(message: MaybeRefOrGetter<BubbleMessage>, contentIndex: number) {
  return useContentRenderer(message, contentIndex, false)
}

/** 新路径已分离思考和调用，渲染正文时跳过递归组合它们的内置渲染器。 */
export function useContentRenderer(
  message: MaybeRefOrGetter<BubbleMessage>,
  contentIndex: number,
  leaf: boolean,
): ComputedRef<{
  renderer: Component
  attributes?: BubbleAttributes
}> {
  const contentRendererMatches = inject(BUBBLE_CONTENT_RENDERER_MATCHES_KEY, defaultContentRendererMatches)
  const contentAttributes = inject(BUBBLE_CONTENT_ATTRIBUTES_KEY, undefined)
  const fallbackContentRenderer = inject(BUBBLE_CONTENT_FALLBACK_RENDERER_KEY, undefined)
  const propFallbackContentRenderer = inject(BUBBLE_CONTENT_PROP_FALLBACK_RENDERER_KEY, undefined)
  const contentResolver = useContentResolver()

  return computed(() => {
    const msg = toValue(message)
    const resolvedContent = contentResolver(msg)
    const content = Array.isArray(resolvedContent)
      ? (resolvedContent.at(contentIndex ?? 0) ?? { type: 'text', text: '' })
      : { type: 'text', text: resolvedContent || '' }
    const resolvedProviderAttributes = (() => {
      const attrs = toValue(contentAttributes)
      if (!attrs) {
        return undefined
      }
      return typeof attrs === 'function' ? attrs(msg, content, contentIndex) : attrs
    })()
    const match = toValue(contentRendererMatches).find(
      (match) =>
        (!leaf || (match.renderer !== Reasoning && match.renderer !== Tools)) &&
        match.find(msg, content, contentIndex, { resolvedMessageContent: resolvedContent }),
    )
    if (match) {
      return {
        renderer: match.renderer,
        attributes: {
          ...resolvedProviderAttributes,
          ...match.attributes,
        },
      }
    }

    // Priority: prop-level > provider-level > default
    return {
      renderer:
        toValue(propFallbackContentRenderer) || toValue(fallbackContentRenderer) || defaultFallbackContentRenderer,
      attributes: resolvedProviderAttributes,
    }
  })
}

// 每条多项加载消息独立收集实际命中 Loading 的索引，按内容顺序选取第一个。
export function createLoadingGroup() {
  const indexes = shallowReactive(new Set<number>())
  const first = computed(() => {
    let min = Infinity
    for (const index of indexes) min = Math.min(min, index)
    return min
  })
  return { indexes, first }
}
