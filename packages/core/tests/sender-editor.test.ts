// @vitest-environment jsdom
import { Editor, Extension, Node } from '@tiptap/core'
import { EditorView } from '@tiptap/pm/view'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createSenderEditorExtensions,
  handleSenderPlainTextPaste,
  hasCompositionTransaction,
} from '../src/sender/editor'

const editors: Editor[] = []

function createEditor(options: ConstructorParameters<typeof Editor>[0] = {}) {
  const editor = new Editor({ extensions: createSenderEditorExtensions(), ...options })
  editors.push(editor)
  return editor
}

function clipboard(text: string) {
  const getData = vi.fn((type: string) => (type === 'text/plain' ? text : '<p>HTML clipboard</p>'))
  return { getData, event: { clipboardData: { getData } } as unknown as ClipboardEvent }
}

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy()
})

describe('Sender editor', () => {
  it('keeps extension order, dynamic placeholder and grapheme counting', () => {
    let placeholder = 'First'
    const custom = Extension.create({ name: 'customSenderExtension' })
    const extensions = createSenderEditorExtensions({ placeholder: () => placeholder, extensions: [custom] })
    expect(extensions.map(({ name }) => name)).toEqual([
      'doc',
      'paragraph',
      'text',
      'undoRedo',
      'senderImeGuard',
      'placeholder',
      'characterCount',
      custom.name,
    ])
    expect(extensions[4].config.priority).toBe(1000)
    expect(createSenderEditorExtensions()[5].options.placeholder).toBe('请输入内容...')
    const editor = createEditor({ extensions })
    expect(editor.view.dom.querySelector('p')?.getAttribute('data-placeholder')).toBe('First')
    placeholder = 'Second'
    editor.view.dispatch(editor.state.tr)
    expect(editor.view.dom.querySelector('p')?.getAttribute('data-placeholder')).toBe('Second')
    editor.commands.insertContent('👋🏽é')
    expect(editor.storage.characterCount.characters()).toBe(2)
  })

  it('skips keymaps without cancelling IME keys, then restores the view independently', () => {
    const first = createEditor()
    const second = createEditor()
    const firstHandler = vi.fn(() => true)
    const secondHandler = vi.fn(() => true)
    const view = first.view
    view.setProps({ handleKeyDown: firstHandler })
    second.view.setProps({ handleKeyDown: secondHandler })

    const key = (target: EditorView, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init })
      return target.dom.dispatchEvent(event)
    }
    expect(key(view, { isComposing: true })).toBe(true)
    const legacyKey = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    Object.defineProperty(legacyKey, 'keyCode', { value: 229 })
    expect(view.dom.dispatchEvent(legacyKey)).toBe(true)
    for (let round = 0; round < 2; round++) {
      Object.defineProperty(view, 'composing', { configurable: true, value: true })
      expect(key(view)).toBe(true)
      view.someProp('handleKeyDown', (handler) => handler(view, new KeyboardEvent('keydown', { key: 'Backspace' })))
      expect(firstHandler).toHaveBeenCalledTimes(round)
      Object.defineProperty(view, 'composing', { configurable: true, value: false })
      expect(key(view)).toBe(false)
    }
    expect(firstHandler).toHaveBeenCalledTimes(2)
    expect(view.someProp('handleKeyDown')).toBe(firstHandler)
    expect(hasCompositionTransaction([first.state.tr])).toBe(false)
    expect(hasCompositionTransaction([first.state.tr, first.state.tr.setMeta('composition', 0)])).toBe(true)
    const secondSomeProp = second.view.someProp
    first.destroy()
    expect(view.someProp).toBe(EditorView.prototype.someProp)
    expect(second.view.someProp).toBe(secondSomeProp)
    expect(key(second.view)).toBe(false)
    expect(secondHandler).toHaveBeenCalledOnce()
  })

  it('prioritizes nonempty plain text and preserves the paste fallback', () => {
    const editor = createEditor()
    const { event, getData } = clipboard('a\r\nb\rc\nd')
    expect(handleSenderPlainTextPaste(editor.view, event, 'single')).toBe(true)
    expect(getData.mock.calls).toEqual([['text/plain']])
    expect(handleSenderPlainTextPaste(editor.view, clipboard('').event, 'single')).toBe(false)
    expect(handleSenderPlainTextPaste(editor.view, {} as ClipboardEvent, 'single')).toBe(false)
    expect(editor.getText()).toBe('a b c d')
  })

  it('keeps blank paragraphs and the selection through a cross-paragraph paste and history', () => {
    const editor = createEditor({ content: '<p>before</p><p>after</p>' })
    editor.commands.setTextSelection({ from: 2, to: 12 })
    const original = editor.state.selection.toJSON()
    handleSenderPlainTextPaste(editor.view, clipboard('\r\nx\n\ry\r').event, 'multiple')
    const pasted = editor.getText({ blockSeparator: '\n' })
    const caret = editor.state.selection.toJSON()
    expect(pasted).toBe('b\nx\n\ny\ner')
    expect(editor.state.selection.empty).toBe(true)
    expect(editor.commands.undo()).toBe(true)
    expect(editor.state.selection.toJSON()).toEqual(original)
    expect(editor.getText({ blockSeparator: '\n' })).toBe('before\nafter')
    expect(editor.commands.redo()).toBe(true)
    expect(editor.state.selection.toJSON()).toEqual(caret)
    expect(editor.getText({ blockSeparator: '\n' })).toBe(pasted)
  })

  it('inserts multiline text inside an adapter-supplied inline field', () => {
    const field = Node.create({
      name: 'field',
      inline: true,
      group: 'inline',
      content: 'text*',
      renderHTML: () => ['span', 0],
    })
    const editor = createEditor({
      extensions: createSenderEditorExtensions({ extensions: [field] }),
      content: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'field', content: [{ type: 'text', text: 'ab' }] }] }],
      },
    })
    editor.commands.setTextSelection(3)
    handleSenderPlainTextPaste(editor.view, clipboard('x\r\n\ry').event, 'multiple', field.name)
    expect(editor.state.doc.childCount).toBe(1)
    expect(editor.state.doc.firstChild?.firstChild?.type.name).toBe(field.name)
    expect(editor.state.doc.firstChild?.firstChild?.textContent).toBe('ax\n\nyb')
  })
})
