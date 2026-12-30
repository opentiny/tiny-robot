/**
 * Tiptap 扩展统一导出
 */

// ===== Mention =====
export { Mention, mention } from './mention'
export type { MentionAttrs, MentionOptions, MentionItem, MentionStructuredItem } from './mention'

// ===== Suggestion =====
export { Suggestion, suggestion } from './suggestion'
export type {
  SenderSuggestionItem,
  SuggestionOptions,
  SuggestionState,
  SuggestionTextPart,
  HighlightFunction,
} from './suggestion'

// ===== Template =====
export { Template, template } from './template'
export type { TemplateAttrs, TemplateOptions } from './template'
