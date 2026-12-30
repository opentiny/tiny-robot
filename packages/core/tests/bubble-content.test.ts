import { describe, expect, it } from 'vitest'
import {
  getBubbleAskUserIds,
  isBubbleAskUserContent,
  resolveBubbleMessageContent,
  resolveBubbleTools,
} from '../src/bubble'

const question = { id: 'destination', question: 'Where?' }
const choice = { ...question, options: [{ label: 'Paris' }], multiSelect: false, allowCustom: true }
const card = { type: 'ask_user', questions: [choice] }
const call = (id: string, args = JSON.stringify({ questions: [choice] })) => ({
  id,
  type: 'function',
  function: { name: 'ask_user', arguments: args },
})
const awaiting = { status: 'awaiting-approval' }
const pending = {
  tool_calls: [call('a'), call('b'), call('c')],
  state: { toolCall: { a: awaiting, b: awaiting, c: { status: 'failed' } } },
}

describe('Bubble ask_user protocol', () => {
  it('keeps text before pending questions, restricts runtime ownership and respects attached cards', () => {
    expect(resolveBubbleMessageContent({ ...pending, content: 'Trip' })).toEqual([
      { type: 'text', text: 'Trip' },
      { ...card, id: 'a' },
      { ...card, id: 'b' },
    ])
    const image = { type: 'image_url' }
    const state = { ...pending.state, askUserRuntime: { toolCallId: 'b' } }
    expect(resolveBubbleMessageContent({ ...pending, state, content: [image] })).toEqual([image, { ...card, id: 'b' }])
    const attached = [card]
    expect(resolveBubbleMessageContent({ ...pending, content: attached })).toBe(attached)
    expect(getBubbleAskUserIds([image, card, { ...card, id: 'c' }], 'turn')).toEqual(['ask-user-turn-1', 'c'])
  })

  it('retains malformed and ordinary calls with original indexes beside a synthetic question', () => {
    const malformed = call('bad', '{')
    const extra = call('extra', JSON.stringify(card))
    const other = { ...call('search'), function: { name: 'search', arguments: '{}' } }
    const message = {
      tool_calls: [call('a'), malformed, extra, other],
      state: { toolCall: { a: awaiting, bad: awaiting, extra: awaiting, search: awaiting } },
    }
    const resolved = resolveBubbleMessageContent(message)
    expect(resolved).toEqual([{ ...card, id: 'a' }])
    expect(resolveBubbleTools(message, resolved, 0)).toEqual({
      toolCalls: [
        { toolCall: malformed, index: 1 },
        { toolCall: extra, index: 2 },
        { toolCall: other, index: 3 },
      ],
      syntheticAskUser: true,
      askUserOwnsAttributes: true,
    })
    expect(resolveBubbleTools({ ...message, content: resolved }, resolved, 0).syntheticAskUser).toBe(false)
    expect(resolveBubbleTools(message, undefined, 0).toolCalls.map(({ index }) => index)).toEqual([0, 1, 2, 3])
  })

  it('accepts text and choice questions with optional summaries and descriptions', () => {
    expect(
      isBubbleAskUserContent({
        ...card,
        heading: 'Journey',
        questions: [
          { ...question, summary: 'City' },
          { ...choice, id: 'via', options: [{ label: 'Lyon', description: 'Train' }] },
        ],
      }),
    ).toBe(true)
  })

  it.each([
    { id: ' ' },
    { heading: 'x'.repeat(201) },
    { answers: {} },
    { questions: [] },
    { questions: [question, question] },
    { questions: [{ ...question, id: '1bad' }] },
    { questions: [{ ...question, summary: ' ' }] },
    { questions: [{ ...question, question: 'x'.repeat(1001) }] },
    { questions: [{ ...question, allowCustom: true }] },
    { questions: [{ ...choice, multiSelect: 1 }] },
    { questions: [{ ...choice, options: [{ label: 'a' }, { label: ' a ' }] }] },
    { questions: [{ ...choice, options: [{ label: 'a', description: '' }] }] },
  ])('rejects invalid card %#', (patch) => {
    expect(isBubbleAskUserContent({ ...card, ...patch })).toBe(false)
  })
})
