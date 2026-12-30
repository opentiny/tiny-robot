/**
 * Mention 扩展类型定义
 */

import type { Ref } from 'vue'
import type { MentionItem } from '@opentiny/tiny-robot-core/sender/editor'

export type { MentionAttrs, MentionItem, MentionStructuredItem } from '@opentiny/tiny-robot-core/sender/editor'

/**
 * Mention 配置选项
 */
export interface MentionOptions {
  /**
   * 提及项列表
   */
  items: MentionItem[] | Ref<MentionItem[]>

  /**
   * 触发字符，默认 '@'
   */
  char: string

  /**
   * 是否允许空格，默认 false
   */
  allowSpaces?: boolean

  /**
   * HTML 属性
   */
  HTMLAttributes?: Record<string, unknown>
}
