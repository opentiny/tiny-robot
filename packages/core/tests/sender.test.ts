import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  canSubmitSender,
  countGraphemes,
  getSenderClearButtonState,
  getSenderDefaultActionsState,
  getSenderSubmitButtonState,
  hasSenderContent,
  hasSenderEditorContent,
  isSenderOverLimit,
  shouldShowSenderWordCounter,
} from '../src/sender'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('Sender derived rules', () => {
  it('checks trimmed text and Mention presence', () => {
    expect(hasSenderEditorContent('', false)).toBe(false)
    expect(hasSenderEditorContent('   ', false)).toBe(false)
    expect(hasSenderEditorContent(' text ', false)).toBe(true)
    expect(hasSenderEditorContent('', true)).toBe(true)
  })

  it('combines content sources without mutation', () => {
    const input = Object.freeze({ hasEditorContent: false, hasRegisteredContent: false, hasExternalContent: true })
    expect(hasSenderContent(input)).toBe(true)
    expect(hasSenderContent({ ...input, hasExternalContent: false, hasRegisteredContent: true })).toBe(true)
    expect(hasSenderContent({ ...input, hasExternalContent: false })).toBe(false)
    expect(input.hasExternalContent).toBe(true)
  })

  it('preserves maxLength truthiness and boundaries', () => {
    expect(isSenderOverLimit(3)).toBe(false)
    expect(isSenderOverLimit(3, 0)).toBe(false)
    expect(isSenderOverLimit(2, 2)).toBe(false)
    expect(isSenderOverLimit(3, 2)).toBe(true)
    expect(isSenderOverLimit(3, Infinity)).toBe(false)
    expect(isSenderOverLimit(4, 3)).toBe(true)
    expect(isSenderOverLimit(3, 3)).toBe(false)
  })

  it('checks submission content, length and disabled states', () => {
    const valid = {
      hasEditorContent: true,
      hasRegisteredContent: false,
      hasExternalContent: false,
      characterCount: 2,
      maxLength: 2,
      disabled: false,
      loading: false,
      submitDisabled: false,
    }
    expect(canSubmitSender(valid)).toBe(true)
    expect(canSubmitSender({ ...valid, hasEditorContent: false, hasRegisteredContent: true })).toBe(true)
    expect(canSubmitSender({ ...valid, hasEditorContent: false, hasExternalContent: true })).toBe(true)
    expect(canSubmitSender({ ...valid, hasEditorContent: false })).toBe(false)
    expect(canSubmitSender({ ...valid, maxLength: 0, characterCount: 20 })).toBe(true)
    expect(canSubmitSender({ ...valid, maxLength: undefined, characterCount: 20 })).toBe(true)
    expect(canSubmitSender({ ...valid, maxLength: Infinity, characterCount: 20 })).toBe(true)
    expect(canSubmitSender({ ...valid, characterCount: 3 })).toBe(false)
    expect(canSubmitSender({ ...valid, disabled: true })).toBe(false)
    expect(canSubmitSender({ ...valid, loading: true })).toBe(false)
    expect(canSubmitSender({ ...valid, submitDisabled: true })).toBe(false)
  })

  it('preserves submit stop and explicit-disabled priority', () => {
    expect(getSenderSubmitButtonState({ submitDisabled: false, canSubmit: false, loading: true })).toEqual({
      isDisabled: false,
      action: 'cancel',
    })
    expect(getSenderSubmitButtonState({ submitDisabled: true, canSubmit: true, loading: true })).toEqual({
      isDisabled: true,
      action: 'none',
    })
    expect(getSenderSubmitButtonState({ submitDisabled: false, canSubmit: true, loading: false })).toEqual({
      isDisabled: false,
      action: 'submit',
    })
    expect(getSenderSubmitButtonState({ submitDisabled: false, canSubmit: false, loading: false })).toEqual({
      isDisabled: true,
      action: 'none',
    })
  })

  it('shows clear only for clearable editor content while idle', () => {
    expect(
      getSenderClearButtonState({ clearable: true, hasEditorContent: true, loading: false, clearDisabled: false }),
    ).toEqual({ isDisabled: false, show: true })
    expect(
      getSenderClearButtonState({ clearable: true, hasEditorContent: false, loading: false, clearDisabled: false }),
    ).toEqual({ isDisabled: false, show: false })
    expect(
      getSenderClearButtonState({ clearable: true, hasEditorContent: true, loading: true, clearDisabled: false }),
    ).toEqual({ isDisabled: false, show: false })
    expect(
      getSenderClearButtonState({ clearable: true, hasEditorContent: true, loading: false, clearDisabled: true }),
    ).toEqual({ isDisabled: true, show: false })
    expect(
      getSenderClearButtonState({ clearable: false, hasEditorContent: true, loading: false, clearDisabled: false }),
    ).toEqual({ isDisabled: false, show: false })
  })

  it('derives action group visibility', () => {
    expect(
      getSenderDefaultActionsState({
        hasContent: false,
        loading: false,
        alwaysShowSubmit: false,
        hasPrependActions: false,
        showClearButton: false,
      }),
    ).toEqual({ showSubmitButton: false, showActionGroup: false, showDefaultActions: false })
    expect(
      getSenderDefaultActionsState({
        hasContent: false,
        loading: false,
        alwaysShowSubmit: false,
        hasPrependActions: true,
        showClearButton: false,
      }),
    ).toEqual({ showSubmitButton: false, showActionGroup: true, showDefaultActions: true })
    expect(
      getSenderDefaultActionsState({
        hasContent: true,
        loading: false,
        alwaysShowSubmit: false,
        hasPrependActions: false,
        showClearButton: true,
      }),
    ).toEqual({ showSubmitButton: true, showActionGroup: true, showDefaultActions: true })
    expect(
      getSenderDefaultActionsState({
        hasContent: false,
        loading: true,
        alwaysShowSubmit: false,
        hasPrependActions: false,
        showClearButton: false,
      }).showSubmitButton,
    ).toBe(true)
    expect(
      getSenderDefaultActionsState({
        hasContent: false,
        loading: false,
        alwaysShowSubmit: true,
        hasPrependActions: false,
        showClearButton: false,
      }).showSubmitButton,
    ).toBe(true)
  })

  it('shows the word counter when a zero limit is configured', () => {
    expect(shouldShowSenderWordCounter({ showWordLimit: false, maxLength: 5 })).toBe(false)
    expect(shouldShowSenderWordCounter({ showWordLimit: true })).toBe(false)
    expect(shouldShowSenderWordCounter({ showWordLimit: true, maxLength: 0 })).toBe(true)
  })

  it('counts native graphemes, whitespace and empty text', () => {
    expect(countGraphemes('')).toBe(0)
    expect(countGraphemes('a  ')).toBe(3)
    expect(countGraphemes('中文é👋🏽👨‍👩‍👧‍👦🇺🇳')).toBe(6)
    expect(countGraphemes('a\nb')).toBe(3)
  })

  it('uses unicode-segmenter when Intl.Segmenter is absent', async () => {
    const originalIntl = globalThis.Intl
    vi.stubGlobal('Intl', { ...Intl, Segmenter: undefined })
    vi.resetModules()
    const { countGraphemes: countWithoutNative } = await import('../src/sender')
    expect(countWithoutNative('中文é👋🏽👨‍👩‍👧‍👦🇺🇳')).toBe(6)
    vi.stubGlobal('Intl', originalIntl)
  })
})
