/**
 * Mention 扩展定义
 *
 * 定义 mention 节点的结构、属性、渲染方式和插件
 */

import { Node, mergeAttributes } from '@tiptap/core'
import { createMentionSuggestionPlugin } from './plugin'
import { EXTENSION_NAMES } from '../constants'
import type { SenderMentionOptions } from '../types'
import { mentionCommands } from './commands'

/**
 * Mention 扩展定义
 */
export const BaseMention = Node.create<SenderMentionOptions>({
  name: EXTENSION_NAMES.MENTION,

  // 节点配置
  group: 'inline',
  inline: true,
  atom: true, // 不可编辑，作为整体
  selectable: true,
  draggable: false,

  // 节点属性
  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-id'),
        renderHTML: (attributes) => {
          if (!attributes.id) {
            return {}
          }
          return {
            'data-id': attributes.id,
          }
        },
      },
      label: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-label'),
        renderHTML: (attributes) => {
          if (!attributes.label) {
            return {}
          }
          return {
            'data-label': attributes.label,
          }
        },
      },
      value: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-value'),
        renderHTML: (attributes) => {
          if (!attributes.value) {
            return {}
          }
          return {
            'data-value': attributes.value,
          }
        },
      },
    }
  },

  // HTML 解析
  parseHTML() {
    return [
      {
        tag: 'span[data-mention]',
      },
    ]
  },

  // HTML 渲染
  renderHTML({ node, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(this.options.HTMLAttributes || {}, HTMLAttributes, {
        'data-mention': '',
        'data-id': node.attrs.id as string,
        'data-label': node.attrs.label as string,
        'data-value': node.attrs.value as string,
      }),
      `${this.options.char}${node.attrs.label as string}`,
    ]
  },

  renderText({ node }) {
    return `${this.options.char}${node.attrs.label as string}`
  },

  // 添加 Suggestion 插件
  addProseMirrorPlugins() {
    return [
      createMentionSuggestionPlugin({
        editor: this.editor,
        char: this.options.char,
        items: () => (typeof this.options.items === 'function' ? this.options.items() : this.options.items),
        view: this.options.view,
        allowSpaces: this.options.allowSpaces || false,
      }),
    ]
  },

  // 配置选项
  addOptions() {
    return {
      items: [],
      char: '@',
    }
  },

  // 自定义命令
  addCommands() {
    return mentionCommands
  },
})
