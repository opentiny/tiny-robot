import { closeHistory } from '@tiptap/pm/history'
import { Fragment, Slice } from '@tiptap/pm/model'
import type { EditorView } from '@tiptap/pm/view'

export function handleSenderPlainTextPaste(
  view: EditorView,
  event: ClipboardEvent,
  mode: 'single' | 'multiple',
  preserveLineBreaksIn?: string,
): boolean {
  const text = event.clipboardData?.getData('text/plain')
  if (!text) return false

  // Normalize platform line endings before applying the single-line behavior.
  const normalizedText = text.replace(/\r\n?/g, '\n')
  const processedText = mode === 'single' ? normalizedText.replace(/\n/g, ' ') : normalizedText

  // 插入纯文本
  const { schema, tr, selection } = view.state
  const { $from, $to } = selection
  const multiline = processedText.includes('\n')
  const keepInParent = $from.sameParent($to) && $from.parent.type.name === preserveLineBreaksIn
  if (multiline) closeHistory(tr)

  if (multiline && !keepInParent) {
    const paragraphs = processedText
      .split('\n')
      .map((line) => schema.nodes.paragraph.create(null, line ? schema.text(line) : null))
    tr.replaceSelection(new Slice(Fragment.fromArray(paragraphs), 1, 1))
  } else {
    tr.insertText(processedText)
  }
  view.dispatch(tr)
  return true
}
