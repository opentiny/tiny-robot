import type { AnyExtension } from '@tiptap/core'
import type { EditorView } from '@tiptap/pm/view'
import type { PluginView } from '@tiptap/pm/state'

// ===== 类型定义 =====

/**
 * 提及项数据结构（用户侧）
 *
 * 用户传入的数据格式，id 可选，插件会自动生成
 */
export interface MentionItem {
  /**
   * 唯一标识（可选）
   *
   * 如果不提供，插件会自动生成
   */
  id?: string

  /**
   * 显示名称，如 "小小画家"（必传）
   */
  label: string

  /**
   * 关联值（必传）
   *
   * 可以是任意字符串值，如 AI 提示词、用户 ID、标签内容等
   */
  value: string

  /**
   * 图标（可选）
   */
  icon?: string
}

/**
 * 结构化数据项（提交时返回）
 *
 * 用于表示文本和 mention 的混合结构
 */
export type MentionStructuredItem =
  | {
      type: 'text'
      content: string
    }
  | {
      type: 'mention'
      content: string // 显示名称
      value: string // 关联值
    }

/**
 * Mention 节点属性（内部使用）
 *
 * ProseMirror 节点的属性，id 必填（由插件保证）
 */
export interface MentionAttrs {
  /**
   * 唯一标识（必填）
   *
   * 由插件自动生成或使用用户提供的值
   */
  id: string

  /**
   * 显示名称
   */
  label: string

  /**
   * 关联值（可选）
   */
  value?: string
}

/**
 * Mention Suggestion 插件状态
 */
export interface MentionSuggestionState {
  /**
   * 是否激活
   */
  active: boolean

  /**
   * 触发字符及查询的替换范围
   */
  range: { from: number; to: number } | null

  /**
   * 光标前用于筛选的查询文本
   */
  query: string

  /**
   * 过滤后的提及项列表
   */
  filteredItems: MentionItem[]

  selectedIndex: number
}

/**
 * 高亮文本片段
 */
export interface SuggestionTextPart {
  text: string
  isMatch: boolean
}

/**
 * 高亮函数类型
 *
 * @param suggestionText - 建议项文本
 * @param inputText - 用户输入文本
 * @returns 包含文本片段和匹配状态的数组
 */
export type HighlightFunction = (suggestionText: string, inputText: string) => SuggestionTextPart[]

/**
 * 建议项类型
 *
 * @example
 * ```typescript
 * // 自动匹配
 * { content: 'ECS-云服务器' }
 *
 * // 精确指定高亮
 * {
 *   content: 'ECS-云服务器',
 *   highlights: ['ECS', '云服务器']
 * }
 *
 * // 自定义高亮函数
 * {
 *   content: 'ECS-云服务器',
 *   highlights: (text, query) => [
 *     { text: 'ECS', isMatch: true },
 *     { text: '-云服务器', isMatch: false }
 *   ]
 * }
 * ```
 */
export interface SenderSuggestionItem {
  /**
   * 建议项内容（必填）
   */
  content: string

  /**
   * 显示标签（可选）
   *
   * 默认使用 content
   */
  label?: string

  /**
   * 高亮方式（可选）
   *
   * - undefined: 自动匹配（默认）
   * - string[]: 精确指定高亮片段
   * - function: 自定义高亮逻辑
   */
  highlights?: string[] | HighlightFunction

  /**
   * 自定义数据（可选）
   *
   * 用于扩展功能
   */
  data?: Record<string, unknown>
}

/**
 * 插件状态
 *
 * 管理建议列表的显示、过滤、选中等状态
 */
export interface SuggestionState {
  /**
   * 是否激活（有匹配的建议项）
   */
  active: boolean

  /**
   * 匹配范围
   *
   * 全局模式：整个文档范围
   * 字符模式：触发字符到光标的范围
   */
  range: { from: number; to: number } | null

  /**
   * 查询文本
   *
   * 全局模式：整个输入内容
   * 字符模式：触发字符后的文本
   */
  query: string

  /**
   * 过滤后的建议项
   */
  filteredSuggestions: SenderSuggestionItem[]

  /**
   * 当前选中的建议项索引
   *
   * -1 表示未选中
   */
  selectedIndex: number

  /**
   * 自动补全文本
   *
   * 选中项的剩余部分
   */
  autoCompleteText: string

  /**
   * 是否显示 Tab 提示
   */
  showTabIndicator: boolean
}

/**
 * 选择器选项
 */
export interface SelectOption {
  /**
   * 显示文本
   */
  label: string

  /**
   * 选择后的值
   */
  value: string

  /**
   * 自定义数据（可选）
   */
  data?: string
}

/**
 * 模板项（用户侧）
 *
 * 用户传入的模板数据格式
 * 组件内部会转换为 Tiptap 节点格式
 */
export type TemplateItem =
  | {
      /**
       * 模板 ID，可选
       * 如果不提供，组件会自动生成
       */
      id?: string

      /**
       * 类型：普通文本
       */
      type: 'text'

      /**
       * 内容
       */
      content: string
    }
  | {
      /**
       * 模板 ID，可选
       * 如果不提供，组件会自动生成
       */
      id?: string

      /**
       * 类型：模板块（可编辑）
       */
      type: 'block'

      /**
       * 内容
       */
      content: string
    }
  | {
      /**
       * 模板 ID，可选
       * 如果不提供，组件会自动生成
       */
      id?: string

      /**
       * 类型：选择器
       */
      type: 'select'

      /**
       * 内容（选中的值）
       */
      content: string

      /**
       * 占位文字（未选择时显示）
       */
      placeholder?: string

      /**
       * 选项列表
       */
      options?: SelectOption[]

      /**
       * 当前选中的值
       */
      value?: string
    }

/**
 * TemplateSelect 节点属性
 */
export interface TemplateSelectAttrs {
  /**
   * 唯一标识
   */
  id: string

  /**
   * 占位文字（未选择时显示）
   */
  placeholder: string

  /**
   * 选项列表
   */
  options: SelectOption[]

  /**
   * 当前选中的值（可选）
   */
  value?: string
}

/**
 * Template 节点属性
 */
export interface TemplateAttrs {
  /**
   * 模板块 ID
   */
  id: string

  /**
   * 模板块内容
   */
  content: string
}

/** 用于 Template 与 Mention 同时启用时保留混合节点数据。 */
export type StructuredDataItem = TemplateItem | MentionStructuredItem

export interface SenderMentionOptions {
  items: MentionItem[] | (() => MentionItem[])
  char: string
  allowSpaces?: boolean
  HTMLAttributes?: Record<string, unknown>
  view?: (view: EditorView) => PluginView
}

export interface SenderSuggestionOptions {
  items?: SenderSuggestionItem[] | (() => SenderSuggestionItem[])
  activeSuggestionKeys?: string[]
  showAutoComplete?: boolean
  filterFn?: (items: SenderSuggestionItem[], query: string) => SenderSuggestionItem[]
  onSelect?: (item: SenderSuggestionItem) => void | false
  view?: (view: EditorView) => PluginView
}

export interface SenderTemplateOptions {
  HTMLAttributes?: Record<string, unknown>
  blockExtension?: AnyExtension
  selectExtension?: AnyExtension
}

// ===== 模块扩展声明 =====

/**
 * 扩展 Tiptap Commands 接口
 *
 * 使 TypeScript 能够识别自定义命令
 */
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    mention: {
      /**
       * 插入 mention 节点
       */
      insertMention: (attrs: Partial<MentionAttrs>) => ReturnType

      /**
       * 删除 mention 节点
       */
      deleteMention: (id: string) => ReturnType
    }
  }
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    template: {
      /**
       * 设置模板数据（批量）
       */
      setTemplateData: (items: TemplateItem[]) => ReturnType

      /**
       * 插入模板块
       */
      insertTemplate: (attrs: Partial<TemplateAttrs>) => ReturnType

      /**
       * 聚焦到第一个模板块
       */
      focusFirstTemplate: () => ReturnType

      /**
       * 插入选择器
       */
      insertTemplateSelect: (attrs: Partial<TemplateSelectAttrs>) => ReturnType
    }
  }
}
