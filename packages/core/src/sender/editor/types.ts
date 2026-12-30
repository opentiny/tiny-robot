import type { AnyExtension } from '@tiptap/core'

export interface SenderEditorExtensionOptions {
  placeholder?: string | (() => string)
  extensions?: readonly AnyExtension[]
}
