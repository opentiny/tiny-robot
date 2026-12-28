import { describe, expect, it } from 'vitest'
import { markRaw, reactive, shallowReactive } from 'vue'
import { getBubbleMessageGroups } from '../../../../components/src/bubble/messageGroups'
import type { ChatMessageItem } from '../../types'
import {
  createMessageIdentity,
  getAdditionalAnchorIndexes,
  getMessageAnchorText,
  resolveStreamState,
  reuseUnchangedMessage,
} from './messageIdentity'

describe('Chat message identity', () => {
  it('keeps explicit keys across immutable replacement and server ID changes', () => {
    const identify = createMessageIdentity('chat')
    expect(identify({ renderKey: 'turn', id: 'temporary' }, 'a')).toBe(
      identify({ renderKey: 'turn', id: 'server' }, 'a'),
    )
    expect(identify({ id: 'server' }, 'a')).toBe(identify({ id: 'server', content: 'updated' }, 'a'))
  })

  it('falls back from empty render keys to stable message IDs', () => {
    const identify = createMessageIdentity('chat')
    const key = identify({ renderKey: '', id: 'first' }, 'a')
    expect(key).toBe(identify({ id: 'first', content: 'updated' }, 'a'))
    expect(identify({ renderKey: '', id: 'second' }, 'a')).not.toBe(key)
  })

  it.each([{ renderKey: '' }, { id: '' }, { renderKey: '', id: '' }])(
    'uses object identity for empty identifiers %j',
    (identifiers) => {
      const identify = createMessageIdentity('chat')
      const message = { ...identifiers }
      const key = identify(message, 'a')
      expect(identify({ ...identifiers }, 'a')).not.toBe(key)
      expect(identify(message, 'a')).toBe(key)
      expect(identify(reactive(message), 'a')).toBe(key)
    },
  )

  it('isolates conversations and Chat instances, and recognizes raw/proxied originals', () => {
    const identify = createMessageIdentity('chat-a')
    const message = { content: 'hello' }
    const key = identify(message, 'a')
    expect(identify(reactive(message), 'a')).toBe(key)
    expect(identify({ content: 'hello' }, 'a')).not.toBe(key)
    expect(identify(message, 'b')).not.toBe(key)
    expect(createMessageIdentity('chat-b')(message, 'a')).not.toBe(key)
    expect(message).not.toHaveProperty('renderKey')
  })
})

describe('Chat stream state', () => {
  it('keeps history finished when streaming fields are absent', () => {
    expect(resolveStreamState({ role: 'assistant' })).toBe('finished')
    expect(resolveStreamState({ role: 'assistant' }, { state: 'processing' }, 'history')).toBe('finished')
    expect(resolveStreamState({ role: 'assistant' }, { state: 'completed' }, 'current')).toBe('finished')
  })

  it('keeps explicit state first and ignores loading for automatic state', () => {
    expect(resolveStreamState({ streamState: 'streaming', loading: false })).toBe('streaming')
    expect(resolveStreamState({ streamState: 'unknown', loading: false })).toBe('unknown')
    expect(resolveStreamState({ streamState: 'finished', loading: true })).toBe('finished')
    expect(resolveStreamState({ loading: true }, { state: 'processing' }, 'history')).toBe('finished')
    expect(resolveStreamState({ loading: false }, { state: 'processing' }, 'current')).toBe('streaming')
    expect(resolveStreamState({}, { state: 'processing' }, 'unknown')).toBe('unknown')
  })

  it('finishes user, system, tool-stage and completed request messages', () => {
    expect(resolveStreamState({ role: 'user' }, { state: 'processing' }, 'current')).toBe('finished')
    expect(resolveStreamState({ role: 'system' }, { state: 'processing' }, 'current')).toBe('finished')
    expect(resolveStreamState({}, { state: 'processing', processingState: 'calling-tools' }, 'current')).toBe(
      'finished',
    )
    for (const state of ['completed', 'aborted', 'paused', 'error'] as const) {
      expect(resolveStreamState({}, { state }, 'current')).toBe('finished')
    }
  })
})

describe('Chat user message anchor text', () => {
  it('prefers display content and joins text parts without exposing nontext objects', () => {
    expect(getMessageAnchorText({ content: 'raw', state: { content: 'display' } })).toBe('display')
    expect(
      getMessageAnchorText({
        content: [{ type: 'text', text: 'one' }, { type: 'image_url' }, { type: 'text', text: 'two' }],
      }),
    ).toBe('one two')
    expect(getMessageAnchorText({ content: 'raw', state: { content: '' } })).toBe('')
  })

  it('includes statements and instructions from user messages', () => {
    expect(getMessageAnchorText({ role: 'user', content: '这是当前会话的背景信息。' })).toBe('这是当前会话的背景信息。')
    expect(getMessageAnchorText({ role: 'user', content: '请保留当前输入草稿' })).toBe('请保留当前输入草稿')
  })
})

describe('Chat user message anchor targets', () => {
  it('includes consecutive user messages when assistant is the divider role', () => {
    const messages = [
      { role: 'user', content: 'first' },
      { role: 'user', content: 'second' },
      { role: 'assistant', content: 'reply' },
    ] as ChatMessageItem[]
    const groups = getBubbleMessageGroups(messages, 'divider', 'assistant')

    expect(groups.map((group) => group.messageIndexes)).toEqual([[0, 1], [2]])
    expect([...getAdditionalAnchorIndexes(groups, messages)]).toEqual([1])
  })
})

describe('Chat message reuse', () => {
  const derive = (message: ChatMessageItem): ChatMessageItem => ({
    ...message,
    renderKey: 'key',
    streamState: 'finished',
  })
  const deriveFirst = (message: ChatMessageItem) => reuseUnchangedMessage(undefined, derive(message))

  it('keeps the derived object when the message is replaced by an equal one', () => {
    const state = reactive({ open: true })
    const previous = deriveFirst({ role: 'assistant', content: 'done', state })
    expect(reuseUnchangedMessage(previous, derive({ role: 'assistant', content: 'done', state }))).toBe(previous)
  })

  it.each<[string, Partial<ChatMessageItem>]>([
    ['content changes', { content: 'done!' }],
    ['reasoning grows', { reasoning_content: 'thinking' }],
    ['stream state changes', { streamState: 'streaming' }],
    ['identity changes', { renderKey: 'other' }],
    ['nested data is replaced by an equal object', { metadata: { source: 'fixture' } }],
  ])('returns the new object when %s', (_, change) => {
    const previous = deriveFirst({ role: 'assistant', content: 'done', metadata: { source: 'fixture' } })
    const next = { ...previous, ...change }
    expect(reuseUnchangedMessage(previous, next)).toBe(next)
  })

  it('returns the new object when a field is removed', () => {
    const previous = deriveFirst({ role: 'assistant', content: 'done', loading: true })
    const next = derive({ role: 'assistant', content: 'done' })
    expect(reuseUnchangedMessage(previous, next)).toBe(next)
  })

  it('returns the new object when a field is replaced by another undefined field', () => {
    const previous = deriveFirst({ role: 'assistant', content: 'done', name: undefined })
    const next = derive({ role: 'assistant', content: 'done', loading: undefined })
    expect(reuseUnchangedMessage(previous, next)).toBe(next)
  })

  const detailsKey = Symbol('details')
  it.each<[string, (details: { text: string }) => Record<PropertyKey, unknown>]>([
    ['a plain object', (details) => ({ details })],
    ['the source of a reactive object', (details) => reactive({ details })],
    ['a shallowly reactive object', (details) => shallowReactive({ details })],
    ['a raw descendant of a reactive object', (details) => reactive({ details: markRaw(details) })],
    ['a non-enumerable property', (details) => Object.defineProperty({}, 'details', { value: details })],
    ['a symbol property', (details) => ({ [detailsKey]: details })],
  ])('detects in-place mutations of %s', (_, createState) => {
    const details = { text: 'before' }
    const message = { role: 'assistant', content: 'done', state: createState(details) }
    const previous = deriveFirst(message)
    expect(reuseUnchangedMessage(previous, derive(message))).toBe(previous)

    details.text = 'after'
    const next = derive(message)
    expect(reuseUnchangedMessage(previous, next)).toBe(next)
    expect(reuseUnchangedMessage(next, derive(message))).toBe(next)
  })

  it.each<[string, () => { state: Record<string, unknown>; move: () => void }]>([
    [
      'a nested object to its parent',
      () => {
        const details: { text?: string } = { text: 'done' }
        const state: Record<string, unknown> = { details }
        return {
          state,
          move: () => {
            state.text = details.text
            delete details.text
          },
        }
      },
    ],
    [
      'an object to its nested object',
      () => {
        const details: Record<string, unknown> = {}
        const state: Record<string, unknown> = { details, text: 'done' }
        return {
          state,
          move: () => {
            details.text = state.text
            delete state.text
          },
        }
      },
    ],
  ])('detects a property moved from %s', (_, create) => {
    const { state, move } = create()
    const message = { role: 'assistant', content: 'done', state }
    const previous = deriveFirst(message)
    move()
    const next = derive(message)
    expect(reuseUnchangedMessage(previous, next)).toBe(next)
  })

  it('detects a nested property that becomes non-enumerable', () => {
    const details = { text: 'done' }
    const message = { role: 'assistant', content: 'done', state: { details } }
    const previous = deriveFirst(message)
    Object.defineProperty(details, 'text', { enumerable: false })
    const next = derive(message)
    expect(reuseUnchangedMessage(previous, next)).toBe(next)
  })

  it('reuses messages with up to 100 properties, counting those that follow nested objects', () => {
    // The derived message has 5 fields, and each of the 5 nested objects has 19 properties.
    const createState = () => {
      let state: Record<string, unknown> = Object.fromEntries(Array.from({ length: 19 }, (_, id) => [`p${id}`, id]))
      for (let depth = 0; depth < 4; depth++) {
        state = { child: state, ...Object.fromEntries(Array.from({ length: 18 }, (_, id) => [`p${id}`, id])) }
      }
      return state
    }
    const atLimit = { role: 'assistant', content: 'done', state: createState() }
    const reused = deriveFirst(atLimit)
    expect(reuseUnchangedMessage(reused, derive(atLimit))).toBe(reused)

    const overLimit = { role: 'assistant', content: 'done', state: { ...createState(), extra: true } }
    const next = derive(overLimit)
    expect(reuseUnchangedMessage(deriveFirst(overLimit), next)).toBe(next)
  })

  it('reuses messages with up to 100 fields when none of them hold nested data', () => {
    // Deriving adds renderKey and streamState to role, content and the extension fields.
    const createMessage = (extensionCount: number) => ({
      role: 'assistant',
      content: 'done',
      ...Object.fromEntries(Array.from({ length: extensionCount }, (_, id) => [`field${id}`, id])),
    })
    const atLimit = createMessage(96)
    const reused = deriveFirst(atLimit)
    expect(Object.keys(reused)).toHaveLength(100)
    expect(reuseUnchangedMessage(reused, derive(atLimit))).toBe(reused)

    const overLimit = createMessage(97)
    const next = derive(overLimit)
    expect(reuseUnchangedMessage(deriveFirst(overLimit), next)).toBe(next)
  })

  it('does not run nested accessors', () => {
    let reads = 0
    const metadata = {
      get summary() {
        reads++
        throw new Error('not readable outside its proxy')
      },
    }
    const previous = deriveFirst({ role: 'assistant', content: 'done', metadata })
    const next = derive({ role: 'assistant', content: 'done', metadata })
    expect(reuseUnchangedMessage(previous, next)).toBe(next)
    expect(reads).toBe(0)
  })

  it.each<[string, Record<string, unknown>]>([
    ['a collection', { steps: new Map([['first', { done: false }]]) }],
    ['a class instance', { startedAt: new Date(0) }],
    ['an array subclass', { steps: new (class extends Array<string> {})() }],
    ['a function', { getLabel: () => 'label' }],
    ['a large array', { results: Array.from({ length: 1000 }, (_, id) => ({ id })) }],
    ['a large record', { results: Object.fromEntries(Array.from({ length: 1000 }, (_, id) => [`id-${id}`, id])) }],
  ])('does not reuse messages holding %s', (_, state) => {
    const previous = deriveFirst({ role: 'assistant', content: 'done', state })
    const next = derive({ role: 'assistant', content: 'done', state })
    expect(reuseUnchangedMessage(previous, next)).toBe(next)
  })

  const items = Array.from({ length: 1000 }, (_, id) => id)
  it.each<[string, object]>([
    ['array', items],
    ['record', Object.fromEntries(items.map((id) => [`id-${id}`, id]))],
  ])('enumerates a large %s only once, even when the object holding it is copied', (_, source) => {
    let enumerations = 0
    const results = new Proxy(source, {
      ownKeys(target) {
        enumerations++
        return Reflect.ownKeys(target)
      },
    })
    const metadata = { results }
    let previous = deriveFirst({ role: 'assistant', content: 'done', metadata })
    for (const nextMetadata of [metadata, { ...metadata }, { ...metadata }]) {
      previous = reuseUnchangedMessage(previous, derive({ role: 'assistant', content: 'done', metadata: nextMetadata }))
    }
    expect(enumerations).toBe(1)
  })

  it('handles circular state', () => {
    const state = reactive<Record<string, unknown>>({})
    state.self = state
    const previous = deriveFirst({ role: 'assistant', content: 'done', state })
    expect(reuseUnchangedMessage(previous, derive({ role: 'assistant', content: 'done', state }))).toBe(previous)
  })
})
