// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Editor, type JSONContent } from '@tiptap/core'
import { EditorState, TextSelection } from '@tiptap/pm/state'
import {
  BaseTemplate,
  BaseTemplateBlock,
  BaseTemplateSelect,
  createSenderEditorExtensions,
  getSenderSubmission,
  getTemplateSelectKeyboardAction,
  TemplateSelectDropdownPluginKey,
  TEMPLATE_ZERO_WIDTH_REPAIR,
  ZERO_WIDTH_CHAR as Z,
} from '../src/sender/editor'
import {
  ensureZeroWidthChars,
  keyboardNavigationPlugin,
  pasteHandlerPlugin,
} from '../src/sender/editor/structured/template/block/plugins'
import { selectKeyboardPlugin, selectZeroWidthPlugin } from '../src/sender/editor/structured/template/select/plugins'

const text = (value: string): JSONContent => ({ type: 'text', text: value })
const block = (value = ''): JSONContent => ({
  type: 'templateBlock',
  attrs: { id: 'block' },
  content: value ? [text(value)] : [],
})
const select: JSONContent = { type: 'templateSelect', attrs: { id: 'select', options: [], placeholder: 'Pick' } }
const editors: Editor[] = []
afterEach(() => {
  editors.splice(0).forEach((editor) => editor.destroy())
  vi.useRealTimers()
})

function createEditor(content: JSONContent[], from = 1, to = from) {
  const editor = new Editor({ extensions: createSenderEditorExtensions({ extensions: [BaseTemplate] }) })
  editors.push(editor)
  const doc = editor.schema.nodeFromJSON({ type: 'doc', content: [{ type: 'paragraph', content }] })
  // Exercise each shared plugin against an unnormalized document, including empty nodes.
  editor.view.updateState(
    EditorState.create({ schema: editor.schema, doc, selection: TextSelection.create(doc, from, to) }),
  )
  return editor
}

describe('shared template keyboard plugins', () => {
  it.each(['😀', 'e\u0301', '👩‍💻'])('deletes a complete grapheme %s at either side of a select', (grapheme) => {
    const plugin = selectKeyboardPlugin()
    const before = createEditor([text(`X${grapheme}`), select], 2 + grapheme.length)
    const after = createEditor([select, text(`${grapheme}X`)], 2)
    for (const [editor, key] of [
      [before, 'Backspace'],
      [after, 'Delete'],
    ] as const) {
      expect(plugin.props.handleKeyDown!.call(plugin, editor.view, new KeyboardEvent('keydown', { key }))).toBe(true)
      expect(editor.state.doc.textContent).toBe('X')
      expect(editor.state.doc.firstChild?.childCount).toBe(2)
    }
  })

  it.each(['Backspace', 'Delete'])('defers ordinary grapheme deletion and ranges to the editor for %s', (key) => {
    const plugin = selectKeyboardPlugin()
    const atEnd = key === 'Backspace'
    const caret = createEditor([text(atEnd ? 'X😀' : '😀X')], atEnd ? 4 : 1)
    const range = createEditor([text('😀'), select], 1, 3)
    for (const editor of [caret, range]) {
      const before = editor.state.doc
      expect(plugin.props.handleKeyDown!.call(plugin, editor.view, new KeyboardEvent('keydown', { key }))).toBe(false)
      expect(editor.state.doc).toBe(before)
    }
  })

  it.each([
    {
      name: 'enters the preceding block across its suffix',
      content: [text(Z), block('x'), text(Z)],
      at: 6,
      key: 'ArrowLeft',
      pos: 4,
    },
    {
      name: 'enters the following block across its prefix',
      content: [text(Z), block('x'), text(Z)],
      at: 1,
      key: 'ArrowRight',
      pos: 3,
    },
    { name: 'leaves the left edge of a populated block', content: [block('abc')], at: 2, key: 'ArrowLeft', pos: 1 },
    { name: 'leaves the right edge of a populated block', content: [block('abc')], at: 5, key: 'ArrowRight', pos: 6 },
    { name: 'leaves an empty block to the left', content: [block()], at: 2, key: 'ArrowLeft', pos: 1 },
    { name: 'leaves an empty block to the right', content: [block()], at: 2, key: 'ArrowRight', pos: 3 },
    { name: 'leaves a placeholder block to the left', content: [block(Z)], at: 2, key: 'ArrowLeft', pos: 1 },
    { name: 'leaves a placeholder block to the right', content: [block(Z)], at: 3, key: 'ArrowRight', pos: 4 },
    {
      name: 'backspace preserves the last block character as a placeholder',
      content: [block('x')],
      at: 3,
      key: 'Backspace',
      pos: 3,
      value: Z,
    },
    {
      name: 'delete preserves the first block character as a placeholder',
      content: [block('x')],
      at: 2,
      key: 'Delete',
      pos: 2,
      value: Z,
    },
    { name: 'backspace leaves a placeholder block', content: [block(Z)], at: 3, key: 'Backspace', pos: 1 },
    { name: 'delete leaves a placeholder block', content: [block(Z)], at: 2, key: 'Delete', pos: 4 },
    { name: 'backspace leaves an empty block', content: [block()], at: 2, key: 'Backspace', pos: 1 },
    { name: 'delete leaves an empty block', content: [block()], at: 2, key: 'Delete', pos: 3 },
    { name: 'backspace leaves the start of populated block', content: [block('abc')], at: 2, key: 'Backspace', pos: 1 },
    { name: 'delete leaves the end of populated block', content: [block('abc')], at: 5, key: 'Delete', pos: 6 },
    {
      name: 'backspace preserves a block prefix',
      content: [text('x'), block('abc')],
      at: 2,
      key: 'Backspace',
      pos: 2,
      value: Z + 'abc',
    },
    {
      name: 'delete preserves a block suffix',
      content: [block('abc'), text('x')],
      at: 6,
      key: 'Delete',
      pos: 7,
      value: 'abc' + Z,
    },
    {
      name: 'backspace removes an empty preceding block',
      content: [block()],
      at: 3,
      key: 'Backspace',
      pos: 1,
      value: '',
    },
    { name: 'delete removes an empty following block', content: [block()], at: 1, key: 'Delete', pos: 1, value: '' },
    {
      name: 'backspace removes surrounding placeholders with an empty block',
      content: [text(Z), block(), text(Z)],
      at: 4,
      key: 'Backspace',
      pos: 1,
      value: '',
    },
    {
      name: 'delete removes surrounding placeholders with an empty block',
      content: [text(Z), block(), text(Z)],
      at: 2,
      key: 'Delete',
      pos: 1,
      value: '',
    },
    {
      name: 'backspace enters the preceding populated block',
      content: [block('abc')],
      at: 6,
      key: 'Backspace',
      pos: 5,
    },
    { name: 'delete enters the following populated block', content: [block('abc')], at: 1, key: 'Delete', pos: 2 },
    {
      name: 'backspace removes an empty block across its suffix',
      content: [block(), text(Z)],
      at: 4,
      key: 'Backspace',
      pos: 1,
      value: '',
    },
    {
      name: 'delete removes an empty block across its prefix',
      content: [text(Z), block()],
      at: 1,
      key: 'Delete',
      pos: 1,
      value: '',
    },
    {
      name: 'backspace enters a populated block across its suffix',
      content: [block('abc'), text(Z)],
      at: 7,
      key: 'Backspace',
      pos: 5,
    },
    {
      name: 'delete enters a populated block across its prefix',
      content: [text(Z), block('abc')],
      at: 1,
      key: 'Delete',
      pos: 3,
    },
  ])('$name', ({ content, at, key, pos, value }) => {
    const editor = createEditor(content, at)
    const before = editor.state.doc.textContent
    const plugin = keyboardNavigationPlugin()
    const event = new KeyboardEvent('keydown', { key, cancelable: true })
    expect(plugin.props.handleKeyDown!.call(plugin, editor.view, event)).toBe(true)
    expect(event.defaultPrevented).toBe(true)
    expect(editor.state.selection.from).toBe(pos)
    expect(editor.state.doc.textContent).toBe(value ?? before)
  })

  it.each(['Backspace', 'Delete'])('lets the editor handle %s in the middle of populated block', (key) => {
    const editor = createEditor([block('abc')], 3)
    const plugin = keyboardNavigationPlugin()
    const doc = editor.state.doc
    expect(plugin.props.handleKeyDown!.call(plugin, editor.view, new KeyboardEvent('keydown', { key }))).toBe(false)
    expect(editor.state.doc).toBe(doc)
  })

  it.each(['Backspace', 'Delete'])('expands %s selection to include the adjacent zero-width prefix', (key) => {
    const editor = createEditor([text(Z), block('abc'), text('tail')], 2, 7)
    const plugin = keyboardNavigationPlugin()
    expect(plugin.props.handleKeyDown!.call(plugin, editor.view, new KeyboardEvent('keydown', { key }))).toBe(true)
    expect(editor.state.doc.textContent).toBe('tail')
  })

  it.each([
    { key: 'Backspace', content: [select], at: 2, value: '', retained: false },
    { key: 'Delete', content: [select], at: 1, value: '', retained: false },
    { key: 'Backspace', content: [select, text(Z)], at: 3, value: '', retained: false },
    { key: 'Delete', content: [text(Z), select], at: 1, value: '', retained: false },
    { key: 'Backspace', content: [text('ab'), select], at: 3, value: 'a', retained: true },
    { key: 'Delete', content: [select, text('ab')], at: 2, value: 'b', retained: true },
  ])('handles select $key at $at', ({ key, content, at, value, retained }) => {
    const editor = createEditor(content, at)
    const plugin = selectKeyboardPlugin()
    expect(plugin.props.handleKeyDown!.call(plugin, editor.view, new KeyboardEvent('keydown', { key }))).toBe(true)
    expect(editor.state.doc.textContent).toBe(value)
    expect(
      editor.state.doc.toJSON().content[0].content?.some((node: JSONContent) => node.type === 'templateSelect') ??
        false,
    ).toBe(retained)
  })

  it.each([keyboardNavigationPlugin, selectKeyboardPlugin])('passes through IME and unrelated keys', (createPlugin) => {
    const editor = createEditor([block('x'), select], 4)
    const plugin = createPlugin()
    const before = editor.state
    expect(
      plugin.props.handleKeyDown!.call(
        plugin,
        editor.view,
        new KeyboardEvent('keydown', { key: 'Backspace', isComposing: true }),
      ),
    ).toBe(false)
    expect(plugin.props.handleKeyDown!.call(plugin, editor.view, new KeyboardEvent('keydown', { key: 'F2' }))).toBe(
      false,
    )
    expect(editor.state).toBe(before)
  })
})

describe('shared template document maintenance', () => {
  it.each([
    {
      name: 'block',
      extension: BaseTemplateBlock,
      content: [block()],
      id: 'block',
      expected: [text(Z), block(Z), text(Z)],
    },
    { name: 'select', extension: BaseTemplateSelect, content: [select], id: 'select', expected: [select] },
  ])(
    'marks the actual $name repair transaction and preserves the field ID',
    ({ name, extension, content, id, expected }) => {
      const editor = new Editor({ extensions: createSenderEditorExtensions({ extensions: [extension] }) })
      editors.push(editor)
      const doc = editor.schema.nodeFromJSON({
        type: 'doc',
        content: [
          { type: 'paragraph', content },
          { type: 'paragraph', content: [text(name === 'select' ? Z : 'tail')] },
        ],
      })
      let repairs: boolean[] = []
      editor.on('transaction', ({ appendedTransactions }) => {
        repairs = appendedTransactions.map((tr) => tr.getMeta(TEMPLATE_ZERO_WIDTH_REPAIR))
      })
      const tr = editor.state.tr.replaceWith(0, editor.state.doc.content.size, doc.content)
      editor.view.dispatch(tr)
      expect(tr.getMeta(TEMPLATE_ZERO_WIDTH_REPAIR)).toBeUndefined()
      expect(repairs).toEqual([true])
      const paragraphs = editor.state.doc
      expect(
        paragraphs.firstChild!.content.eq(editor.schema.nodeFromJSON({ type: 'paragraph', content: expected }).content),
      ).toBe(true)
      const field = paragraphs.firstChild!.child(name === 'block' ? 1 : 0)
      expect(field.attrs.id).toBe(id)
      expect(paragraphs.lastChild!.textContent).toBe(name === 'select' ? '' : 'tail')
    },
  )

  it('adds boundary and empty-block placeholders once and removes orphan placeholders', () => {
    const editor = createEditor([block(), block('two')])
    const plugin = ensureZeroWidthChars()
    const original = editor.state
    const transaction = original.tr.insertText('x', 3)
    const next = original.apply(transaction)
    const result = plugin.spec.appendTransaction!.call(plugin, [transaction], original, next)!
    expect(result.doc.textContent).toBe(Z + Z + 'x' + 'two' + Z)
    const fixed = next.apply(result)
    expect(plugin.spec.appendTransaction!.call(plugin, [result], next, fixed)).toBeNull()
    const orphan = createEditor([text(Z)])
    const change = orphan.state.tr.insertText('x', 1).delete(1, 2)
    const cleaned = plugin.spec.appendTransaction!.call(plugin, [change], orphan.state, orphan.state.apply(change))!
    expect(cleaned.doc.textContent).toBe('')
  })

  it.each([ensureZeroWidthChars, selectZeroWidthPlugin])(
    'skips composition and selection-only transactions',
    (createPlugin) => {
      const editor = createEditor([text(Z)])
      const plugin = createPlugin()
      const state = editor.state
      const composition = state.tr.insertText('a').setMeta('composition', 1)
      expect(plugin.spec.appendTransaction!.call(plugin, [composition], state, state.apply(composition))).toBeNull()
      expect(plugin.spec.appendTransaction!.call(plugin, [state.tr], state, state)).toBeNull()
    },
  )

  it('cleans an orphan select placeholder without removing ordinary text', () => {
    const editor = createEditor([text(Z)])
    const plugin = selectZeroWidthPlugin()
    const change = editor.state.tr.insertText('x', 1).delete(1, 2)
    const result = plugin.spec.appendTransaction!.call(plugin, [change], editor.state, editor.state.apply(change))!
    expect(result.doc.textContent).toBe('')
    const normal = editor.state.tr.insertText('a', 1)
    expect(plugin.spec.appendTransaction!.call(plugin, [normal], editor.state, editor.state.apply(normal))).toBeNull()
  })

  it.each([
    { extension: BaseTemplate, from: 3, to: 3, value: 'X\nY', expected: 'aX\nYbcd' },
    { extension: BaseTemplateBlock, from: 3, to: 5, value: 'X\r\n\rY', expected: 'aX\n\nYd' },
  ])('pastes lines through $extension.name without splitting the field', ({ extension, from, to, value, expected }) => {
    const editor = new Editor({
      extensions: createSenderEditorExtensions({ extensions: [extension] }),
      content: { type: 'doc', content: [{ type: 'paragraph', content: [block('abc')] }] },
    })
    editors.push(editor)
    editor.view.dispatch(editor.state.tr.insertText('d', 5))
    // The block repair inserts a boundary character before the field.
    editor.commands.setTextSelection({ from: from + 1, to: to + 1 })
    const before = editor.getJSON()
    const originalSelection = editor.state.selection.toJSON()
    const fields = () => {
      const result: Array<{ id: string; text: string }> = []
      editor.state.doc.descendants((node) => {
        if (node.type.name === 'templateBlock') result.push({ id: node.attrs.id, text: node.textContent })
      })
      return result
    }
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', {
      value: { types: ['text/plain'], getData: (type: string) => (type === 'text/plain' ? value : '') },
    })
    editor.view.dom.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    expect(fields()).toEqual([{ id: 'block', text: expected }])
    expect(getSenderSubmission(editor)).toEqual({
      text: expected,
      structuredData: [{ type: 'block', content: expected }],
    })
    const pastedSelection = editor.state.selection.toJSON()
    expect(editor.state.selection.$from.parent.attrs.id).toBe('block')
    expect(editor.commands.undo()).toBe(true)
    expect(editor.getJSON()).toEqual(before)
    expect(fields()).toEqual([{ id: 'block', text: 'abcd' }])
    expect(editor.state.selection.toJSON()).toEqual(originalSelection)
    expect(editor.commands.redo()).toBe(true)
    expect(fields()).toEqual([{ id: 'block', text: expected }])
    expect(editor.state.selection.toJSON()).toEqual(pastedSelection)
  })

  it.each(['hello', 'first\n\nthird'])('pastes plain text %j with paragraph order preserved', (value) => {
    const editor = createEditor([])
    const plugin = pasteHandlerPlugin()
    const event = {
      clipboardData: { types: ['text/plain'], getData: (type: string) => (type === 'text/plain' ? value : '') },
      preventDefault: vi.fn(),
    } as unknown as ClipboardEvent
    expect(plugin.props.handlePaste!.call(plugin, editor.view, event, undefined!, false)).toBe(true)
    expect(event.preventDefault).toHaveBeenCalledOnce()
    expect(editor.state.doc.children.map((node) => [node.type.name, node.textContent])).toEqual(
      value.split('\n').map((text) => ['paragraph', text]),
    )
  })

  it.each([
    { types: ['text/html', 'text/plain'], html: '<span data-template>block</span>' },
    { types: ['application/x-prosemirror-slice'], html: '' },
    { types: [], html: '' },
  ])('preserves rich paste handling for $types', ({ types, html }) => {
    const editor = createEditor([])
    const plugin = pasteHandlerPlugin()
    const event = {
      clipboardData: {
        types,
        getData: (type: string) => (type === 'text/html' ? html : types.includes('text/plain') ? 'X\nY' : ''),
      },
    } as unknown as ClipboardEvent
    expect(plugin.props.handlePaste!.call(plugin, editor.view, event, undefined!, false)).toBe(false)
    expect(editor.state.doc.textContent).toBe('')
  })

  it('runs public template commands and focuses the first block after document updates', () => {
    vi.useFakeTimers()
    const editor = createEditor([])
    expect(editor.commands.focusFirstTemplate()).toBe(true)
    vi.runOnlyPendingTimers()
    expect(editor.state.selection.from).toBe(1)
    expect(editor.commands.insertTemplate({ id: 'one', content: 'abc' })).toBe(true)
    expect(editor.commands.focusFirstTemplate()).toBe(true)
    vi.runOnlyPendingTimers()
    expect(editor.state.selection.from).toBe(5)
    expect(
      editor.commands.insertTemplateSelect({
        id: 'chosen',
        placeholder: 'Choice',
        options: [{ label: 'Fast', value: 'fast' }],
        value: 'fast',
      }),
    ).toBe(true)
    expect(editor.commands.insertTemplateSelect({})).toBe(true)
    expect(editor.commands.insertTemplate({})).toBe(true)
    expect(getSenderSubmission(editor).structuredData?.some((item) => item.type === 'select')).toBe(true)
    editor.commands.setTemplateData([{ type: 'text', content: '' }])
    expect(editor.isEmpty).toBe(true)
    editor.commands.setTemplateData([
      { id: 'empty', type: 'block', content: '' },
      { id: 'choice', type: 'select', content: '' },
    ])
    expect(getSenderSubmission(editor).structuredData).toEqual([
      { type: 'block', content: '' },
      { type: 'select', content: '' },
    ])
  })

  it('prioritizes an open select dropdown for navigation and submission keys', () => {
    const editor = new Editor({ extensions: createSenderEditorExtensions({ extensions: [BaseTemplate] }) })
    editors.push(editor)
    editor.commands.insertTemplateSelect({ id: 'one' })
    editor.view.dispatch(editor.state.tr.setMeta(TemplateSelectDropdownPluginKey, { type: 'open', selectPos: 1 }))
    const action = (key: string, index: number, isComposing = false) =>
      getTemplateSelectKeyboardAction(editor.view, new KeyboardEvent('keydown', { key, isComposing }), index, 2)
    expect(action('ArrowUp', -1)).toBe(1)
    expect(action('ArrowUp', 1)).toBe(0)
    expect(action('ArrowDown', -1)).toBe(0)
    expect(action('ArrowDown', 0)).toBe(1)
    expect(action('ArrowDown', 1)).toBe(0)
    expect(action('Enter', 0)).toBe('select')
    expect(action('Enter', -1)).toBe('close')
    expect(action('Enter', 2)).toBe('close')
    expect(action('Escape', 0)).toBe('close')
    expect(action('Tab', 0)).toBeUndefined()
    expect(action('Enter', 0, true)).toBeUndefined()
    for (const key of ['Enter', 'ArrowUp', 'ArrowDown', 'Escape']) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      editor.view.dom.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    }
    editor.commands.clearContent()
    expect(TemplateSelectDropdownPluginKey.getState(editor.state)).toEqual({ isOpen: false, selectPos: null })
  })

  it.each(['duplicate', null])('maps the open select with data-id %s by position', (id) => {
    const editor = new Editor({
      extensions: createSenderEditorExtensions({ extensions: [BaseTemplate] }),
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { ...select, attrs: { ...select.attrs, id } },
              text(' '),
              { ...select, attrs: { ...select.attrs, id } },
            ],
          },
        ],
      },
    })
    editors.push(editor)
    const key = TemplateSelectDropdownPluginKey
    const view = editor.view
    view.dispatch(view.state.tr.setMeta(key, { type: 'open', selectPos: 3 }))
    view.dispatch(view.state.tr.insertText('x', 3))
    expect(key.getState(view.state)).toEqual({ isOpen: true, selectPos: 4 })
    view.dispatch(view.state.tr.delete(1, 2))
    expect(key.getState(view.state)).toEqual({ isOpen: true, selectPos: 3 })
    view.dispatch(view.state.tr.delete(3, 4))
    expect(key.getState(view.state)).toEqual({ isOpen: false, selectPos: null })
  })
})
