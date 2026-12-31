export { createSenderEditorExtensions } from './extensions'
export { hasCompositionTransaction, isImeKeyEvent } from './ime'
export { handleSenderPlainTextPaste } from './paste'
export type { SenderEditorExtensionOptions } from './types'
export { EXTENSION_NAMES, NODE_TYPE_NAMES, TEMPLATE_ZERO_WIDTH_REPAIR, ZERO_WIDTH_CHAR } from './structured/constants'
/**
 * 共享工具函数统一导出
 */
export { isKey } from './structured/utils/keyboard'
export { findTextRange } from './structured/utils/position'
export { getTextFromParagraphs } from './structured/utils/paragraphs'
export { BaseMention } from './structured/mention/extension'
export {
  createMentionSuggestionPlugin,
  MentionPluginKey,
  selectMention,
  setMentionIndex,
} from './structured/mention/plugin'
export { getMentions } from './structured/mention/utils'
export { BaseTemplateBlock } from './structured/template/block/extension'
export { BaseTemplateSelect } from './structured/template/select/extension'
export { getTextWithTemplates } from './structured/template/utils'
export { getTemplateSelectKeyboardAction, TemplateSelectDropdownPluginKey } from './structured/template/select/plugins'
export {
  createSenderSuggestionPlugin,
  selectSuggestion,
  setSuggestionIndex,
  SuggestionPluginKey,
} from './structured/suggestion/plugin'
export { syncAutoComplete } from './structured/suggestion/filter'
export { processHighlights } from './structured/suggestion/highlight'
export { getSenderSubmission, isSenderStructuredPopupActive } from './structured/submission'
export { BaseTemplate } from './structured/template/extension'
export type {
  HighlightFunction,
  MentionAttrs,
  MentionItem,
  MentionStructuredItem,
  SelectOption,
  SenderSuggestionItem,
  StructuredDataItem,
  SuggestionState,
  SuggestionTextPart,
  TemplateAttrs,
  TemplateItem,
  TemplateSelectAttrs,
} from './structured/types'
