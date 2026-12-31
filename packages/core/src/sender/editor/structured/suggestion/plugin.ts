import type { Editor } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'
import type { PluginView } from '@tiptap/pm/state'
import { isImeKeyEvent } from '../../ime'
import { PLUGIN_KEY_NAMES } from '../constants'
import { syncAutoComplete } from './filter'
import type { SenderSuggestionItem, SuggestionState } from '../types'

/**
 * 插件 Key，用于访问插件状态
 */
export const SuggestionPluginKey = new PluginKey<SuggestionState>(PLUGIN_KEY_NAMES.SUGGESTION)
const emptyState = (): SuggestionState => ({
  active: false,
  range: null,
  query: '',
  filteredSuggestions: [],
  selectedIndex: -1,
  autoCompleteText: '',
  showTabIndicator: false,
})
export function closeSuggestion(view: EditorView): void {
  view.dispatch(view.state.tr.setMeta(SuggestionPluginKey, { type: 'close' }))
}
export function setSuggestionIndex(view: EditorView, index: number): void {
  view.dispatch(view.state.tr.setMeta(SuggestionPluginKey, { type: 'updateIndex', index }))
}
/**
 * 选中并关闭建议列表
 */
export function selectSuggestion(
  view: EditorView,
  editor: Editor,
  item?: SenderSuggestionItem,
  onSelect?: (item: SenderSuggestionItem) => void | false,
): boolean {
  const state = SuggestionPluginKey.getState(view.state)
  const selected = item ?? state?.filteredSuggestions[state.selectedIndex]
  if (!state?.range || !selected) return false
  /**
   * 插入建议内容
   */
  // 触发回调，返回 false 可阻止默认回填
  if (onSelect?.(selected) !== false) editor.commands.setContent(selected.content)
  editor.commands.focus()
  closeSuggestion(view)
  return true
}
export interface SenderSuggestionPluginOptions {
  editor: Editor
  items: () => SenderSuggestionItem[]
  activeSuggestionKeys?: string[]
  showAutoComplete?: boolean
  filterFn?: (items: SenderSuggestionItem[], query: string) => SenderSuggestionItem[]
  onSelect?: (item: SenderSuggestionItem) => void | false
  view?: (view: EditorView) => PluginView
}
export function createSenderSuggestionPlugin(options: SenderSuggestionPluginOptions): Plugin {
  let dismissedQuery: string | null = null
  return new Plugin({
    key: SuggestionPluginKey,
    state: {
      init: emptyState,
      apply(tr, state) {
        // 检查是否有 meta 更新
        const meta = tr.getMeta(SuggestionPluginKey)
        // 关闭建议列表
        if (meta?.type === 'close') {
          dismissedQuery = state.query
          return emptyState()
        }
        // 更新选中索引
        if (meta?.type === 'updateIndex') {
          const item = state.filteredSuggestions[meta.index]
          const complete = item ? syncAutoComplete(item.content, state.query) : { text: '', showTab: false }
          return {
            ...state,
            selectedIndex: meta.index,
            autoCompleteText: complete.text,
            showTabIndicator: complete.showTab,
          }
        }
        // 文档和选区都未变化且没有 update meta 时，保持状态
        if (!tr.docChanged && !tr.selectionSet && meta?.type !== 'update') return state
        // 全局模式：提取完整文本
        /**
         * 获取当前查询文本
         */
        // 获取当前查询文本
        const query = tr.doc.textContent.trim()
        if (dismissedQuery !== null) {
          if (query === dismissedQuery) return state
          dismissedQuery = null
        }
        // ✅ 如果输入框为空，关闭建议列表（所有模式都适用）
        if (!query) return emptyState()
        // 过滤建议项
        /**
         * 过滤建议项
         */
        const items = options.items()
        // 如果提供了 filterFn，使用自定义过滤
        // 否则不过滤，直接返回所有项
        const filteredSuggestions = options.filterFn ? options.filterFn(items, query) : items
        // 如果没有匹配项，关闭建议列表
        if (!filteredSuggestions.length) return emptyState()
        // 计算补全文本
        /**
         * 计算补全文本
         */
        const complete = syncAutoComplete(filteredSuggestions[0].content, query)
        return {
          active: true,
          range: { from: 0, to: tr.doc.content.size },
          query,
          filteredSuggestions,
          selectedIndex: 0,
          autoCompleteText: complete.text,
          showTabIndicator: complete.showTab,
        }
      },
    },
    props: {
      /**
       * 创建自动补全装饰器
       */
      decorations(state) {
        const current = SuggestionPluginKey.getState(state)
        // 在全局模式下，只有当光标在文档末尾时才显示补全提示
        // 这样可以避免用户移动光标时出现补全文本插入到中间的问题
        if (
          options.showAutoComplete === false ||
          !current?.active ||
          !current.autoCompleteText ||
          !current.range ||
          state.selection.$head.pos < state.doc.content.size - 1
        )
          return DecorationSet.empty
        // 创建补全提示元素
        const widget = Decoration.widget(
          state.selection.$head.pos,
          (view) => {
            const document = view.dom.ownerDocument
            const container = document.createElement('span')
            container.className = 'suggestion-autocomplete'
            container.contentEditable = 'false'
            // 补全文本
            const text = document.createElement('span')
            text.className = 'autocomplete-text'
            text.textContent = current.autoCompleteText
            container.appendChild(text)
            // Tab 提示
            if (current.showTabIndicator) {
              const tab = document.createElement('span')
              tab.className = 'tab-hint'
              tab.textContent = 'TAB'
              container.appendChild(tab)
            }
            return container
          },
          { side: 1 },
        )
        return DecorationSet.create(state.doc, [widget])
      },
      handleKeyDown(view, event) {
        if (isImeKeyEvent(event, view)) return false
        const state = SuggestionPluginKey.getState(view.state)
        if (!state?.active) return false
        // Tab 键：应用自动补全
        if (event.key === 'Tab' && state.autoCompleteText) {
          event.preventDefault()
          selectSuggestion(view, options.editor, undefined, options.onSelect)
          return true
        }
        // ↑↓ 键：导航
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault()
          // 计算新索引（循环）
          const length = state.filteredSuggestions.length
          // 更新状态
          setSuggestionIndex(view, (state.selectedIndex + (event.key === 'ArrowDown' ? 1 : -1) + length) % length)
          return true
        }
        // 快捷键选中建议项
        if (event.key !== 'Tab' && (options.activeSuggestionKeys ?? ['Enter']).includes(event.key)) {
          event.preventDefault()
          selectSuggestion(view, options.editor, undefined, options.onSelect)
          return true
        }
        // Esc 键：关闭
        if (event.key === 'Escape') {
          event.preventDefault()
          closeSuggestion(view)
          return true
        }
        return false
      },
    },
    view: options.view,
  })
}
