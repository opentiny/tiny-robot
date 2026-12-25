import { describe, expect, it } from 'vitest'
import { createBubbleMessageKeyResolver, reconcileBubbleMessageGroups } from '../src/bubble/messageIdentity'
import type { BubbleMessageGroup } from '../src/bubble/types'

function group(...ids: string[]): BubbleMessageGroup {
  return { role: 'assistant', messages: ids.map((id) => ({ id })), messageIndexes: ids.map((_, i) => i) }
}

describe('Bubble message identity', () => {
  it('retains a streamed message across ID replacement and separates render keys from message IDs', () => {
    const draft = { renderKey: 'turn', id: 'temp' }
    const saved = { ...draft, id: 'server' }
    const other = { renderKey: '', id: 'turn' }
    const key = createBubbleMessageKeyResolver([draft, other])
    expect(key(draft)).toBeDefined()
    expect(createBubbleMessageKeyResolver([saved])(saved)).toBe(key(draft))
    expect(key(other)).toBe(createBubbleMessageKeyResolver([{ id: 'turn' }])({ id: 'turn' }))
    expect(new Set([key(draft), key(other)]).size).toBe(2)
  })

  it('falls back to position for missing or duplicate identities even if IDs differ', () => {
    const messages = [{ id: 'a', renderKey: 'x' }, { id: 'b', renderKey: 'x' }, { id: '' }, {}]
    expect(messages.map(createBubbleMessageKeyResolver(messages))).toEqual([undefined, undefined, undefined, undefined])
  })

  it('uses list-wide uniqueness for groups and local uniqueness for their messages', () => {
    const first = group('a', 'a')
    const second = group('a')
    const { groups } = reconcileBubbleMessageGroups([first, second])
    expect(groups.map(({ key }) => key)).toEqual([0, 1])
    expect(createBubbleMessageKeyResolver(second.messages)(second.messages[0])).toBeDefined()
  })
})

describe('Bubble group reconciliation', () => {
  it('keeps keys across group moves, reordering and replacement of the first message', () => {
    const before = reconcileBubbleMessageGroups([group('a', 'b', 'c'), group('d')])
    const after = reconcileBubbleMessageGroups([group('d'), group('e', 'c', 'b')], before.history)
    expect(after.groups.map(({ key }) => key)).toEqual([before.groups[1].key, before.groups[0].key])
  })

  it('reuses each key at most once and follows current message order when merging groups', () => {
    const before = reconcileBubbleMessageGroups([group('a', 'b'), group('c')])
    const split = reconcileBubbleMessageGroups([group('a'), group('b'), group('c')], before.history)
    expect(split.groups[0].key).toBe(before.groups[0].key)
    expect(new Set(split.groups.map(({ key }) => key)).size).toBe(3)
    const merged = reconcileBubbleMessageGroups([group('c', 'b', 'a')], split.history)
    expect(merged.groups[0].key).toBe(split.groups[2].key)
    const retained = reconcileBubbleMessageGroups([group('a')], merged.history)
    expect(retained.groups[0].key).toBe(merged.groups[0].key)
  })

  it('discards removed groups only in the returned history, leaving the committed history reusable', () => {
    const original = reconcileBubbleMessageGroups([group('a')])
    const empty = reconcileBubbleMessageGroups([], original.history)
    const restored = reconcileBubbleMessageGroups([group('a')], empty.history)
    expect(restored.groups[0].key).not.toBe(original.groups[0].key)
    const concurrent = reconcileBubbleMessageGroups([group('b'), group('a')], original.history)
    expect(concurrent.groups[1].key).toBe(original.groups[0].key)
    expect(typeof concurrent.groups[0].key).toBe('string')
  })
})
