import type { BubbleMessage, ChatMessageContentItem } from '../index.type'
import type { BubblePart } from './types'

interface LegacyEntry {
  type: 'legacy'
  key: string
  messageIndex: number
}

export type Entry = BubblePart | LegacyEntry

interface MessageSource {
  message: BubbleMessage
  key: string
  items: ChatMessageContentItem[]
  legacy: boolean
  questions: Map<number, number>
}

/** 只在当前组内关联尚未收到结果的调用，允许并行工具乱序返回和后续批次复用 ID。 */
export function resolveParts(sources: MessageSource[]): Entry[] {
  const pending = new Map<string, number>()
  const entries: Entry[] = []
  sources.forEach(({ message: parent, key, items, legacy, questions }, messageIndex) => {
    if (parent.role === 'user') pending.clear()
    if (parent.role === 'tool' && parent.tool_call_id) {
      const index = pending.get(parent.tool_call_id)
      pending.delete(parent.tool_call_id)
      if (!legacy && index !== undefined) {
        const call = entries[index]
        if (call.type === 'tool_call') entries[index] = { ...call, result: parent }
        // 问答由正文承载，结果不再额外生成卡片。
        return
      }
    }
    if (legacy || parent.role === 'tool') {
      parent.tool_calls?.forEach((call) => pending.delete(call.id))
      entries.push({ type: 'legacy', key, messageIndex })
      return
    }

    const base = { parent, messageIndex }
    if (parent.reasoning_content?.trim()) {
      entries.push({ ...base, key: key + '/reasoning', type: 'reasoning', reasoning: parent.reasoning_content })
    }

    const questionIndexes = new Set(questions.values())
    const addContent = (contentIndex: number) => {
      const content = items[contentIndex]
      if (content.type === 'text' && !String(content.text ?? '').trim()) return
      entries.push({ ...base, key: key + '/content/' + contentIndex, type: 'content', content, contentIndex })
    }
    items.forEach((_, i) => {
      if (!questionIndexes.has(i)) addContent(i)
    })
    parent.tool_calls?.forEach((toolCall, toolCallIndex) => {
      if (toolCall.id) pending.set(toolCall.id, entries.length)
      const question = questions.get(toolCallIndex)
      if (question !== undefined) addContent(question)
      else entries.push({ ...base, key: key + '/call/' + toolCallIndex, type: 'tool_call', toolCall, toolCallIndex })
    })
  })
  return entries
}
