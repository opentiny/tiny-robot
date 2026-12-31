import { describe, expect, it } from 'vitest'
import { getBubbleMessageGroups, resolveBubbleMessageIndex } from '../src/bubble/messageGroups'

describe('Bubble message groups', () => {
  it('separates each divider and preserves the original messages and indexes', () => {
    const messages = ['user', 'user', 'assistant', 'tool', 'user'].map((role, index) => ({ role, text: String(index) }))
    const groups = getBubbleMessageGroups(messages)
    expect(groups.map(({ role, messageIndexes }) => [role, messageIndexes])).toEqual([
      ['user', [0]],
      ['user', [1]],
      ['assistant', [2, 3]],
      ['user', [4]],
    ])
    expect(groups[2].messages[1]).toBe(messages[3])
  })

  it('groups consecutive users for Chat anchors when assistant is the divider', () => {
    const messages = [{ role: 'user' }, { role: 'user' }, { role: 'assistant' }]
    const groups = getBubbleMessageGroups(messages, 'divider', 'assistant')
    expect(groups.map((group) => group.messageIndexes)).toEqual([[0, 1], [2]])
  })

  it.each(['consecutive', 'divider'] as const)('isolates consecutive hidden roles in %s mode', (strategy) => {
    const messages = ['assistant', 'system', 'internal', 'assistant', 'assistant'].map((role) => ({ role }))
    const groups = getBubbleMessageGroups(messages, strategy, 'user', {
      system: { hidden: true },
      internal: { hidden: true },
    })
    expect(groups.map((group) => group.messageIndexes)).toEqual([[0], [1, 2], [3, 4]])
  })

  it('uses the fallback only for visibility and keeps original roles and indexes', () => {
    const messages = [{}, { role: 'assistant' }, {}, { role: 'internal' }]
    const groups = getBubbleMessageGroups(messages, 'divider', 'user', { internal: { hidden: true } }, 'internal')
    expect(groups.map(({ role, messageIndexes }) => [role, messageIndexes])).toEqual([
      ['', [0]],
      ['assistant', [1]],
      ['', [2, 3]],
    ])
    expect(groups[0].messages[0]).toBe(messages[0])
    const visible = getBubbleMessageGroups(messages, 'consecutive', 'user', {}, 'assistant')
    expect(visible.map((group) => group.messageIndexes)).toEqual([[0], [1], [2], [3]])
  })

  it('groups by the original role before the view applies its fallback', () => {
    const groups = getBubbleMessageGroups([{}, { role: 'assistant' }, { role: 'tool' }], 'consecutive')
    expect(groups.map(({ role, messageIndexes }) => [role, messageIndexes])).toEqual([
      ['', [0]],
      ['assistant', [1]],
      ['tool', [2]],
    ])
  })

  it('maps reordered custom groups to original indexes without inferring missing indexes from startIndex', () => {
    const messages = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    const [group] = getBubbleMessageGroups(messages, (items, divider) => [
      { role: divider!, messages: [items[2], items[0]], messageIndexes: [2, 0], startIndex: 2 },
    ])
    expect(group.role).toBe('user')
    expect(group.messages).toEqual([messages[2], messages[0]])
    expect(resolveBubbleMessageIndex(group, 0)).toBe(2)
    expect(resolveBubbleMessageIndex(group, 1)).toBe(0)
    expect(resolveBubbleMessageIndex({ ...group, messageIndexes: [2] }, 1)).toBeUndefined()
  })

  it('returns no groups for an empty list even with a custom strategy', () => {
    expect(getBubbleMessageGroups([], () => [{ role: 'user', messages: [], messageIndexes: [] }])).toEqual([])
  })
})
