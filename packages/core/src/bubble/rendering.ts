import { createBubbleMessageKeyResolver } from './messageIdentity'
import { getBubbleAskUserIds, isBubbleAskUserContent, resolveBubbleMessageContent } from './content'
import type {
  BubbleAttributes,
  BubbleBoxAttributesConfig,
  BubbleBoxRendererContext,
  BubbleBoxRendererMatch,
  BubbleContent,
  BubbleContentAttributesConfig,
  BubbleContentItem,
  BubbleContentRendererMatch,
  BubbleContentResolver,
  BubbleRenderMessage,
} from './types'

/** 数值越小越先匹配。自定义规则缺省使用 NORMAL。 */
export const BubbleRendererMatchPriority = { LOADING: -1, NORMAL: 0, CONTENT: 10, ROLE: 20 } as const

export function isBubbleToolResultGroup(messages: readonly BubbleRenderMessage[]) {
  return messages.length > 0 && messages.every((message) => message.role === 'tool')
}

export function hasBubbleMessageError(message: BubbleRenderMessage) {
  return message.state?.error != null
}

export function resolveBubbleMessageParts<M extends BubbleRenderMessage>(
  messages: readonly M[],
  mode: BubbleBoxRendererContext['contentRenderMode'],
  resolveContent: BubbleContentResolver<M> = resolveBubbleMessageContent,
) {
  return messages.map((message) => {
    const content = resolveContent(message)
    const count = Array.isArray(content) ? content.length : 0
    return {
      message,
      count: Math.max(1, count),
      split: mode === 'split' && messages.length === 1 && count > 0,
      groupLoading: Boolean(message.loading && count > 1),
    }
  })
}

/** 只比较同一条消息中实际命中内置 Loading 的位置。 */
export function firstBubbleLoadingIndex(indexes: Iterable<number>) {
  let min = Infinity
  for (const index of indexes) min = Math.min(min, index)
  return min
}

export function omitBubbleMessageFields<M extends object, K extends keyof M>(
  message: M,
  fields: readonly K[],
): Omit<M, K> {
  const rest = { ...message }
  for (const field of fields) delete rest[field]
  return rest
}

function resolvedItem(content: BubbleContent | undefined, index: number) {
  return Array.isArray(content) ? content.at(index) : { type: 'text', text: content || '' }
}

export function getBubbleContentItem(content: BubbleContent | undefined, index: number): BubbleContentItem {
  return resolvedItem(content, index) ?? { type: 'text', text: '' }
}

/** 适配层传入渲染器引用或标识，Core 只定义选择条件和顺序。 */
export function createBasicBubbleRendererMatches<B, C>(renderers: {
  Box: B
  Loading: C
  Image: C
}): { box: BubbleBoxRendererMatch<B>[]; content: BubbleContentRendererMatch<C>[] } {
  const { LOADING, NORMAL, CONTENT } = BubbleRendererMatchPriority
  return {
    box: [
      {
        find: (_, item, _index, { contentRenderMode, resolvedMessageContent: content }) =>
          contentRenderMode === 'split'
            ? item?.type === 'image_url'
            : Array.isArray(content) && content.length > 0 && content.every((part) => part?.type === 'image_url'),
        renderer: renderers.Box,
        priority: NORMAL,
        attributes: { 'data-box-type': 'image' },
      },
    ],
    content: [
      { find: (message) => Boolean(message.loading), renderer: renderers.Loading, priority: LOADING },
      { find: (_, item) => item.type === 'image_url', renderer: renderers.Image, priority: CONTENT },
    ],
  }
}

/** 适配层传入渲染器引用或标识，Core 只定义选择条件和顺序。 */
export function createBubbleRendererMatches<B, C>(renderers: {
  Box: B
  Loading: C
  Reasoning: C
  Tools: C
  AskUser: C
  Image: C
  ToolRole: C
}): { box: BubbleBoxRendererMatch<B>[]; content: BubbleContentRendererMatch<C>[] } {
  const { NORMAL, CONTENT, ROLE } = BubbleRendererMatchPriority
  const {
    box,
    content: [loading, image],
  } = createBasicBubbleRendererMatches(renderers)
  return {
    box,
    content: [
      loading,
      {
        find: (message, _item, index) =>
          index === 0 && typeof message.reasoning_content === 'string' && message.reasoning_content.trim() !== '',
        renderer: renderers.Reasoning,
        priority: NORMAL,
      },
      {
        find: (message, _item, index) =>
          index === 0 && Array.isArray(message.tool_calls) && message.tool_calls.length > 0,
        renderer: renderers.Tools,
        priority: NORMAL,
      },
      {
        find: (message, item, _index, context) => {
          if (!isBubbleAskUserContent(item)) return false
          const ids = getBubbleAskUserIds(context?.resolvedMessageContent, message.id)
          return new Set(ids).size === ids.length
        },
        renderer: renderers.AskUser,
        priority: CONTENT,
      },
      image,
      { find: (message) => message.role === 'tool', renderer: renderers.ToolRole, priority: ROLE },
    ],
  }
}

function matchPriority({ priority }: { priority?: number }) {
  // Chat 编辑器用 -Infinity 抢先匹配，只有 NaN 和缺省值回退到普通优先级。
  return typeof priority === 'number' && !Number.isNaN(priority) ? priority : BubbleRendererMatchPriority.NORMAL
}

/** 稳定排序使同优先级的自定义规则先于内置规则。 */
export function orderBubbleRendererMatches<T extends { priority?: number }>(
  custom: readonly T[] | undefined,
  defaults: readonly T[],
) {
  return [...(custom ?? []), ...defaults].sort((a, b) => matchPriority(a) - matchPriority(b))
}

// 直接传入的规则也可以无序。已有命中时，只有更高优先级的规则能替代它。
// Provider 预排序后，首个命中之后的 find 都不会再执行。
function findRendererMatch<T extends { priority?: number }>(matches: readonly T[], accepts: (rule: T) => boolean) {
  let best: T | undefined
  for (const rule of matches) {
    if (best && matchPriority(rule) >= matchPriority(best)) continue
    if (accepts(rule)) best = rule
  }
  return best
}

interface RendererOptions<R, M extends BubbleRenderMessage> {
  resolveContent?: BubbleContentResolver<M>
  propFallback?: R
  providerFallback?: R
  defaultFallback: R
}

function selectRenderer<R, M extends BubbleRenderMessage>(
  options: RendererOptions<R, M>,
  attributes: BubbleAttributes | undefined,
  match?: { renderer: R },
  overrides?: BubbleAttributes,
) {
  if (match) return { renderer: match.renderer, attributes: { ...attributes, ...overrides } }
  return { renderer: options.propFallback ?? options.providerFallback ?? options.defaultFallback, attributes }
}

export function assertBubbleBoxMessageCount(messageCount: number, contentIndex: number | undefined) {
  if (typeof contentIndex === 'number' && messageCount !== 1) {
    throw new Error('[BubbleBoxRenderer] When contentIndex is a number, messages array length must be 1')
  }
}

interface BoxRendererOptions<R, M extends BubbleRenderMessage> extends RendererOptions<R, M> {
  matches: readonly BubbleBoxRendererMatch<R, M>[]
  attributes?: BubbleBoxAttributesConfig<M>
}

/** 独立解析一个 Box 时先校验分框输入。 */
export function resolveBubbleBoxRenderer<R, M extends BubbleRenderMessage>(
  messages: M[],
  contentIndex: number | undefined,
  options: BoxRendererOptions<R, M>,
) {
  assertBubbleBoxMessageCount(messages.length, contentIndex)
  return matchBubbleBoxRenderer(messages, contentIndex, options)
}

/** 适配层已在初始化时校验过分框输入，后续按当前消息组匹配，保留原分框模式。 */
export function matchBubbleBoxRenderer<R, M extends BubbleRenderMessage>(
  messages: M[],
  contentIndex: number | undefined,
  options: BoxRendererOptions<R, M>,
) {
  const { resolveContent = resolveBubbleMessageContent, attributes, matches } = options
  const singleMessage = messages.length === 1
  const index = singleMessage ? (contentIndex ?? 0) : undefined
  const resolvedMessageContent = singleMessage ? resolveContent(messages[0]) : undefined
  const content = index === undefined ? undefined : resolvedItem(resolvedMessageContent, index)
  const context: BubbleBoxRendererContext = {
    contentRenderMode: typeof contentIndex === 'number' ? 'split' : 'single',
    resolvedMessageContent,
  }
  const base = typeof attributes === 'function' ? attributes(messages, content, index) : attributes
  const match = findRendererMatch(matches, (rule) => rule.find(messages, content, index, context))
  const overrides =
    typeof match?.attributes === 'function' ? match.attributes(messages, content, index) : match?.attributes
  return selectRenderer(options, base, match, overrides)
}

interface ContentRendererOptions<R, M extends BubbleRenderMessage> extends RendererOptions<R, M> {
  matches: readonly BubbleContentRendererMatch<R, M>[]
  attributes?: BubbleContentAttributesConfig<M>
}

export function resolveBubbleContentRenderer<R, M extends BubbleRenderMessage>(
  message: M,
  contentIndex: number,
  options: ContentRendererOptions<R, M>,
) {
  const { renderer, attributes } = resolveContentItem(message, contentIndex, options)
  return { renderer, attributes }
}

function resolveContentItem<R, M extends BubbleRenderMessage>(
  message: M,
  contentIndex: number,
  options: ContentRendererOptions<R, M>,
) {
  const { resolveContent = resolveBubbleMessageContent, attributes, matches } = options
  const resolvedMessageContent = resolveContent(message)
  const content = getBubbleContentItem(resolvedMessageContent, contentIndex)
  const base = typeof attributes === 'function' ? attributes(message, content, contentIndex) : attributes
  const match = findRendererMatch(matches, (rule) =>
    rule.find(message, content, contentIndex, { resolvedMessageContent }),
  )
  return { ...selectRenderer(options, base, match, match?.attributes), content }
}

/** 基础视图没有工具结果关联器，禁止把工具返回值交给正文回退。 */
export function resolveBasicBubbleContent<R, M extends BubbleRenderMessage>(
  message: M,
  contentIndex: number,
  options: ContentRendererOptions<R, M>,
) {
  if (message.role === 'tool') return
  return resolveContentItem(message, contentIndex, options)
}

export function resolveBubbleFrames<M extends BubbleRenderMessage>(
  messages: M[],
  mode: BubbleBoxRendererContext['contentRenderMode'],
  resolveContent?: BubbleContentResolver<M>,
) {
  const key = createBubbleMessageKeyResolver(messages)
  const parts = resolveBubbleMessageParts(messages, mode, resolveContent).map(
    ({ message, count, split, groupLoading }, messageIndex) => ({
      message,
      messageIndex,
      key: key(message) ?? messageIndex,
      split,
      groupLoading,
      indexes: Array.from({ length: count }, (_, i) => i),
    }),
  )
  const first = parts[0]
  if (first?.split)
    return first.indexes.map((contentIndex) => ({ contentIndex, parts: [{ ...first, indexes: [contentIndex] }] }))
  return [{ contentIndex: undefined, parts }]
}

export function bubbleErrorText(error: unknown) {
  return error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
    ? error.message
    : String(error)
}

export function bubbleImageUrl(item: BubbleContentItem): string | undefined {
  return typeof item.image_url === 'string' ? item.image_url : item.image_url?.url
}
