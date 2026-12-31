// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { Editor, findChildren, Node } from '@tiptap/core'
import { TextSelection } from '@tiptap/pm/state'
import {
  BaseMention,
  BaseTemplate,
  BaseTemplateBlock,
  BaseTemplateSelect,
  createSenderEditorExtensions,
  MentionPluginKey,
  SuggestionPluginKey,
  TemplateSelectDropdownPluginKey,
  getSenderSubmission,
  getTextWithTemplates,
  getMentions,
  selectMention,
  setMentionIndex,
  selectSuggestion,
  setSuggestionIndex,
  isSenderStructuredPopupActive,
  type MentionItem,
} from '../src/sender/editor'
import { BaseSuggestion } from '../src/sender/editor/structured/suggestion/extension'

describe('shared Sender structured editor', () => {
  it.each([
    ['<p>{m} before {m}TAIL</p>', '<p> before TAIL</p>'],
    ['<p>HEAD{m}{m}</p>', '<p>HEAD</p>'],
    ['<p>{m}</p><p>before {m}TAIL</p><p>{other}</p>', '<p></p><p>before TAIL</p><p>{other}</p>'],
    ['<p>before {other}TAIL</p>', '<p>before {other}TAIL</p>'],
  ])('removes all matching mentions from %s in one undoable operation', (before, after) => {
    const html = (value: string) =>
      value
        .replaceAll('{m}', '<span data-mention data-id="same" data-label="Alice"></span>')
        .replaceAll('{other}', '<span data-mention data-id="other" data-label="Ada"></span>')
    const extensions = createSenderEditorExtensions({ extensions: [BaseMention] })
    const parseOptions = { preserveWhitespace: true } as const
    const editor = new Editor({ extensions, content: html(before), parseOptions })
    const expected = new Editor({ extensions, content: html(after), parseOptions })
    try {
      const original = editor.getJSON()
      const found = before.includes('{m}')
      expect(editor.commands.deleteMention('same')).toBe(found)
      expect(editor.getJSON()).toEqual(expected.getJSON())
      expect(getSenderSubmission(editor)).toEqual(getSenderSubmission(expected))
      expect(editor.commands.undo()).toBe(found)
      expect(editor.getJSON()).toEqual(original)
    } finally {
      editor.destroy()
      expected.destroy()
    }
  })

  it('keeps immediately typed text in the undo boundary of batch mention deletion', () => {
    const editor = new Editor({
      extensions: createSenderEditorExtensions({ extensions: [BaseMention] }),
      content:
        '<p><span data-mention data-id="same" data-label="Ada"></span> hi <span data-mention data-id="same" data-label="Ada"></span></p>',
    })
    try {
      editor.commands.setTextSelection(editor.state.doc.content.size - 1)
      editor.commands.insertContent('X')
      const beforeDelete = editor.getJSON()
      expect(editor.commands.deleteMention('same')).toBe(true)
      expect(editor.getText()).toBe(' hi X')
      expect(editor.commands.undo()).toBe(true)
      expect(editor.getJSON()).toEqual(beforeDelete)
      expect(editor.commands.redo()).toBe(true)
      expect(editor.getText()).toBe(' hi X')
    } finally {
      editor.destroy()
    }
  })

  it.each([
    '@A<span data-template data-id="field">l</span>i',
    '<span data-template data-id="field">@A</span>li',
    '@A<span data-template-select data-id="select"></span>li',
  ])('does not offer a mention across an inline boundary in %s', (content) => {
    const editor = new Editor({
      extensions: createSenderEditorExtensions({
        extensions: [BaseTemplate, BaseMention.configure({ items: [{ label: 'Alice', value: 'user' }] })],
      }),
      content: `<p>${content}</p>`,
    })
    try {
      editor.commands.setTextSelection(editor.state.doc.content.size - 1)
      const before = editor.getJSON()
      const plugin = MentionPluginKey.get(editor.state)!
      const enter = new KeyboardEvent('keydown', { key: 'Enter' })
      expect(plugin.props.handleKeyDown!.call(plugin, editor.view, enter)).toBe(false)
      expect(MentionPluginKey.getState(editor.state)?.active).toBe(false)
      expect(editor.getJSON()).toEqual(before)
    } finally {
      editor.destroy()
    }
  })

  it('stops a previously matched mention suffix at a newly inserted field', () => {
    const editor = new Editor({
      extensions: createSenderEditorExtensions({
        extensions: [BaseTemplate, BaseMention.configure({ items: [{ label: 'Alice', value: 'user' }] })],
      }),
    })
    try {
      editor.commands.insertContent('@Ali')
      expect(MentionPluginKey.getState(editor.state)?.query).toBe('Ali')
      const { state } = editor
      const field = state.schema.nodes.templateBlock.create({ id: 'field' }, state.schema.text('c'))
      const tr = state.tr.insert(3, field)
      editor.view.dispatch(tr.setSelection(TextSelection.create(tr.doc, 3)))
      expect(MentionPluginKey.getState(editor.state)?.range).toEqual({ from: 1, to: 3 })
      expect(selectMention(editor.view)).toBe(true)
      expect(getSenderSubmission(editor)).toEqual({
        text: '@Alice cli',
        structuredData: [
          { type: 'mention', content: 'Alice', value: 'user' },
          { type: 'text', content: ' ' },
          { type: 'block', content: 'c' },
          { type: 'text', content: 'li' },
        ],
      })
      expect(findChildren(editor.state.doc, (node) => node.type.name === 'templateBlock')[0].node.attrs.id).toBe(
        'field',
      )
    } finally {
      editor.destroy()
    }
  })

  it.each([BaseMention, BaseTemplate])('falls back to editor text with $name enabled', (extension) => {
    const token = Node.create({
      name: 'token',
      group: 'inline',
      inline: true,
      atom: true,
      renderText: () => '[token]',
      renderHTML: () => ['span'],
    })
    const editor = new Editor({
      extensions: createSenderEditorExtensions({ extensions: [extension, token] }),
      content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'token' }] }] },
    })
    try {
      expect(getSenderSubmission(editor)).toEqual({ text: '[token]', structuredData: undefined })
    } finally {
      editor.destroy()
    }
  })

  it('does not fall back to template placeholders when submission text is empty', () => {
    const editor = new Editor({ extensions: createSenderEditorExtensions({ extensions: [BaseTemplate] }) })
    try {
      editor.commands.setTemplateData([{ type: 'block', content: '' }])
      expect(editor.state.doc.textContent).toContain('\u200b')
      expect(getSenderSubmission(editor)).toEqual({
        text: '',
        structuredData: [{ type: 'block', content: '' }],
      })
    } finally {
      editor.destroy()
    }
  })

  it('serializes a standalone template block without repair characters', () => {
    const editor = new Editor({ extensions: createSenderEditorExtensions({ extensions: [BaseTemplateBlock] }) })
    try {
      editor.commands.insertContent({
        type: 'templateBlock',
        attrs: { id: 'field' },
        content: [{ type: 'text', text: 'abc' }],
      })
      expect(editor.state.doc.textContent).toBe('\u200babc\u200b')
      expect(getSenderSubmission(editor)).toEqual({
        text: 'abc',
        structuredData: [{ type: 'block', content: 'abc' }],
      })
    } finally {
      editor.destroy()
    }
  })

  it.each([false, true])('serializes a standalone template select with Mention enabled: %s', (withMention) => {
    const editor = new Editor({
      extensions: createSenderEditorExtensions({
        extensions: withMention ? [BaseTemplateSelect, BaseMention] : [BaseTemplateSelect],
      }),
    })
    try {
      if (withMention) editor.commands.insertMention({ id: 'private', label: 'Ada', value: 'user' })
      editor.commands.insertContent({
        type: 'templateSelect',
        attrs: { id: 'select', options: [{ label: 'Choice X', value: 'x' }], value: 'x' },
      })
      expect(getSenderSubmission(editor)).toEqual({
        text: withMention ? '@Adax' : 'x',
        structuredData: [
          ...(withMention ? [{ type: 'mention', content: 'Ada', value: 'user' }] : []),
          { type: 'select', content: 'x' },
        ],
      })
    } finally {
      editor.destroy()
    }
  })

  it.each([false, true])('preserves user-entered zero-width text with Mention enabled: %s', (mention) => {
    const editor = new Editor({
      extensions: createSenderEditorExtensions({ extensions: mention ? [BaseMention] : [] }),
    })
    try {
      editor.commands.insertContent('a\u200bb')
      expect(getSenderSubmission(editor)).toEqual({
        text: 'a\u200bb',
        structuredData: mention ? [{ type: 'text', content: 'a\u200bb' }] : undefined,
      })
    } finally {
      editor.destroy()
    }
  })

  it('keeps the default template block DOM editable as its content changes', () => {
    const editor = new Editor({
      extensions: createSenderEditorExtensions({ extensions: [BaseTemplate] }),
      content: '<p><span data-template data-id="field" data-content="notes">notes</span></p>',
    })
    try {
      const field = editor.view.dom.querySelector('[data-template]')
      expect(field?.textContent).toBe('notes')

      const [block] = findChildren(editor.state.doc, (node) => node.type.name === 'templateBlock')
      editor.commands.insertContentAt(block.pos + block.node.nodeSize - 1, ' updated')

      expect(editor.view.dom.querySelector('[data-template]')).toBe(field)
      expect(field?.textContent).toBe('notes updated')
      const html = new DOMParser().parseFromString(editor.getHTML(), 'text/html')
      const serializedField = html.querySelector('[data-template]')
      expect(serializedField?.getAttribute('data-content')).toBe('notes updated')
      expect(serializedField?.textContent).toBe('notes updated')
    } finally {
      editor.destroy()
    }
  })

  it('serializes mention, block and select in document order without internal ids or zero-width characters', () => {
    const editor = new Editor({ extensions: createSenderEditorExtensions({ extensions: [BaseMention, BaseTemplate] }) })
    try {
      editor.commands.setContent({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Use ' },
              {
                type: 'templateBlock',
                attrs: { id: 'secret', content: 'old' },
                content: [{ type: 'text', text: '\u200bnotes' }],
              },
              { type: 'text', text: ' with ' },
              { type: 'mention', attrs: { id: 'private', label: 'Ada', value: 'engineer' } },
              {
                type: 'templateSelect',
                attrs: {
                  id: 'select',
                  placeholder: 'Choose',
                  options: [{ label: 'Fast', value: 'fast' }],
                  value: 'fast',
                },
              },
            ],
          },
        ],
      })
      expect(getSenderSubmission(editor)).toEqual({
        text: 'Use notes with @Adafast',
        structuredData: [
          { type: 'text', content: 'Use ' },
          { type: 'block', content: 'notes' },
          { type: 'text', content: ' with ' },
          { type: 'mention', content: 'Ada', value: 'engineer' },
          { type: 'select', content: 'fast' },
        ],
      })
      expect(getTextWithTemplates(editor)).toBe('Use notes with fast')
      expect(getMentions(editor)).toEqual([{ id: 'private', label: 'Ada', value: 'engineer' }])
    } finally {
      editor.destroy()
    }
  })

  it('preserves mention-only trim, configured trigger and command data', () => {
    const editor = new Editor({
      extensions: createSenderEditorExtensions({ extensions: [BaseMention.configure({ char: '#' })] }),
    })
    try {
      editor.commands.setContent({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: '  ' },
              { type: 'mention', attrs: { id: 'm', label: 'Ada', value: 'engineer' } },
              { type: 'text', text: '  ' },
            ],
          },
        ],
      })
      expect(getSenderSubmission(editor)).toEqual({
        text: '#Ada',
        structuredData: [
          { type: 'text', content: '  ' },
          { type: 'mention', content: 'Ada', value: 'engineer' },
          { type: 'text', content: '  ' },
        ],
      })
      expect(editor.commands.deleteMention('m')).toBe(true)
      expect(getMentions(editor)).toEqual([])
    } finally {
      editor.destroy()
    }
  })

  it('keeps the trimmed submission text empty when Mention is enabled and the draft only contains spaces', () => {
    const editor = new Editor({
      extensions: createSenderEditorExtensions({ extensions: [BaseMention] }),
      content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '   ' }] }] },
    })
    try {
      expect(getSenderSubmission(editor)).toEqual({
        text: '',
        structuredData: [{ type: 'text', content: '   ' }],
      })
    } finally {
      editor.destroy()
    }
  })

  it('uses the same mention plugin state, exposes selection commands and isolates editor instances', () => {
    const items = [
      { label: 'Ada', value: 'one' },
      { label: 'Alan', value: 'two' },
    ]
    const make = () =>
      new Editor({ extensions: createSenderEditorExtensions({ extensions: [BaseMention.configure({ items })] }) })
    const editor = make()
    const other = make()
    try {
      editor.commands.insertContent('@a')
      expect(MentionPluginKey.getState(editor.state)?.filteredItems).toEqual(items)
      expect(MentionPluginKey.getState(other.state)?.active).toBe(false)
      expect(isSenderStructuredPopupActive(editor.state)).toBe(true)
      setMentionIndex(editor.view, 1)
      expect(selectMention(editor.view)).toBe(true)
      expect(getSenderSubmission(editor).text).toBe('@Alan')
      expect(isSenderStructuredPopupActive(editor.state)).toBe(false)
    } finally {
      editor.destroy()
      other.destroy()
    }
  })

  it('updates, selects and dismisses suggestions through shared state without reopening on same query', () => {
    const callback = vi.fn()
    const editor = new Editor({
      extensions: createSenderEditorExtensions({
        extensions: [
          BaseSuggestion.configure({ items: [{ content: 'alpha' }, { content: 'another' }], onSelect: callback }),
        ],
      }),
    })
    try {
      editor.commands.insertContent('a')
      expect(SuggestionPluginKey.getState(editor.state)?.autoCompleteText).toBe('lpha')
      setSuggestionIndex(editor.view, 1)
      expect(selectSuggestion(editor.view, editor, undefined, callback)).toBe(true)
      expect(editor.getText()).toBe('another')
      expect(callback).toHaveBeenCalledOnce()
      editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 2)))
      expect(SuggestionPluginKey.getState(editor.state)?.active).toBe(false)
    } finally {
      editor.destroy()
    }
  })

  it('refreshes mention candidates without input and restores the entire trigger on Backspace', () => {
    let items = [{ label: 'Ada', value: 'dev' }]
    const editor = new Editor({
      extensions: createSenderEditorExtensions({
        extensions: [BaseMention.configure({ char: '::', items: () => items })],
      }),
    })
    try {
      editor.commands.insertContent('Hi ::DE')
      expect(MentionPluginKey.getState(editor.state)?.filteredItems).toEqual(items)
      items = [
        { label: 'Dex', value: 'one' },
        { label: 'Delia', value: 'two' },
      ]
      editor.view.dispatch(editor.state.tr.setMeta(MentionPluginKey, { type: 'mention-update' }))
      expect(MentionPluginKey.getState(editor.state)?.filteredItems).toEqual(items)
      const plugin = MentionPluginKey.get(editor.state)!
      const key = (key: string, isComposing = false) =>
        plugin.props.handleKeyDown!.call(plugin, editor.view, new KeyboardEvent('keydown', { key, isComposing }))
      expect(key('Enter', true)).toBe(false)
      expect(editor.getText()).toBe('Hi ::DE')
      expect(key('ArrowUp')).toBe(true)
      expect(MentionPluginKey.getState(editor.state)?.selectedIndex).toBe(0)
      expect(key('ArrowDown')).toBe(true)
      expect(key('ArrowDown')).toBe(true)
      expect(MentionPluginKey.getState(editor.state)?.selectedIndex).toBe(1)
      expect(key('Tab')).toBe(true)
      expect(getSenderSubmission(editor).text).toBe('Hi ::Delia')
      const afterSpace = editor.state.selection.from
      expect(key('Backspace', true)).toBe(false)
      expect(key('Backspace')).toBe(true)
      expect(editor.getText()).toBe('Hi ::Delia')
      expect(editor.state.selection.from).toBe(afterSpace - 1)
      expect(getSenderSubmission(editor).text).toBe('Hi ::Delia')
      expect(key('Backspace')).toBe(true)
      expect(editor.getText()).toBe('Hi ::')
      expect(editor.state.selection.from).toBe(6)
      expect(key('Escape')).toBe(true)
      expect(isSenderStructuredPopupActive(editor.state)).toBe(false)
      editor.view.dispatch(editor.state.tr.setMeta(MentionPluginKey, { type: 'mention-update' }))
      expect(isSenderStructuredPopupActive(editor.state)).toBe(false)
      editor.commands.insertContent('d')
      expect(isSenderStructuredPopupActive(editor.state)).toBe(true)
    } finally {
      editor.destroy()
    }
  })

  it('opens an existing mention match when candidates arrive after input', () => {
    let items: MentionItem[] = []
    const editor = new Editor({
      extensions: createSenderEditorExtensions({ extensions: [BaseMention.configure({ items: () => items })] }),
    })
    try {
      editor.commands.insertContent('@a')
      expect(isSenderStructuredPopupActive(editor.state)).toBe(false)
      items = [{ label: 'Ada', value: 'engineer' }]
      editor.view.dispatch(editor.state.tr.setMeta(MentionPluginKey, { type: 'mention-update' }))
      expect(MentionPluginKey.getState(editor.state)).toMatchObject({ active: true, query: 'a', filteredItems: items })
    } finally {
      editor.destroy()
    }
  })

  it('replaces only the mention query after editable blocks and atomic selects', () => {
    const item = { label: 'Ada', value: 'engineer' }
    const editor = new Editor({
      extensions: createSenderEditorExtensions({
        extensions: [BaseTemplate, BaseMention.configure({ items: [item] })],
      }),
    })
    try {
      editor.commands.setTemplateData([
        { type: 'block', content: 'notes' },
        { type: 'select', content: '', options: [{ label: 'Fast', value: 'fast' }], value: 'fast' },
        { type: 'text', content: ' by ' },
      ])
      editor.commands.focus('end')
      editor.commands.insertContent('@Ad')
      expect(MentionPluginKey.getState(editor.state)?.query).toBe('Ad')
      expect(selectMention(editor.view)).toBe(true)
      expect(getSenderSubmission(editor)).toEqual({
        text: 'notesfast by @Ada ',
        structuredData: [
          { type: 'block', content: 'notes' },
          { type: 'select', content: 'fast' },
          { type: 'text', content: ' by ' },
          { type: 'mention', content: 'Ada', value: 'engineer' },
          { type: 'text', content: ' ' },
        ],
      })
    } finally {
      editor.destroy()
    }
  })

  it('allows a custom suggestion activation key to cancel insertion and suppresses the dismissed query', () => {
    const onSelect = vi.fn(() => false as const)
    const items = [{ content: 'alpha' }, { content: 'another' }]
    const extension = BaseSuggestion.configure({ items, onSelect, activeSuggestionKeys: ['F2'] })
    const editor = new Editor({ extensions: createSenderEditorExtensions({ extensions: [extension] }) })
    try {
      editor.commands.insertContent('a')
      const plugin = SuggestionPluginKey.get(editor.state)!
      const key = (key: string, isComposing = false) =>
        plugin.props.handleKeyDown!.call(plugin, editor.view, new KeyboardEvent('keydown', { key, isComposing }))
      expect(key('Enter')).toBe(false)
      expect(key('Tab', true)).toBe(false)
      expect(key('ArrowUp')).toBe(true)
      expect(SuggestionPluginKey.getState(editor.state)?.autoCompleteText).toBe('nother')
      expect(key('F2')).toBe(true)
      expect(onSelect).toHaveBeenCalledExactlyOnceWith(items[1])
      expect(editor.getText()).toBe('a')
      editor.view.dispatch(editor.state.tr.setMeta(SuggestionPluginKey, { type: 'update' }))
      expect(isSenderStructuredPopupActive(editor.state)).toBe(false)
      editor.commands.insertContent('l')
      expect(isSenderStructuredPopupActive(editor.state)).toBe(true)
      expect(key('Escape')).toBe(true)
      expect(isSenderStructuredPopupActive(editor.state)).toBe(false)
    } finally {
      editor.destroy()
    }
  })

  it('shares TemplateSelect popup identity and initializes template through commands', () => {
    const editor = new Editor({ extensions: createSenderEditorExtensions({ extensions: [BaseTemplate] }) })
    try {
      editor.commands.setTemplateData([
        { type: 'text', content: 'Use ' },
        { type: 'block', content: 'notes' },
        { type: 'select', content: '', options: [{ label: 'Fast', value: 'fast' }], value: 'fast' },
      ])
      const [select] = findChildren(editor.state.doc, (node) => node.type.name === 'templateSelect')
      editor.view.dispatch(
        editor.state.tr.setMeta(TemplateSelectDropdownPluginKey, { type: 'open', selectPos: select.pos }),
      )
      expect(isSenderStructuredPopupActive(editor.state)).toBe(true)
      expect(getSenderSubmission(editor).structuredData).toEqual([
        { type: 'text', content: 'Use ' },
        { type: 'block', content: 'notes' },
        { type: 'select', content: 'fast' },
      ])
      editor.view.dispatch(editor.state.tr.setMeta(TemplateSelectDropdownPluginKey, { type: 'close' }))
      expect(isSenderStructuredPopupActive(editor.state)).toBe(false)
    } finally {
      editor.destroy()
    }
  })
})
