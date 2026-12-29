import { countGraphemes as countGraphemesFallback } from 'unicode-segmenter/grapheme'

export interface SenderContentInput {
  hasEditorContent: boolean
  hasRegisteredContent: boolean
  hasExternalContent: boolean
}

export interface SenderSubmissionInput extends SenderContentInput {
  characterCount: number
  maxLength?: number
  disabled: boolean
  loading: boolean
  submitDisabled: boolean
}

export interface SenderSubmitButtonInput {
  submitDisabled: boolean
  canSubmit: boolean
  loading: boolean
}

export interface SenderClearButtonInput {
  clearable: boolean
  hasEditorContent: boolean
  loading: boolean
  clearDisabled: boolean
}

export interface SenderDefaultActionsInput {
  hasContent: boolean
  loading: boolean
  alwaysShowSubmit: boolean
  hasPrependActions: boolean
  showClearButton: boolean
}

export interface SenderWordCounterInput {
  showWordLimit: boolean
  maxLength?: number
}

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null

export function countGraphemes(text: string): number {
  if (!text) return 0
  if (graphemeSegmenter) {
    let count = 0
    for (const _segment of graphemeSegmenter.segment(text)) {
      count++
    }
    return count
  }
  return countGraphemesFallback(text)
}

export function hasSenderEditorContent(text: string, hasMention: boolean): boolean {
  return text.trim().length > 0 || hasMention
}

export function hasSenderContent(input: SenderContentInput): boolean {
  return input.hasEditorContent || input.hasRegisteredContent || input.hasExternalContent
}

export function isSenderOverLimit(characterCount: number, maxLength?: number): boolean {
  if (!maxLength) return false
  return characterCount > maxLength
}

export function canSubmitSender(input: SenderSubmissionInput): boolean {
  return (
    !input.disabled &&
    !input.loading &&
    hasSenderContent(input) &&
    (!input.maxLength || input.characterCount <= input.maxLength) &&
    !input.submitDisabled
  )
}

export function getSenderSubmitButtonState(input: SenderSubmitButtonInput): {
  isDisabled: boolean
  action: 'none' | 'cancel' | 'submit'
} {
  const isDisabled = input.submitDisabled || (!input.canSubmit && !input.loading)
  return { isDisabled, action: isDisabled ? 'none' : input.loading ? 'cancel' : 'submit' }
}

export function getSenderClearButtonState(input: SenderClearButtonInput): { isDisabled: boolean; show: boolean } {
  return {
    isDisabled: input.clearDisabled,
    show: input.clearable && input.hasEditorContent && !input.loading && !input.clearDisabled,
  }
}

export function getSenderDefaultActionsState(input: SenderDefaultActionsInput): {
  showSubmitButton: boolean
  showActionGroup: boolean
  showDefaultActions: boolean
} {
  const showSubmitButton = input.hasContent || input.loading || input.alwaysShowSubmit
  const showActionGroup = input.hasPrependActions || input.showClearButton
  return { showSubmitButton, showActionGroup, showDefaultActions: input.hasPrependActions || showSubmitButton }
}

export function shouldShowSenderWordCounter(input: SenderWordCounterInput): boolean {
  return input.showWordLimit && input.maxLength !== undefined
}
