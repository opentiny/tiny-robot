/**
 * TemplateBlock 扩展定义（可编辑块）
 */

import { Node, mergeAttributes } from '@tiptap/core'
import type { SenderTemplateOptions } from '../../types'
import { ensureZeroWidthChars, keyboardNavigationPlugin, pasteHandlerPlugin } from './plugins'
import { NODE_TYPE_NAMES, ZERO_WIDTH_CHAR } from '../../constants'

/**
 * TemplateBlock 节点定义（可编辑块）
 */
export const BaseTemplateBlock = Node.create<SenderTemplateOptions>({
  name: NODE_TYPE_NAMES.TEMPLATE_BLOCK,

  // 节点配置
  group: 'inline',
  inline: true,
  content: 'text*', // 允许内部有文本内容
  atom: false, // 不是 atom 节点，允许光标进入
  selectable: true,
  draggable: false,
  // 字段内以文本保存换行，DOM 重解析时必须保留这些换行。
  whitespace: 'pre',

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
      content: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-content') || element.textContent,
        renderHTML: (attributes) => {
          return {
            'data-content': attributes.content,
          }
        },
      },
    }
  },

  // HTML 解析
  parseHTML() {
    return [
      {
        tag: 'span[data-template]',
      },
    ]
  },

  // HTML 渲染
  renderHTML({ node, HTMLAttributes }) {
    const content = node.textContent || ''
    return [
      'span',
      mergeAttributes(this.options.HTMLAttributes || {}, HTMLAttributes, {
        'data-template': '',
        'data-id': node.attrs.id as string,
        'data-content': content,
      }),
      content,
    ]
  },

  renderText(props) {
    const { node, pos } = props
    const range = (props as typeof props & { range: { from: number; to: number } }).range
    const from = Math.max(0, range.from - pos - 1)
    const to = Math.min(node.content.size, range.to - pos - 1)

    return node.textBetween(from, Math.max(from, to), '', '').replaceAll(ZERO_WIDTH_CHAR, '')
  },

  // 添加插件
  addProseMirrorPlugins() {
    return [ensureZeroWidthChars(), keyboardNavigationPlugin(), pasteHandlerPlugin()]
  },
})
