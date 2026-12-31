import { EXTENSION_NAMES } from './constants'
import type { Editor } from '@tiptap/core'
import type { EditorState } from '@tiptap/pm/state'
import { getMentionStructuredData, getTextWithMentions } from './mention/utils'
import { getCombinedStructuredData, getTemplateStructuredData, getTextWithTemplates } from './template/utils'
import { getTextFromParagraphs } from './utils/paragraphs'
import { MentionPluginKey } from './mention/plugin'
import { SuggestionPluginKey } from './suggestion/plugin'
import { TemplateSelectDropdownPluginKey } from './template/select/plugins'
import type { StructuredDataItem } from './types'

export function getSenderSubmission(editor: Editor): { text: string; structuredData?: StructuredDataItem[] } {
  const extensions = editor.extensionManager.extensions
  const template = extensions.some((extension) => extension.name === EXTENSION_NAMES.TEMPLATE)
  const mention = extensions.find((extension) => extension.name === EXTENSION_NAMES.MENTION)
  let items: StructuredDataItem[] = []
  let text: string
  // 结构化序列化为空时，也保留自定义节点的 renderText 输出。
  // Template（模板场景）
  if (template) {
    items = mention ? getCombinedStructuredData(editor) : getTemplateStructuredData(editor)
    text = getTextWithTemplates(editor, Boolean(mention))
  }
  // Mention（提及场景）
  else if (mention) {
    items = getMentionStructuredData(editor)
    text = getTextWithMentions(editor)
  } else {
    // 如果没有扩展，使用默认的纯文本
    text = getTextFromParagraphs(editor)
  }
  return { text, structuredData: items.length ? items : undefined }
}
export function isSenderStructuredPopupActive(state: EditorState): boolean {
  // 防御性检查：确保插件存在且状态激活
  return Boolean(
    MentionPluginKey.getState(state)?.active ||
    SuggestionPluginKey.getState(state)?.active ||
    TemplateSelectDropdownPluginKey.getState(state)?.isOpen,
  )
}
