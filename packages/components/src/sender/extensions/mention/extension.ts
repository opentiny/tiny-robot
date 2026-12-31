/**
 * Mention 扩展定义
 *
 * 定义 mention 节点的结构、属性、渲染方式和插件
 */

import { BaseMention, MentionPluginKey } from '@opentiny/tiny-robot-core/sender/editor'
import { VueNodeViewRenderer } from '@tiptap/vue-3'
import { watch, isRef, type WatchStopHandle } from 'vue'
import MentionView from './components/mention-view.vue'
import { createSuggestionPlugin } from './plugin'
import type { MentionOptions } from './types'
import './index.less'

/**
 * Mention 扩展定义
 */
export const Mention = BaseMention.extend<MentionOptions>({
  // 使用 Vue 组件渲染
  addNodeView() {
    // @ts-expect-error - Vue SFC type compatibility
    return VueNodeViewRenderer(MentionView)
  },

  // 添加 storage 用于存储实例状态
  addStorage() {
    return {
      watchStopHandle: null as WatchStopHandle | null,
    }
  },

  onCreate() {
    const { items } = this.options

    // 如果是响应式数据，监听变化
    if (isRef(items)) {
      // 保存到实例 storage
      this.storage.watchStopHandle = watch(
        items,
        () => {
          // 触发一次事务，使插件重新计算状态
          // 使用 MentionPluginKey 而非字符串，确保插件能正确接收更新
          const tr = this.editor.state.tr
          tr.setMeta(MentionPluginKey, { type: 'mention-update' })
          this.editor.view.dispatch(tr)
        },
        { deep: true },
      )
    }
  },

  onDestroy() {
    if (this.storage.watchStopHandle) {
      this.storage.watchStopHandle()
      this.storage.watchStopHandle = null
    }
  },

  // 添加 Suggestion 插件
  addProseMirrorPlugins() {
    return [
      createSuggestionPlugin({
        editor: this.editor,
        char: this.options.char,
        items: this.options.items,
        allowSpaces: this.options.allowSpaces || false,
      }),
    ]
  },
})
