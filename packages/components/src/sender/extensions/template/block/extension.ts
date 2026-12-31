/**
 * TemplateBlock 扩展定义（可编辑块）
 */

import { Node, mergeAttributes } from '@tiptap/core'
import { VueNodeViewRenderer } from '@tiptap/vue-3'
import { watch, isRef } from 'vue'
import type { TemplateOptions } from '../types'
import TemplateBlockView from './template-block-view.vue'
import { ensureZeroWidthChars, keyboardNavigationPlugin, pasteHandlerPlugin } from './plugins'
import { NODE_TYPE_NAMES } from '../../constants'

/**
 * TemplateBlock 节点定义（可编辑块）
 */
export const TemplateBlock = Node.create<TemplateOptions>({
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

  onCreate() {
    const { items } = this.options

    if (items && isRef(items)) {
      watch(
        items,
        () => {
          const currentItems = isRef(items) ? items.value : items
          if (currentItems !== null && currentItems !== undefined) {
            this.editor.commands.setTemplateData(currentItems)
            this.editor.commands.focusFirstTemplate()
          }
        },
        { deep: true, immediate: true },
      )
    }
  },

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

    return node.textBetween(from, Math.max(from, to), '', '').replace(/\u200B/g, '')
  },

  // 使用 Vue 组件渲染
  addNodeView() {
    // @ts-expect-error - Vue SFC type compatibility
    const renderNodeView = VueNodeViewRenderer(TemplateBlockView)
    return (props) => {
      const nodeView = renderNodeView(props)
      const ignoreMutation = nodeView.ignoreMutation?.bind(nodeView)
      nodeView.ignoreMutation = (mutation) => {
        // 删空组合文本可能移除内容容器，必须让 ProseMirror 重新解析并重建。
        if (
          mutation.type === 'childList' &&
          Array.from(mutation.removedNodes).some(
            (node) => node instanceof HTMLElement && node.hasAttribute('data-node-view-content'),
          )
        ) {
          return false
        }
        return ignoreMutation?.(mutation) ?? false
      }
      return nodeView
    }
  },

  // 添加插件
  addProseMirrorPlugins() {
    return [ensureZeroWidthChars(), keyboardNavigationPlugin(), pasteHandlerPlugin()]
  },
})
