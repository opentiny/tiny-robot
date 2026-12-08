import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { getTextBetween, getTextSerializersFromSchema, type Editor, type TextSerializer } from '@tiptap/core'
import { NODE_TYPE_NAMES } from '../constants'

interface ParagraphTextOptions {
  blockSeparator?: string
  textSerializers?: Record<string, TextSerializer>
}

export function forEachParagraph(
  node: ProseMirrorNode,
  callback: (paragraph: ProseMirrorNode, position: number) => void,
  position = -1,
): void {
  if (node.type.name === NODE_TYPE_NAMES.PARAGRAPH) {
    callback(node, position)
    return
  }

  node.forEach((child, offset) => forEachParagraph(child, callback, position + 1 + offset))
}

export function getTextFromParagraphs(editor: Editor, options: ParagraphTextOptions = {}): string {
  const blockSeparator = options.blockSeparator ?? '\n'
  const textSerializers = {
    ...getTextSerializersFromSchema(editor.schema),
    ...options.textSerializers,
  }
  const paragraphs: string[] = []

  forEachParagraph(editor.state.doc, (paragraph, position) => {
    const from = position + 1
    paragraphs.push(
      getTextBetween(
        editor.state.doc,
        { from, to: from + paragraph.content.size },
        { blockSeparator, textSerializers },
      ),
    )
  })

  return paragraphs.join(blockSeparator)
}
