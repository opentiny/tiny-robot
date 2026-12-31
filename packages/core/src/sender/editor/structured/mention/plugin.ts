import type { Editor } from '@tiptap/core'
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'
import type { PluginView } from '@tiptap/pm/state'
import { isImeKeyEvent } from '../../ime'
import { generateId } from '../utils/id-generator'
import { PLUGIN_KEY_NAMES } from '../constants'
import { findTextRange, getTextRun } from '../utils/position'
import type { MentionItem, MentionSuggestionState } from '../types'

export const MentionPluginKey = new PluginKey<MentionSuggestionState>(PLUGIN_KEY_NAMES.MENTION)
const emptyState = (): MentionSuggestionState => ({
  active: false,
  range: null,
  query: '',
  filteredItems: [],
  selectedIndex: 0,
})

export function closeMention(view: EditorView): void {
  view.dispatch(view.state.tr.setMeta(MentionPluginKey, { type: 'close' }))
}
// 暴露方法给插件
export function setMentionIndex(view: EditorView, index: number): void {
  view.dispatch(view.state.tr.setMeta(MentionPluginKey, { type: 'updateIndex', index }))
}
/**
 * 插入 mention
 */
export function insertMention(view: EditorView, range: { from: number; to: number }, item: MentionItem): void {
  const { state } = view
  const node = state.schema.nodes.mention.create({
    id: item.id || generateId('mention'),
    label: item.label,
    value: item.value || '',
  })
  // 创建空格文本节点
  const space = state.schema.text(' ')
  // 删除触发文本（包括触发字符）
  const tr = state.tr.delete(range.from, range.to)
  // 插入 mention 节点和空格
  tr.insert(range.from, [node, space])
  // 设置光标到空格之后（mention 节点 + 空格 = +2）
  tr.setSelection(TextSelection.create(tr.doc, range.from + 2))
  // 滚动到视图
  tr.scrollIntoView()
  view.dispatch(tr)
  view.focus()
}
export function selectMention(view: EditorView, item?: MentionItem): boolean {
  const state = MentionPluginKey.getState(view.state)
  const selected = item ?? state?.filteredItems[state.selectedIndex]
  if (!state?.range || !selected) return false
  insertMention(view, state.range, selected)
  return true
}
export interface MentionPluginOptions {
  editor: Editor
  char: string
  items: () => MentionItem[]
  allowSpaces: boolean
  view?: (view: EditorView) => PluginView
}
/**
 * 过滤提及项列表
 */
function filterItems(items: MentionItem[], query: string): MentionItem[] {
  if (!query) {
    return items
  }

  const lowerQuery = query.toLowerCase()

  return items.filter((item) => {
    // 匹配标签
    if (item.label.toLowerCase().includes(lowerQuery)) {
      return true
    }

    // 匹配关联值
    if (item.value?.toLowerCase().includes(lowerQuery)) {
      return true
    }

    return false
  })
}

export function createMentionSuggestionPlugin(options: MentionPluginOptions): Plugin {
  return new Plugin({
    key: MentionPluginKey,
    state: {
      init: emptyState,
      apply(tr, state) {
        // 检查是否有 meta 更新
        const meta = tr.getMeta(MentionPluginKey)
        // 关闭弹窗
        if (meta?.type === 'close') return emptyState()
        // 内部管理选中索引
        if (meta?.type === 'updateIndex')
          return { ...state, selectedIndex: Math.max(0, Math.min(meta.index, state.filteredItems.length - 1)) }
        // 如果文档没有变化，保持状态
        if (!tr.docChanged && !tr.selectionSet && (meta?.type !== 'mention-update' || !state.range)) return state
        // 查找触发
        const { $from } = tr.selection
        const index = $from.index()
        if (!$from.parent.canReplaceWith(index, index, tr.doc.type.schema.nodes.mention)) return emptyState()
        const match = findTextRange(tr.selection, options.char, options.allowSpaces)
        if (!match) return emptyState()
        const { range, query } = match
        // 光标移到查询中间时，保留同一触发字符已匹配的范围，筛选仍使用光标前缀。
        if (state.active && state.range) {
          const start = tr.mapping.mapResult(state.range.from, 1)
          const end = tr.mapping.map(state.range.to, -1)
          if (
            !start.deleted &&
            start.pos === range.from &&
            end > range.to &&
            end <= $from.start() + getTextRun($from).to
          ) {
            const suffix = tr.doc.textBetween(range.to, end)
            if (!suffix.includes(options.char) && (options.allowSpaces || !suffix.includes(' '))) range.to = end
          }
        }
        // 过滤提及项
        const filteredItems = filterItems(options.items(), query)
        // 监听提及项列表变化，重置索引
        return { active: filteredItems.length > 0, range, query, filteredItems, selectedIndex: 0 }
      },
    },
    props: {
      // 装饰器：高亮触发区域
      decorations(state) {
        const current = MentionPluginKey.getState(state)
        return current?.active && current.range
          ? DecorationSet.create(state.doc, [
              Decoration.inline(current.range.from, current.range.to, { class: 'mention-trigger' }),
            ])
          : DecorationSet.empty
      },
      // 键盘处理
      // 键盘导航处理（暴露给插件调用）
      handleKeyDown(view, event) {
        if (isImeKeyEvent(event, view)) return false
        const state = MentionPluginKey.getState(view.state)
        const { $from } = view.state.selection
        // 浏览器可能将末尾空格和相邻的不可编辑节点一起删除。
        if (
          event.key === 'Backspace' &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          view.state.selection.empty &&
          $from.nodeBefore?.text === ' ' &&
          $from.doc.resolve($from.pos - 1).nodeBefore?.type.name === 'mention'
        ) {
          event.preventDefault()
          view.dispatch(view.state.tr.delete($from.pos - 1, $from.pos).scrollIntoView())
          return true
        }
        // 处理 Backspace：检测是否在 mention 节点右侧
        // 检查光标前面是否是 mention 节点
        if (event.key === 'Backspace' && view.state.selection.empty && $from.nodeBefore?.type.name === 'mention') {
          event.preventDefault()
          const pos = $from.pos - $from.nodeBefore.nodeSize
          // 删除 mention 节点
          const tr = view.state.tr.delete(pos, $from.pos)
          // 插入触发字符（统一行为：第一次删除转换为 @，第二次删除才删除 @）
          tr.insertText(options.char, pos)
          // 设置光标位置到触发字符后面
          tr.setSelection(TextSelection.create(tr.doc, pos + options.char.length))
          view.dispatch(tr)
          // 聚焦编辑器
          view.focus()
          return true
        }
        // 如果建议面板未激活，不处理其他键盘事件
        if (!state?.active) return false
        // Esc 关闭
        if (event.key === 'Escape') {
          event.preventDefault()
          closeMention(view)
          return true
        }
        // ArrowUp 和 ArrowDown：交给组件处理
        // 迁移后组件从共享状态读取索引。
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault()
          setMentionIndex(view, state.selectedIndex + (event.key === 'ArrowDown' ? 1 : -1))
          return true
        }
        // Enter 或 Tab：选择当前高亮的提及项
        if (event.key === 'Enter' || event.key === 'Tab') {
          event.preventDefault()
          // 尝试通过组件方法选择
          // 如果组件方法不可用，直接选择第一个提及项（fallback）
          // 迁移后统一从插件状态读取索引，初始索引为 0。
          selectMention(view)
          return true
        }
        // 其他键不处理
        return false
      },
    },
    view: options.view,
  })
}
