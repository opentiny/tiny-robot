import { describe, expect, it } from 'vitest'
import {
  createBubbleRendererMatches,
  createBasicBubbleRendererMatches,
  resolveBasicBubbleContent,
  createIndexedBubbleEmitter,
  resolveBubbleFrames,
  createBubbleStateUpdate,
  getBubbleStateChange,
  firstBubbleLoadingIndex,
  hasBubbleMessageError,
  omitBubbleMessageFields,
  orderBubbleRendererMatches,
  resolveBubbleBoxRenderer,
  resolveBubbleContentRenderer,
  resolveBubbleMessageParts,
  type BubbleBoxRendererMatch,
  type BubbleRenderMessage,
  type BubbleContentRendererMatch,
} from '../src/bubble'

const image = { type: 'image_url', text: 'Map' }
const text = { type: 'text', text: 'Route' }
const defaults = () =>
  createBubbleRendererMatches({
    Box: 'box',
    Loading: 'loading',
    Reasoning: 'reasoning',
    Tools: 'tools',
    AskUser: 'ask',
    Image: 'image',
    ToolRole: 'result',
  })
const contentOptions = () => ({ matches: defaults().content, defaultFallback: 'text' })

describe('Bubble rendering', () => {
  it('checks the current error when the renderer is enabled, including falsy errors', () => {
    const message = { state: { error: null as boolean | null } }
    expect(hasBubbleMessageError(message)).toBe(false)
    message.state.error = false
    expect(hasBubbleMessageError(message)).toBe(true)
    expect(hasBubbleMessageError({})).toBe(false)
  })

  it('splits only a single nonempty array and preserves a position for empty messages', () => {
    const message = { loading: true, content: 'raw' }
    expect(resolveBubbleMessageParts([message], 'split', () => [image, text])).toEqual([
      { message, count: 2, split: true, groupLoading: true },
    ])
    expect(resolveBubbleMessageParts([message, { content: [] }], 'split')).toMatchObject([
      { count: 1, split: false, groupLoading: false },
      { count: 1, split: false },
    ])
    expect(resolveBubbleMessageParts([message], 'split', () => undefined)[0]).toMatchObject({ count: 1, split: false })
    expect(firstBubbleLoadingIndex(new Set([3, 1]))).toBe(1)
  })

  it('distinguishes absent box items from empty content and passes the resolved context to find', () => {
    const message = { content: 'raw' }
    const options = { defaultFallback: 'fallback', resolveContent: () => [] }
    expect(
      resolveBubbleBoxRenderer([message], undefined, {
        ...options,
        attributes: { color: 'red', key: 'box' },
        matches: [
          {
            find: (messages, item, index, context) =>
              messages[0] === message &&
              !item &&
              index === 0 &&
              context.contentRenderMode === 'single' &&
              Array.isArray(context.resolvedMessageContent),
            renderer: 'empty',
            attributes: (_, item, index) => ({ color: 'blue', item, index }),
          },
        ],
      }),
    ).toEqual({ renderer: 'empty', attributes: { color: 'blue', key: 'box', item: undefined, index: 0 } })
    expect(
      resolveBubbleContentRenderer(message, 0, {
        ...options,
        matches: [],
        attributes: (_, item, index) => ({ item, index }),
      }).attributes,
    ).toEqual({ item: { type: 'text', text: '' }, index: 0 })
  })

  it('uses the complete array for image boxes in single mode and the indexed item in split mode', () => {
    const options = { matches: defaults().box, defaultFallback: 'ordinary' }
    const messages = [{ content: [text, image] }]
    expect(resolveBubbleBoxRenderer(messages, undefined, options).renderer).toBe('ordinary')
    expect(resolveBubbleBoxRenderer(messages, 1, options).attributes).toEqual({ 'data-box-type': 'image' })
    expect(resolveBubbleBoxRenderer([{ content: [image] }], undefined, options).renderer).toBe('box')
    expect(
      resolveBubbleBoxRenderer([...messages, ...messages], undefined, {
        ...options,
        matches: [
          {
            renderer: 'group',
            find: (_, item, index, ctx) =>
              item === undefined && index === undefined && ctx.resolvedMessageContent === undefined,
          },
        ],
      }).renderer,
    ).toBe('group')
  })

  it('rejects a split box over a group before exposing an inconsistent context', () => {
    expect(() =>
      resolveBubbleBoxRenderer([{ content: [text] }, { content: [image] }], 0, {
        matches: defaults().box,
        defaultFallback: 'ordinary',
      }),
    ).toThrow(/messages array length must be 1/)
  })

  it('selects the highest priority matching box and content even with unsorted rules', () => {
    const matches = [
      { renderer: 'late', priority: 20, find: () => true },
      { renderer: 'miss', priority: -2, find: () => false },
      { renderer: 'first', priority: -1, find: () => true },
      { renderer: 'second', priority: -1, find: () => true },
    ]
    const options = { matches, defaultFallback: 'fallback' }
    const message = { content: [text, image] }
    expect.soft(resolveBubbleBoxRenderer([message], undefined, options).renderer).toBe('first')
    expect(resolveBubbleContentRenderer(message, 1, options).renderer).toBe('first')
  })

  it('treats NaN as normal priority for custom boxes and content before built-in image rules', () => {
    const custom = { priority: NaN, renderer: 'custom', find: () => true }
    const message = { content: [image] }
    const { box, content } = defaults()
    const frame = resolveBubbleBoxRenderer([message], undefined, {
      matches: orderBubbleRendererMatches<BubbleBoxRendererMatch<string>>([custom], box),
      defaultFallback: 'ordinary',
    })
    const item = resolveBubbleContentRenderer(message, 0, {
      matches: orderBubbleRendererMatches<BubbleContentRendererMatch<string>>([custom], content),
      defaultFallback: 'text',
    })
    expect(frame.renderer).toBe('custom')
    expect(item.renderer).toBe('custom')
  })

  it('keeps the editor ahead of loading and NaN rules in both ordered and unsorted input', () => {
    const matches = [
      { priority: Infinity, renderer: 'last', find: () => true },
      { priority: -Infinity, renderer: 'editor', find: () => true },
      { priority: NaN, renderer: 'custom', find: () => true },
      { priority: -1, renderer: 'loading', find: () => true },
    ]
    const ordered = orderBubbleRendererMatches(matches, [])
    expect(ordered.map((rule) => rule.renderer)).toEqual(['editor', 'loading', 'custom', 'last'])
    const item = resolveBubbleContentRenderer({ content: 'Edit' }, 0, { matches, defaultFallback: 'text' })
    expect(item.renderer).toBe('editor')
  })

  it('allows a same-priority custom box to override image styling and keeps provider attributes on fallback', () => {
    const messages = [{ content: 'raw' }]
    const matches = orderBubbleRendererMatches(
      [
        {
          renderer: 'gallery',
          find: (_, item, index) => item === image && index === 0,
        },
      ],
      defaults().box,
    )
    const options = { matches, defaultFallback: 'box', providerFallback: 'provider', attributes: { title: 'Trip' } }
    expect(resolveBubbleBoxRenderer(messages, undefined, { ...options, resolveContent: () => [image] }).renderer).toBe(
      'gallery',
    )
    expect(resolveBubbleBoxRenderer(messages, undefined, options)).toEqual({
      renderer: 'provider',
      attributes: { title: 'Trip' },
    })
  })

  it('prefers custom matches on ties, honors earlier priorities, and merges attributes without losing keys', () => {
    const custom: BubbleContentRendererMatch<string>[] = [
      { renderer: 'late', priority: 11, find: () => true },
      {
        renderer: 'custom',
        priority: 10,
        find: (_, item, i, ctx) =>
          item === image &&
          i === 1 &&
          Array.isArray(ctx?.resolvedMessageContent) &&
          ctx.resolvedMessageContent[0] === text,
        attributes: { color: 'blue' },
      },
    ]
    const matches = orderBubbleRendererMatches(custom, defaults().content)
    const message = { content: [text, image] }
    const options = { matches, defaultFallback: 'text', attributes: { key: 'chat', color: 'red' } }
    expect(resolveBubbleContentRenderer(message, 1, options)).toEqual({
      renderer: 'custom',
      attributes: { key: 'chat', color: 'blue' },
    })
    expect(resolveBubbleContentRenderer({ ...message, loading: true }, 1, options).renderer).toBe('loading')
  })

  it('re-resolves each omitted first-item message while retaining the original message for later items', () => {
    const message = {
      renderKey: 'client',
      reasoning_content: 'Plan',
      content: [text, image],
      tool_calls: [{ type: 'function', id: 'a', function: { name: 'search', arguments: '{}' } }],
    }
    const options = contentOptions()
    const render = (msg: BubbleRenderMessage, index = 0) => resolveBubbleContentRenderer(msg, index, options).renderer
    expect(render(message)).toBe('reasoning')
    const tools = omitBubbleMessageFields(message, ['reasoning_content'])
    expect(render(tools)).toBe('tools')
    const answer = omitBubbleMessageFields(tools, ['tool_calls'])
    expect(answer).toEqual({ content: [text, image], renderKey: 'client' })
    expect(render(answer)).toBe('text')
    expect(
      resolveBubbleContentRenderer(message, 1, {
        ...options,
        attributes: (msg) => ({ original: msg === message && msg.tool_calls && msg.reasoning_content }),
      }),
    ).toEqual({ renderer: 'image', attributes: { original: 'Plan' } })
    expect(render({ role: 'tool' })).toBe('result')
  })

  it('falls back in scope order for colliding implicit and explicit question ids', () => {
    const card = { type: 'ask_user', questions: [{ id: 'city', question: 'City?' }] }
    const message = { id: 'm', content: [card, { ...card, id: 'ask-user-m-0' }] }
    const options = contentOptions()
    const provider = { ...options, providerFallback: 'provider' }
    expect(resolveBubbleContentRenderer({ content: [card] }, 0, options).renderer).toBe('ask')
    expect(resolveBubbleContentRenderer(message, 0, options).renderer).toBe('text')
    expect(resolveBubbleContentRenderer(message, 0, provider).renderer).toBe('provider')
    expect(resolveBubbleContentRenderer(message, 1, { ...provider, propFallback: 'local' }).renderer).toBe('local')
  })

  it('recognizes only state updates with a string key and a present value, including undefined', () => {
    expect(getBubbleStateChange(createBubbleStateUpdate('answer', undefined), 3)).toStrictEqual({
      key: 'answer',
      value: undefined,
      contentIndex: 3,
    })
    expect(getBubbleStateChange({ name: 'custom', payload: { key: 'open', value: true } }, 1)).toBeUndefined()
    for (const payload of [null, 'open', { key: 'open' }, { key: 1, value: true }]) {
      expect(getBubbleStateChange({ name: 'state:update', payload }, 0)).toBeUndefined()
    }
  })
})

describe('basic Bubble views', () => {
  it('selects only supported built-ins and keeps tool results out of ordinary content', () => {
    const { box, content } = createBasicBubbleRendererMatches({ Box: 'box', Image: 'image', Loading: 'loading' })
    const options = { matches: content, defaultFallback: 'text' }
    const message = { content: [image], reasoning_content: 'internal' }
    expect(resolveBubbleBoxRenderer([message], undefined, { matches: box, defaultFallback: 'fallback' })).toEqual({
      renderer: 'box',
      attributes: { 'data-box-type': 'image' },
    })
    expect(resolveBubbleContentRenderer(message, 0, options).renderer).toBe('image')
    expect(resolveBubbleContentRenderer({ ...message, loading: true }, 0, options).renderer).toBe('loading')
    expect(resolveBasicBubbleContent({ role: 'tool', content: 'private' }, 0, options)).toBeUndefined()
    expect(resolveBasicBubbleContent({ content: 'reply' }, 0, options)?.content.text).toBe('reply')
  })

  it('routes state and generic events together, preserving undefined and missing mappings', () => {
    const events: unknown[] = []
    const emit = createIndexedBubbleEmitter(
      { messageIndexes: [5, 2] },
      1,
      3,
      (e) => events.push(e),
      (e) => events.push(e),
    )
    emit(createBubbleStateUpdate('open', undefined))
    emit({ name: 'state:update', payload: { key: 'open' } })
    createIndexedBubbleEmitter({ messageIndexes: [] }, 0, 0, (e) => events.push(e))({ name: 'unmapped' })
    expect(events).toEqual([
      { name: 'state:update', payload: { key: 'open', value: undefined }, messageIndex: 2, contentIndex: 3 },
      { key: 'open', value: undefined, messageIndex: 2, contentIndex: 3 },
      { name: 'state:update', payload: { key: 'open' }, messageIndex: 2, contentIndex: 3 },
    ])
  })
})

it('keeps message identity inside shared frames and maps each split frame to its own footer', () => {
  const message = { id: 'm', content: [text, image] }
  const frames = resolveBubbleFrames([message], 'split')
  expect(frames.map((frame) => [frame.contentIndex, frame.parts[0].indexes])).toEqual([
    [0, [0]],
    [1, [1]],
  ])
  const joined = resolveBubbleFrames([message, { content: [] }], 'split')
  expect(joined).toHaveLength(1)
  expect(joined[0].parts.map((part) => [part.key, part.indexes])).toEqual([
    ['id:m', [0, 1]],
    [1, [0]],
  ])
})
