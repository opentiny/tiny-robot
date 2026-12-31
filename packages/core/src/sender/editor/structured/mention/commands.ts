/**
 * Mention 扩展命令实现
 */

import type { Editor } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import { generateId } from '../utils/id-generator'
import type { MentionAttrs } from '../types'
import { NODE_TYPE_NAMES } from '../constants'

/**
 * Mention 命令集合
 */
export const mentionCommands = {
  /**
   * 插入 mention 节点
   */
  insertMention:
    (attrs: Partial<MentionAttrs>) =>
    ({ commands }: { commands: Editor['commands'] }) => {
      return commands.insertContent({
        type: NODE_TYPE_NAMES.MENTION,
        attrs: {
          id: attrs.id || generateId('mention'),
          label: attrs.label || '',
          value: attrs.value,
        },
      })
    },

  /**
   * 删除 mention 节点
   */
  deleteMention:
    (id: string) =>
    ({ tr }: { tr: Editor['state']['tr'] }) => {
      const ranges: Array<{ from: number; to: number }> = []
      tr.doc.descendants((node, pos) => {
        if (node.type.name === NODE_TYPE_NAMES.MENTION && node.attrs.id === id) {
          ranges.push({ from: pos, to: pos + node.nodeSize })
          return false
        }
      })
      if (ranges.length > 0) {
        closeHistory(tr)
        for (const { from, to } of ranges.reverse()) tr.delete(from, to)
      }
      return ranges.length > 0
    },
}
