import { Extension } from '@tiptap/core'
import { EXTENSION_NAMES } from '../constants'
import { createSenderSuggestionPlugin } from './plugin'
import type { SenderSuggestionOptions } from '../types'

export const BaseSuggestion = Extension.create<SenderSuggestionOptions>({
  name: EXTENSION_NAMES.SUGGESTION,
  addOptions() {
    return { items: [], activeSuggestionKeys: ['Enter'], showAutoComplete: true }
  },
  addProseMirrorPlugins() {
    return [
      createSenderSuggestionPlugin({
        ...this.options,
        editor: this.editor,
        items: () => (typeof this.options.items === 'function' ? this.options.items() : (this.options.items ?? [])),
      }),
    ]
  },
})
