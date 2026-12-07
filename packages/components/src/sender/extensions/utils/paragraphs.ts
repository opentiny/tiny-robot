import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { NODE_TYPE_NAMES } from '../constants'

export function forEachParagraph(node: ProseMirrorNode, callback: (paragraph: ProseMirrorNode) => void): void {
  if (node.type.name === NODE_TYPE_NAMES.PARAGRAPH) {
    callback(node)
    return
  }

  node.forEach((child) => forEachParagraph(child, callback))
}
