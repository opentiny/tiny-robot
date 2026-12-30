/**
 * TemplateSelect 扩展定义
 */

import { BaseTemplateSelect } from '@opentiny/tiny-robot-core/sender/editor'
import { VueNodeViewRenderer } from '@tiptap/vue-3'
import type { TemplateOptions } from '../types'
import TemplateSelectView from './template-select-view.vue'

/**
 * TemplateSelect 节点定义
 */
export const TemplateSelect = BaseTemplateSelect.extend<TemplateOptions>({
  // 使用 Vue 组件渲染
  addNodeView() {
    // @ts-expect-error - Vue SFC type compatibility
    return VueNodeViewRenderer(TemplateSelectView)
  },
})
