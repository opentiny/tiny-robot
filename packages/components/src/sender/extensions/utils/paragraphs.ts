import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { getTextBetween, getTextSerializersFromSchema, type Editor, type TextSerializer } from '@tiptap/core'
import { NODE_TYPE_NAMES } from '../constants'

interface ParagraphTextOptions {
  blockSeparator?: string
  textSerializers?: Record<string, TextSerializer>
  range?: { from: number; to: number }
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
  const range = options.range ?? { from: 0, to: editor.state.doc.content.size }
  const schemaTextSerializers = {
    ...getTextSerializersFromSchema(editor.schema),
    ...options.textSerializers,
  }
  const textSerializers: Record<string, TextSerializer> = Object.fromEntries(
    Object.entries(schemaTextSerializers).map(([name, serializer]) => [
      name,
      (props: Parameters<TextSerializer>[0]) => serializer({ ...props, range }),
    ]),
  )
  const textBlocks: string[] = []

  const visit = (node: ProseMirrorNode, position: number) => {
    if (position >= range.to || position + node.nodeSize <= range.from) return
    const hasTextSerializer = node.isBlock && textSerializers[node.type.name]
    if (node.isTextblock || hasTextSerializer) {
      textBlocks.push(
        getTextBetween(
          editor.state.doc,
          { from: Math.max(position, range.from), to: Math.min(position + node.nodeSize, range.to) },
          { blockSeparator, textSerializers },
        ),
      )
      return
    }

    node.forEach((child, offset) => visit(child, position + 1 + offset))
  }

  editor.state.doc.forEach((node, offset) => visit(node, offset))

  return textBlocks.join(blockSeparator)
}
