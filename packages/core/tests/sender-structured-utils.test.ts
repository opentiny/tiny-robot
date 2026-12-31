// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { Editor } from '@tiptap/core'
import {
  BaseMention,
  BaseTemplate,
  createSenderEditorExtensions,
  getMentions,
  getSenderSubmission,
  processHighlights,
  syncAutoComplete,
} from '../src/sender/editor'
import {
  convertHighlightsArrayToTextParts,
  highlightSuggestionText,
} from '../src/sender/editor/structured/suggestion/highlight'
import {
  getCombinedStructuredData,
  getTemplateStructuredData,
  getTextFromStructuredData,
} from '../src/sender/editor/structured/template/utils'
import { getTextWithMentions, getMentionStructuredData } from '../src/sender/editor/structured/mention/utils'

describe('Sender suggestion text utilities', () => {
  it('merges overlapping and adjacent case-insensitive matches while preserving original text', () => {
    expect(convertHighlightsArrayToTextParts('xAbAB---cd!', ['aba', 'AB', '', 'CD'])).toEqual([
      { text: 'x', isMatch: false },
      { text: 'AbAB', isMatch: true },
      { text: '---', isMatch: false },
      { text: 'cd', isMatch: true },
      { text: '!', isMatch: false },
    ])
    expect(convertHighlightsArrayToTextParts('abc', ['ab', 'bc'])).toEqual([{ text: 'abc', isMatch: true }])
    expect(convertHighlightsArrayToTextParts('abc', ['a', 'b'])).toEqual([
      { text: 'ab', isMatch: true },
      { text: 'c', isMatch: false },
    ])
  })

  it('preserves empty, unmatched and literal HTML-like input as text', () => {
    for (const highlights of [[], ['missing'], ['']]) {
      expect(convertHighlightsArrayToTextParts('<b>Ada</b>', highlights)).toEqual([
        { text: '<b>Ada</b>', isMatch: false },
      ])
    }
    expect(highlightSuggestionText('', 'a')).toEqual([{ text: '', isMatch: false }])
    expect(highlightSuggestionText('Ada', '')).toEqual([{ text: 'Ada', isMatch: false }])
  })

  it('uses configured highlights or custom callbacks and defaults to automatic matching', () => {
    const parts = [{ text: 'custom', isMatch: true }]
    const custom = vi.fn(() => parts)
    expect(processHighlights({ content: 'Ada', highlights: custom }, 'a')).toBe(parts)
    expect(custom).toHaveBeenCalledExactlyOnceWith('Ada', 'a')
    expect(processHighlights({ content: 'Ada', highlights: ['da'] }, 'ignored')).toEqual([
      { text: 'A', isMatch: false },
      { text: 'da', isMatch: true },
    ])
    expect(processHighlights({ content: 'Ada' }, 'ad')).toEqual([
      { text: 'Ad', isMatch: true },
      { text: 'a', isMatch: false },
    ])
  })

  it('shows completion only for a nonempty case-insensitive prefix with remaining characters', () => {
    expect(syncAutoComplete('JavaScript', 'jAvA')).toEqual({ text: 'Script', show: true, showTab: true })
    for (const [candidate, query] of [
      ['', 'a'],
      ['Ada', ''],
      ['Ada', 'Da'],
      ['Ada', 'ada'],
    ]) {
      expect(syncAutoComplete(candidate, query)).toEqual({ text: '', show: false, showTab: false })
    }
  })
})

describe('Sender structured serialization compatibility', () => {
  it('merges paragraph text and preserves paragraph separators and the empty mention-only submission', () => {
    const editor = new Editor({ extensions: createSenderEditorExtensions({ extensions: [BaseMention] }) })
    try {
      editor.commands.setContent({
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: '  first' }] },
          { type: 'paragraph', content: [{ type: 'text', text: 'second  ' }] },
        ],
      })
      expect(getMentionStructuredData(editor)).toEqual([{ type: 'text', content: '  first\nsecond  ' }])
      expect(getTextWithMentions(editor)).toBe('first\nsecond')
      editor.commands.clearContent()
      expect(getSenderSubmission(editor)).toEqual({ text: '', structuredData: undefined })
    } finally {
      editor.destroy()
    }
  })

  it('removes zero-width template text, uses the current block text and ignores unmatched select values', () => {
    const editor = new Editor({ extensions: createSenderEditorExtensions({ extensions: [BaseMention, BaseTemplate] }) })
    try {
      editor.commands.setContent({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: '​' },
              { type: 'templateBlock', attrs: { id: 'block', content: 'stale' } },
              { type: 'text', text: 'a' },
              { type: 'mention', attrs: { id: 'mention', label: 'Ada' } },
              { type: 'text', text: 'b' },
              {
                type: 'templateSelect',
                attrs: { id: 'select', options: [{ label: 'Fast', value: 'fast' }], value: 'missing' },
              },
            ],
          },
        ],
      })
      expect(getTemplateStructuredData(editor)).toEqual([
        { type: 'block', content: '' },
        { type: 'text', content: 'ab' },
        { type: 'select', content: '' },
      ])
      expect(getCombinedStructuredData(editor)).toEqual([
        { type: 'block', content: '' },
        { type: 'text', content: 'a' },
        { type: 'mention', content: 'Ada', value: '' },
        { type: 'text', content: 'b' },
        { type: 'select', content: '' },
      ])
      expect(getMentions(editor)).toEqual([{ id: 'mention', label: 'Ada', value: '' }])
      expect(getTextFromStructuredData(getCombinedStructuredData(editor), '#')).toBe('a#Adab')
    } finally {
      editor.destroy()
    }
  })

  it('returns ordinary text when no structured extension is enabled', () => {
    const editor = new Editor({ extensions: createSenderEditorExtensions(), content: 'plain' })
    try {
      expect(getSenderSubmission(editor)).toEqual({ text: 'plain', structuredData: undefined })
      expect(getTextWithMentions(editor)).toBe('plain')
      expect(getTextFromStructuredData([{ type: 'mention', content: 'Ada', value: 'dev' }])).toBe('@Ada')
    } finally {
      editor.destroy()
    }
  })
})
