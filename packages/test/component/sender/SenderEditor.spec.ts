import { expect, test } from '@playwright/experimental-ct-vue'
import SenderEditorFixture from './fixtures/SenderEditor.fixture.vue'

async function dispatchPaste(editor: import('@playwright/test').Locator, text?: string, html?: string) {
  await editor.evaluate(
    (element, data) => {
      const transfer = new DataTransfer()
      if (data.text !== undefined) transfer.setData('text/plain', data.text)
      if (data.html !== undefined) transfer.setData('text/html', data.html)
      element.dispatchEvent(
        new ClipboardEvent('paste', {
          bubbles: true,
          cancelable: true,
          clipboardData: transfer,
        }),
      )
    },
    { text, html },
  )
}

test.describe('Sender editor behavior', () => {
  test('submits intact text after deleting duplicate mentions', async ({ mount }) => {
    const mention = '<span data-mention data-id="user-1" data-label="张三" data-value="user-123"></span>'
    const component = await mount(SenderEditorFixture, {
      props: { extension: 'mention', valueFormat: 'html', defaultValue: `<p>${mention} before ${mention}TAIL</p>` },
    })
    await component.getByTestId('delete-user-mention').click()
    await component.getByTestId('submit').click()
    await expect(component.getByTestId('submit-arg-count')).toHaveText('2')
    await expect(component.getByTestId('submitted')).toHaveText(
      JSON.stringify({ text: 'before TAIL', data: [{ type: 'text', content: ' before TAIL' }] }),
    )
  })

  test('submits the original field when a mention query crosses it', async ({ mount, page }) => {
    const component = await mount(SenderEditorFixture, {
      props: {
        extension: 'combined',
        valueFormat: 'html',
        defaultValue: '<p>#<span data-template data-id="field">张</span>三</p>',
      },
    })
    const editor = component.getByTestId('sender-root').locator('[contenteditable="true"]')
    await editor.press('End')
    await expect(page.locator('.mention-list')).toHaveCount(0)
    await editor.press('Enter')
    await expect(component.getByTestId('submitted')).toHaveText(
      JSON.stringify({
        text: '#张三',
        data: [
          { type: 'text', content: '#' },
          { type: 'block', content: '张' },
          { type: 'text', content: '三' },
        ],
      }),
    )
  })

  for (const [key, edge, original] of [
    ['Backspace', 'End', 'X😀'],
    ['Delete', 'Home', '😀X'],
  ] as const) {
    test(`preserves the text model and submit arguments after ${key} at a paragraph edge`, async ({ mount }) => {
      const component = await mount(SenderEditorFixture, {
        props: { extension: 'template', defaultValue: original },
      })
      const editor = component.getByTestId('sender-root').locator('[contenteditable="true"]')
      const model = component.getByTestId('model-value')
      await editor.press(edge)
      await editor.press(key)
      await expect(model).toHaveText('X')
      await editor.press('ControlOrMeta+Z')
      await expect(model).toHaveText(original)
      await editor.press('ControlOrMeta+Shift+Z')
      await expect(model).toHaveText('X')
      await component.getByTestId('submit').click()
      await expect(component.getByTestId('submit-arg-count')).toHaveText('2')
      await expect(component.getByTestId('submitted')).toHaveText(
        JSON.stringify({ text: 'X', data: [{ type: 'text', content: 'X' }] }),
      )
    })
  }

  test('deletes a selected grapheme and keeps neighboring text with Template enabled', async ({ mount, page }) => {
    const component = await mount(SenderEditorFixture, {
      props: { extension: 'template', defaultValue: 'A👩‍💻B' },
    })
    const editor = component.getByTestId('sender-root').locator('[contenteditable="true"]')
    await editor.press('End')
    await editor.press('ArrowLeft')
    await editor.press('Shift+ArrowLeft')
    await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('👩‍💻')
    await expect(component.getByTestId('selected-text')).toHaveText('👩‍💻')
    await editor.press('Delete')
    await expect(component.getByTestId('model-value')).toHaveText('AB')
  })

  test('EDITOR-01 initializes and updates placeholder text', async ({ mount }) => {
    const component = await mount(SenderEditorFixture, { props: { placeholder: '初始占位' } })
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')

    await expect(editor.locator('p.is-editor-empty')).toHaveAttribute('data-placeholder', '初始占位')
    await component.getByTestId('placeholder-input').fill('动态占位')
    await expect(editor.locator('p.is-editor-empty')).toHaveAttribute('data-placeholder', '动态占位')
  })

  test('EDITOR-02 autofocus focuses the real editor', async ({ mount }) => {
    const component = await mount(SenderEditorFixture, { props: { autofocus: true } })

    await expect(component.getByTestId('sender-root').locator('.ProseMirror')).toBeFocused()
  })

  test('EDITOR-03 applies enterkeyhint to the editor DOM', async ({ mount }) => {
    const component = await mount(SenderEditorFixture, { props: { enterkeyhint: 'search' } })

    await expect(component.getByTestId('sender-root').locator('.ProseMirror')).toHaveAttribute('enterkeyhint', 'search')
  })

  test('EDITOR-04 converts pasted line breaks to spaces in single mode', async ({ mount }) => {
    const component = await mount(SenderEditorFixture, { props: { mode: 'single' } })
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')

    await editor.click()
    await dispatchPaste(editor, 'first\nsecond')
    await expect(editor).toHaveText('first second')
    await expect
      .poll(() => component.getByTestId('model-value').evaluate((element) => element.textContent))
      .toBe('first second')
  })

  test('EDITOR-05 preserves pasted lines and blank lines after typing', async ({ mount }) => {
    const component = await mount(SenderEditorFixture, { props: { mode: 'multiple' } })
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')

    await editor.click()
    await dispatchPaste(editor, 'first\r\n\r\nsecond\rthird\n')
    await editor.pressSequentially('!')
    await expect(editor.locator(':scope > p')).toHaveText(['first', '', 'second', 'third', '!'])
    await expect.poll(() => component.getByTestId('model-value').textContent()).toBe('first\n\nsecond\nthird\n!')
  })

  test('EDITOR-05 replaces a selection with multiple paragraphs and undoes the paste', async ({ mount }) => {
    const component = await mount(SenderEditorFixture, { props: { mode: 'multiple' } })
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')

    await editor.pressSequentially('a-b')
    await editor.press('ArrowLeft')
    await editor.press('Shift+ArrowLeft')
    await expect(component.getByTestId('selected-text')).toHaveText('-')
    await dispatchPaste(editor, 'first\nsecond')
    await expect(editor.locator(':scope > p')).toHaveText(['afirst', 'secondb'])

    await editor.press('ControlOrMeta+Z')
    await expect(editor.locator(':scope > p')).toHaveText(['a-b'])
  })

  for (const text of ['a\nb', 'a\n\nb']) {
    test('EDITOR-05 round-trips clipboard text ' + JSON.stringify(text), async ({ mount }) => {
      const component = await mount(SenderEditorFixture, { props: { mode: 'multiple' } })
      const editor = component.getByTestId('sender-root').locator('.ProseMirror')

      await editor.click()
      await dispatchPaste(editor, text)

      for (let round = 0; round < 2; round++) {
        await editor.press('ControlOrMeta+A')
        await expect.poll(() => component.getByTestId('selected-text').textContent()).toBe(text)
        const copiedText = await editor.evaluate((element) => {
          const clipboardData = new DataTransfer()
          element.dispatchEvent(new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData }))
          const copiedText = clipboardData.getData('text/plain')
          element.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }))
          return copiedText
        })

        expect(copiedText).toBe(text)
        await expect(editor.locator(':scope > p')).toHaveText(text.split('\n'))
      }
    })
  }

  for (const extension of [undefined, 'template', 'mention', 'combined'] as const) {
    for (const text of ['a\nb', 'a\n\nb', '\na\n']) {
      test(`SERIALIZE preserves ${JSON.stringify(text)} with ${extension ?? 'plain'} output`, async ({ mount }) => {
        const component = await mount(SenderEditorFixture, { props: { mode: 'multiple', extension } })
        const editor = component.locator('.ProseMirror')
        await editor.click()
        await dispatchPaste(editor, text)
        await expect.poll(() => component.getByTestId('model-value').textContent()).toBe(text)
        await expect.poll(() => component.getByTestId('input-value').textContent()).toBe(text)
        await component.getByTestId('read-content').click()
        await expect.poll(() => component.getByTestId('content').textContent()).toBe(text)
        await component.getByTestId('submit').click()
        await expect(component.getByTestId('submitted')).toHaveText(
          JSON.stringify({ text, ...(extension ? { data: [{ type: 'text', content: text }] } : {}) }),
        )
        await expect(editor.locator(':scope > p')).toHaveText(text.split('\n'))
      })
    }

    for (const maxLength of [2, 3]) {
      test(`SERIALIZE counts breaks at limit ${maxLength} with ${extension ?? 'plain'}`, async ({ mount }) => {
        const component = await mount(SenderEditorFixture, { props: { mode: 'multiple', extension, maxLength } })
        const editor = component.locator('.ProseMirror')
        await editor.click()
        await dispatchPaste(editor, 'a\nb')
        await expect(component.getByTestId('sender-word-counter')).toHaveText(`3/${maxLength}`)
        const expected =
          maxLength === 2
            ? ''
            : JSON.stringify({ text: 'a\nb', ...(extension ? { data: [{ type: 'text', content: 'a\nb' }] } : {}) })
        const submitCount = component.getByTestId('submit-count')
        await component.getByTestId('sender-submit-button').click()
        await expect(submitCount).toHaveText(maxLength === 2 ? '0' : '1')
        await expect(component.getByTestId('submitted')).toHaveText(expected)
        await editor.press('Enter')
        await expect(submitCount).toHaveText(maxLength === 2 ? '0' : '2')
        await expect(component.getByTestId('submitted')).toHaveText(expected)
        await component.getByTestId('submit').click()
        await expect(submitCount).toHaveText(maxLength === 2 ? '0' : '3')
        await expect(component.getByTestId('submitted')).toHaveText(expected)
      })
    }
  }

  for (const source of ['keyboard', 'HTML']) {
    for (const maxLength of [3, 4]) {
      test(`SERIALIZE preserves ${source} blank lines at limit ${maxLength}`, async ({ mount }) => {
        const component = await mount(SenderEditorFixture, {
          props: {
            mode: 'multiple',
            maxLength,
            valueFormat: source === 'HTML' ? 'html' : 'text',
            defaultValue: source === 'HTML' ? '<p>a</p><p></p><p>b</p>' : '',
          },
        })
        const editor = component.locator('.ProseMirror')
        const expected = 'a\n\nb'

        if (source === 'keyboard') {
          await editor.pressSequentially('a')
          await editor.press('Shift+Enter')
          await editor.press('Shift+Enter')
          await editor.pressSequentially('b')
          await expect.poll(() => component.getByTestId('model-value').textContent()).toBe(expected)
          await expect.poll(() => component.getByTestId('input-value').textContent()).toBe(expected)
        }

        await expect(editor.locator(':scope > p')).toHaveText(['a', '', 'b'])
        await expect(component.getByTestId('sender-word-counter')).toHaveText(`4/${maxLength}`)
        await component.getByTestId('read-content').click()
        await expect.poll(() => component.getByTestId('content').textContent()).toBe(expected)
        await component.getByTestId('submit').click()
        await expect(component.getByTestId('submit-count')).toHaveText(maxLength === 4 ? '1' : '0')
        await expect
          .poll(() => component.getByTestId('submitted').textContent())
          .toBe(maxLength === 4 ? JSON.stringify({ text: expected }) : '')
        await expect(editor.locator(':scope > p')).toHaveText(['a', '', 'b'])
      })
    }
  }

  test('SERIALIZE keeps template field identity and multiline text after typing', async ({ mount }) => {
    const component = await mount(SenderEditorFixture, {
      props: {
        mode: 'multiple',
        extension: 'template',
        valueFormat: 'html',
        defaultValue: '<p><span data-template data-id="field-1" data-content="ab">ab</span></p>',
      },
    })
    const editor = component.locator('.ProseMirror')
    const field = editor.getByTestId('sender-template-field')
    const fieldContent = field.getByTestId('sender-template-field-content')
    await component.getByTestId('select-field-middle').click()
    await dispatchPaste(editor, 'first\n\nsecond')
    await expect(field).toHaveCount(1)
    await expect(field).toHaveAttribute('data-id', 'field-1')
    await expect.poll(() => fieldContent.textContent()).toBe('afirst\n\nsecondb')
    await editor.press('ControlOrMeta+Z')
    await expect.poll(() => fieldContent.textContent()).toBe('ab')
    await component.getByTestId('select-field-middle').click()
    await dispatchPaste(editor, 'first\n\nsecond')
    await editor.pressSequentially('!')
    await expect.poll(() => fieldContent.textContent()).toBe('afirst\n\nsecond!b')
    await component.getByTestId('submit').click()
    await expect(component.getByTestId('submitted')).toHaveText(
      JSON.stringify({ text: 'afirst\n\nsecond!b', data: [{ type: 'block', content: 'afirst\n\nsecond!b' }] }),
    )
  })

  test('SERIALIZE retains template, select and mention items between paragraphs', async ({ mount }) => {
    const component = await mount(SenderEditorFixture, {
      props: {
        mode: 'multiple',
        extension: 'combined',
        maxLength: 6,
        valueFormat: 'html',
        defaultValue: `<p><span data-mention data-id="user-1" data-label="张三" data-value="user-123">#张三</span>👨‍👩‍👧‍👦</p><p></p><p><span data-template data-id="field-1" data-content="é">é</span><span data-template-select data-id="select-1" data-value="x" data-options='[{"label":"X","value":"x"}]'></span></p>`,
      },
    })
    const expected = JSON.stringify({
      text: '#张三👨‍👩‍👧‍👦\n\néx',
      data: [
        { type: 'mention', content: '张三', value: 'user-123' },
        { type: 'text', content: '👨‍👩‍👧‍👦\n\n' },
        { type: 'block', content: 'é' },
        { type: 'select', content: 'x' },
      ],
    })
    const sender = component.getByTestId('sender-root')
    const submit = [
      () => component.getByTestId('submit').click(),
      () => sender.locator('[contenteditable="true"]').press('Enter'),
      () => sender.getByTestId('sender-submit-button').click(),
    ]
    for (const [index, send] of submit.entries()) {
      await send()
      await expect(component.getByTestId('submit-count')).toHaveText(String(index + 1))
      await expect(component.getByTestId('submit-arg-count')).toHaveText('2')
      await expect(component.getByTestId('submitted')).toHaveText(expected)
    }
    await expect(component.getByTestId('sender-word-counter')).toHaveText('5/6')
  })

  test('SERIALIZE preserves long internal whitespace with Mention output', async ({ mount }) => {
    const component = await mount(SenderEditorFixture, { props: { mode: 'multiple', extension: 'mention' } })
    const editor = component.locator('.ProseMirror')
    const text = 'a' + ' '.repeat(10000) + 'b'

    await editor.click()
    await dispatchPaste(editor, text)
    await component.getByTestId('submit').click()

    await expect
      .poll(() => component.getByTestId('submitted').textContent())
      .toBe(JSON.stringify({ text, data: [{ type: 'text', content: text }] }))
  })

  test('SERIALIZE undoes a cross-paragraph paste and keeps the caret after redo', async ({ mount }) => {
    const component = await mount(SenderEditorFixture, {
      props: { mode: 'multiple', valueFormat: 'html', defaultValue: '<p>before</p><p>after</p>' },
    })
    const editor = component.locator('.ProseMirror')
    await editor.click()
    await editor.press('ControlOrMeta+A')
    await expect.poll(() => component.getByTestId('selected-text').textContent()).toBe('before\nafter')
    await dispatchPaste(editor, 'x\n\ny')
    await expect.poll(() => component.getByTestId('model-value').textContent()).toBe('x\n\ny')
    await editor.press('ControlOrMeta+Z')
    await expect(editor.locator(':scope > p')).toHaveText(['before', 'after'])
    await expect.poll(() => component.getByTestId('selected-text').textContent()).toBe('before\nafter')
    await editor.press('ControlOrMeta+Shift+Z')
    await editor.pressSequentially('!')
    await expect.poll(() => component.getByTestId('model-value').textContent()).toBe('x\n\ny!')
  })

  test('EDITOR-06 prefers clipboard text/plain when HTML is also present', async ({ mount }) => {
    const component = await mount(SenderEditorFixture)
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')

    await editor.click()
    await dispatchPaste(editor, 'plain text', '<strong>rich text</strong>')
    await expect(editor).toHaveText('plain text')
    await expect(editor).not.toContainText('rich text')
  })

  test('EDITOR-07 replaces a legal text selection through keyboard input', async ({ mount }) => {
    const component = await mount(SenderEditorFixture)
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')

    await editor.pressSequentially('before')
    await editor.press('ControlOrMeta+A')
    await editor.pressSequentially('after')
    await expect(editor).toHaveText('after')
  })

  test('EDITOR-08 leaves content unchanged for an empty clipboard', async ({ mount }) => {
    const component = await mount(SenderEditorFixture)
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')

    await editor.pressSequentially('unchanged')
    await dispatchPaste(editor)
    await expect(editor).toHaveText('unchanged')
  })

  test('EDITOR-08 falls back to HTML when plain clipboard text is empty', async ({ mount }) => {
    const component = await mount(SenderEditorFixture, { props: { mode: 'multiple' } })
    const editor = component.getByTestId('sender-root').locator('[contenteditable="true"]')
    await editor.focus()
    await dispatchPaste(editor, '', '<p>from</p><p>HTML</p>')
    await expect.poll(() => component.getByTestId('model-value').textContent()).toBe('from\nHTML')
  })

  test('COMPACT-EDITOR-HISTORY undoes a real edit then restores it with redo', async ({ mount }) => {
    const component = await mount(SenderEditorFixture)
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')

    await editor.pressSequentially('redo me')
    await editor.press('ControlOrMeta+Z')
    await expect(editor).toHaveText('')
    await editor.press('ControlOrMeta+Shift+Z')
    await expect(editor).toHaveText('redo me')
  })

  test('EDITOR-11 keeps the editor usable after rapid input, deletion, and re-entry', async ({ mount }) => {
    const component = await mount(SenderEditorFixture)
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')

    await editor.pressSequentially('快速输入测试')
    await editor.press('ControlOrMeta+A')
    await editor.press('Backspace')
    await editor.pressSequentially('再次输入')
    await expect(editor).toHaveText('再次输入')
  })
})
