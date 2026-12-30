/**
 * TemplateBlock 扩展定义（可编辑块）
 */

import { BaseTemplateBlock } from '@opentiny/tiny-robot-core/sender/editor'
import { VueNodeViewRenderer } from '@tiptap/vue-3'
import { watch, isRef, type WatchStopHandle } from 'vue'
import type { TemplateOptions } from '../types'
import TemplateBlockView from './template-block-view.vue'

/**
 * TemplateBlock 节点定义（可编辑块）
 */
export const TemplateBlock = BaseTemplateBlock.extend<TemplateOptions, { stop?: WatchStopHandle }>({
  addStorage() {
    return { stop: undefined as WatchStopHandle | undefined }
  },

  onCreate() {
    const { items } = this.options

    if (items && isRef(items)) {
      this.storage.stop = watch(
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

  onDestroy() {
    this.storage.stop?.()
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
})
