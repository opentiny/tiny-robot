import { describe, expect, it } from 'vitest'
import { combineDeltaData } from './utils'

describe('combineDeltaData', () => {
  it('keeps repeated tool IDs while appending streamed arguments', () => {
    const message = {
      tool_calls: [{ index: 0, id: 'call_lookup', type: 'function', function: { name: 'lookup', arguments: '{"q":' } }],
    }
    combineDeltaData(message, {
      tool_calls: [{ index: 0, id: 'call_lookup', type: 'function', function: { arguments: '"docs"}' } }],
    })

    expect(message.tool_calls).toEqual([
      { index: 0, id: 'call_lookup', type: 'function', function: { name: 'lookup', arguments: '{"q":"docs"}' } },
    ])
  })

  it('keeps message identifiers and roles while appending text and reasoning', () => {
    const message = {
      id: 'message-1',
      tool_call_id: 'call_lookup',
      role: 'assistant',
      content: 'hel',
      reasoning_content: 'think',
    }
    combineDeltaData(message, {
      id: 'message-1',
      tool_call_id: 'call_lookup',
      role: 'assistant',
      content: 'lo',
      reasoning_content: 'ing',
    })

    expect(message).toEqual({
      id: 'message-1',
      tool_call_id: 'call_lookup',
      role: 'assistant',
      content: 'hello',
      reasoning_content: 'thinking',
    })
  })
})
