/**
 * Suggestion 插件类型定义
 *
 * 包含建议项、高亮、插件配置和状态等类型定义
 */
import type { SenderSuggestionItem, SuggestionState } from '@opentiny/tiny-robot-core/sender/editor'
export type {
  HighlightFunction,
  SenderSuggestionItem,
  SuggestionState,
  SuggestionTextPart,
} from '@opentiny/tiny-robot-core/sender/editor'

import type { Ref } from 'vue'

/**
 * 插件配置选项
 */
export interface SuggestionOptions {
  /**
   * 建议项列表（可选）
   *
   * 不传或传空数组时，建议功能不会显示
   *
   * @default []
   *
   * @example
   * ```typescript
   * const items = ref([
   *   { content: 'ECS-云服务器' },
   *   { content: 'RDS-数据库' }
   * ])
   * ```
   */
  items?: SenderSuggestionItem[] | Ref<SenderSuggestionItem[]>

  /**
   * 自定义过滤函数（可选）
   *
   * - 不传：不过滤，直接显示所有项
   * - 传入：使用自定义过滤逻辑
   *
   * @default undefined（不过滤）
   *
   * @example 模糊匹配过滤
   * ```typescript
   * filterFn: (items, query) => {
   *   return items.filter(item =>
   *     item.content.toLowerCase().includes(query.toLowerCase())
   *   )
   * }
   * ```
   *
   * @example 前缀匹配过滤
   * ```typescript
   * filterFn: (items, query) => {
   *   return items.filter(item =>
   *     item.content.toLowerCase().startsWith(query.toLowerCase())
   *   )
   * }
   * ```
   */
  filterFn?: (suggestions: SenderSuggestionItem[], query: string) => SenderSuggestionItem[]

  /**
   * 选中建议项的按键
   *
   * 注意：Tab 键用于自动补全，不受此配置控制
   *
   * @default ['Enter']
   *
   * @example 只允许 Enter 选中
   * ```typescript
   * activeSuggestionKeys: ['Enter']
   * ```
   *
   * @example 允许 Enter 和 Space 选中
   * ```typescript
   * activeSuggestionKeys: ['Enter', ' ']  // 注意：空格键是 ' '
   * ```
   *
   * @example 禁用所有选中按键（只能点击）
   * ```typescript
   * activeSuggestionKeys: []
   * ```
   */
  activeSuggestionKeys?: string[]

  /**
   * 弹窗宽度
   *
   * @default 400
   */
  popupWidth?: number | string

  /**
   * 是否显示自动补全提示
   *
   * @default true
   */
  showAutoComplete?: boolean

  /**
   * 选中建议项的回调
   *
   * @param item - 选中的建议项（包含完整的 SenderSuggestionItem 信息）
   * @returns 返回 false 可阻止默认回填行为
   *
   * @example 默认行为（自动回填）
   * ```typescript
   * onSelect: (item) => {
   *   console.log('Selected:', item)
   *   // 不返回 false，内容会自动回填
   * }
   * ```
   *
   * @example 阻止默认行为并自定义回填
   * ```typescript
   * onSelect: (item) => {
   *   editor.commands.setContent(`前缀-${item.content}-后缀`)
   *   return false // 阻止默认回填
   * }
   * ```
   *
   * @example 条件性阻止
   * ```typescript
   * onSelect: (item) => {
   *   if (item.data?.needsValidation) {
   *     validateAndFill(item)
   *     return false
   *   }
   *   // 否则使用默认回填
   * }
   * ```
   */
  onSelect?: (item: SenderSuggestionItem) => void | false
}

/**
 * 插件 Key 类型
 *
 * 用于访问插件状态
 */
export interface SuggestionPluginKeyType {
  getState: (state: EditorState) => SuggestionState | undefined
}

/**
 * EditorState 类型（来自 @tiptap/pm/state）
 */
export interface EditorState {
  doc: unknown
  selection: unknown
  storedMarks: unknown
  schema: unknown
  [key: string]: unknown
}
