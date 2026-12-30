import type { QuickAssistLocalePack } from '../zh-CN/quick-assist.js'

export const quickAssistEnUS: QuickAssistLocalePack = Object.freeze({
  locale: 'en-US',
  messages: Object.freeze({
    quickAssist: Object.freeze({
      triggerLabel: 'AI Quick Assist',
      inputPlaceholder: 'Tell AI what you want to do',
      inputAriaLabel: 'Enter your question',
      submitLabel: 'Send question',
      maxLengthExceededMessage: 'Character limit exceeded',
      maxTextLengthExceededMessage: 'Selected text exceeds limit',
      suggestionsAriaLabel: 'Suggested questions',
      loading: 'Loading suggestions…',
      empty: 'No suggestions',
      error: 'Failed to load suggestions',
    }),
  }),
})

export default quickAssistEnUS
