import { expect, test } from '@playwright/experimental-ct-vue'
import SenderNewlinesFixture from './SenderNewlines.fixture.vue'
import SenderNestedStructuredDataFixture from './SenderNestedStructuredData.fixture.vue'

test('copies custom textblocks without renderText', async ({ mount, page }) => {
  const component = await mount(SenderNestedStructuredDataFixture, { props: { kind: 'plain' } })
  await component.getByTestId('set-heading-content').click()
  const editor = component.locator('.tiptap')
  await editor.click()
  await editor.press('ControlOrMeta+A')
  await page.evaluate(() => {
    window.addEventListener(
      'copy',
      (event) => {
        ;(window as typeof window & { copiedText?: string }).copiedText =
          event.clipboardData?.getData('text/plain') ?? ''
      },
      { once: true },
    )
  })
  await editor.press('ControlOrMeta+C')
  expect(await page.evaluate(() => (window as typeof window & { copiedText?: string }).copiedText)).toBe(
    'head\ntitle\ntail',
  )
  await component.getByTestId('read').click()
  await expect(component.getByTestId('saved-text')).toHaveJSProperty('textContent', 'head\ntitle\ntail')
  await expect(component.getByTestId('model-text')).toHaveJSProperty('textContent', 'head\ntitle\ntail')
  await editor.evaluate((element) => {
    const range = document.createRange()
    range.setStart(element.querySelector('h2')!.firstChild!, 1)
    range.setEnd(element.querySelectorAll('p')[1].firstChild!, 2)
    const selection = window.getSelection()!
    selection.removeAllRanges()
    selection.addRange(range)
  })
  await page.evaluate(() => {
    window.addEventListener(
      'copy',
      (event) => {
        ;(window as typeof window & { copiedText?: string }).copiedText =
          event.clipboardData?.getData('text/plain') ?? ''
      },
      { once: true },
    )
  })
  await editor.press('ControlOrMeta+C')
  expect(await page.evaluate(() => (window as typeof window & { copiedText?: string }).copiedText)).toBe('itle\nta')
})

test('allows extension clipboard serializers to override the Sender default', async ({ mount, page }) => {
  const component = await mount(SenderNestedStructuredDataFixture, {
    props: { kind: 'plain', overrideClipboardSerializer: true },
  })
  await component.getByTestId('set-copy-content').click()
  const editor = component.locator('.tiptap')
  await editor.click()
  await editor.press('ControlOrMeta+A')
  await page.evaluate(() => {
    window.addEventListener(
      'copy',
      (event) => {
        ;(window as typeof window & { copiedText?: string }).copiedText =
          event.clipboardData?.getData('text/plain') ?? ''
      },
      { once: true },
    )
  })
  await editor.press('ControlOrMeta+C')
  expect(await page.evaluate(() => (window as typeof window & { copiedText?: string }).copiedText)).toBe('[已脱敏]')
})

test('passes the full copy range to custom renderText serializers', async ({ mount, page }) => {
  const component = await mount(SenderNestedStructuredDataFixture, {
    props: { kind: 'plain', serializeLeafBlock: true, selectionAwareLeafBlock: true },
  })
  await component.getByTestId('set-serialized-leaf-content').click()
  const editor = component.locator('.tiptap')
  const copy = async () => {
    await page.evaluate(() => {
      window.addEventListener(
        'copy',
        (event) => {
          ;(window as typeof window & { copiedText?: string }).copiedText =
            event.clipboardData?.getData('text/plain') ?? ''
        },
        { once: true },
      )
    })
    await editor.press('ControlOrMeta+C')
    return page.evaluate(() => (window as typeof window & { copiedText?: string }).copiedText)
  }

  await editor.click()
  await editor.press('ControlOrMeta+A')
  expect(await copy()).toBe('head\nCard title\ntail')

  await component.getByTestId('select-leaf-block').click()
  expect(await copy()).toBe('[[card:42]]')
})

test('copies nested paragraphs using the selected boundaries', async ({ mount, page }) => {
  const component = await mount(SenderNestedStructuredDataFixture, { props: { kind: 'plain' } })
  await component.getByTestId('set-copy-content').click()
  await component.getByTestId('read').click()
  await expect(component.getByTestId('saved-text')).toHaveJSProperty('textContent', 'head\nquoted\ntail')
  await expect(component.getByTestId('model-text')).toHaveJSProperty('textContent', 'head\nquoted\ntail')
  const editor = component.locator('.tiptap')

  const copy = async () => {
    await page.evaluate(() => {
      window.addEventListener(
        'copy',
        (event) => {
          ;(window as typeof window & { copiedText?: string }).copiedText =
            event.clipboardData?.getData('text/plain') ?? ''
        },
        { once: true },
      )
    })
    await editor.press('ControlOrMeta+C')
    return page.evaluate(() => (window as typeof window & { copiedText?: string }).copiedText)
  }

  await editor.click()
  await editor.press('ControlOrMeta+A')
  expect(await copy()).toBe('head\nquoted\ntail')

  await editor.evaluate((element) => {
    const paragraphs = element.querySelectorAll('p')
    const range = document.createRange()
    range.setStart(paragraphs[0].firstChild!, 2)
    range.setEnd(paragraphs[1].firstChild!, 3)
    const selection = window.getSelection()!
    selection.removeAllRanges()
    selection.addRange(range)
  })
  expect(await copy()).toBe('ad\nquo')

  await editor.evaluate((element) => {
    const text = element.querySelector('blockquote p')!.firstChild!
    const range = document.createRange()
    range.setStart(text, 1)
    range.setEnd(text, 4)
    window.getSelection()!.removeAllRanges()
    window.getSelection()!.addRange(range)
  })
  expect(await copy()).toBe('uot')
})

for (const [action, expected, props] of [
  ['set-nested-empty-paragraph', '\nquoted', {}],
  ['set-nested-serialized-content', 'head\nab\ntail', { serializeNestedBlock: true }],
  ['set-serialized-leaf-content', 'head\n[card]\ntail', { serializeLeafBlock: true }],
  ['set-mention-content', 'hello @Ada!', { kind: 'mention' }],
] as const) {
  test(`copies ${action} with schema serialization`, async ({ mount, page }) => {
    const component = await mount(SenderNestedStructuredDataFixture, { props: { kind: 'plain', ...props } })
    await component.getByTestId(action).click()
    const editor = component.locator('.tiptap')
    await editor.click()
    await editor.press('ControlOrMeta+A')
    await page.evaluate(() => {
      window.addEventListener(
        'copy',
        (event) => {
          ;(window as typeof window & { copiedText?: string }).copiedText =
            event.clipboardData?.getData('text/plain') ?? ''
        },
        { once: true },
      )
    })
    await editor.press('ControlOrMeta+C')
    expect(await page.evaluate(() => (window as typeof window & { copiedText?: string }).copiedText)).toBe(expected)
  })
}

test('copies leading and trailing empty paragraphs and ordinary U+200B', async ({ mount, page }) => {
  const value = '\n\na\u200Bb\n\n'
  const component = await mount(SenderNewlinesFixture, { props: { modelValue: value } })
  const editor = component.locator('.tiptap')
  await editor.click()
  await editor.press('ControlOrMeta+A')
  await page.evaluate(() => {
    window.addEventListener(
      'copy',
      (event) => {
        ;(window as typeof window & { copiedText?: string }).copiedText =
          event.clipboardData?.getData('text/plain') ?? ''
      },
      { once: true },
    )
  })
  await editor.press('ControlOrMeta+C')
  expect(await page.evaluate(() => (window as typeof window & { copiedText?: string }).copiedText)).toBe(value)
})

test('uses one newline per Enter in model, getContent, submit, and copied text', async ({ mount, page }) => {
  const component = await mount(SenderNewlinesFixture)
  const editor = component.locator('.tiptap')

  await editor.click()
  await editor.pressSequentially('a')
  await editor.press('Shift+Enter')
  await editor.press('Shift+Enter')
  await editor.press('Shift+Enter')
  await editor.pressSequentially('b')

  await expect(component.getByTestId('model')).toHaveJSProperty('textContent', 'a\n\n\nb')
  await component.getByTestId('read').click()
  await expect(component.getByTestId('model')).toHaveJSProperty('textContent', 'a\n\n\nb')
  await component.getByTestId('submit').click()
  await expect(component.getByTestId('submitted')).toHaveJSProperty('textContent', 'a\n\n\nb')

  await page.evaluate(() => {
    window.addEventListener(
      'copy',
      (event) => {
        ;(window as typeof window & { copiedText?: string }).copiedText =
          event.clipboardData?.getData('text/plain') ?? ''
      },
      { once: true },
    )
  })
  await editor.press('ControlOrMeta+A')
  await editor.press('ControlOrMeta+C')
  const copiedText = await page.evaluate(() => (window as typeof window & { copiedText?: string }).copiedText)
  expect(copiedText).toBe('a\n\n\nb')
})

test('preserves trailing Shift+Enter newlines when reading and submitting', async ({ mount }) => {
  const component = await mount(SenderNewlinesFixture)
  const editor = component.locator('.tiptap')

  await editor.click()
  await editor.pressSequentially('a')
  await editor.press('Shift+Enter')
  await editor.press('Shift+Enter')

  await expect(component.getByTestId('model')).toHaveJSProperty('textContent', 'a\n\n')
  await component.getByTestId('read').click()
  await expect(component.getByTestId('model')).toHaveJSProperty('textContent', 'a\n\n')
  await component.getByTestId('submit').click()
  await expect(component.getByTestId('submitted')).toHaveJSProperty('textContent', 'a\n\n')
})

test('synchronizes external multiline model values without changing newline counts', async ({ mount }) => {
  const component = await mount(SenderNewlinesFixture)
  const editor = component.locator('.tiptap')

  await component.getByTestId('set-external').click()
  await expect(editor.locator('p')).toHaveCount(4)
  await component.getByTestId('read').click()

  await expect(component.getByTestId('model')).toHaveJSProperty('textContent', 'a\n\n\nb')
})

test('counts paragraph breaks consistently for pasted and external text', async ({ mount }) => {
  const pasted = await mount(SenderNewlinesFixture, { props: { maxLength: 2 } })
  const pastedEditor = pasted.locator('.tiptap')

  await pastedEditor.evaluate((element) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', 'a\nb')
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
  })
  await pasted.getByTestId('submit').click()
  await expect(pasted.getByTestId('submitted')).toHaveText('')

  const external = await mount(SenderNewlinesFixture, { props: { maxLength: 2, modelValue: 'a\nb' } })
  await external.getByTestId('submit').click()
  await expect(external.getByTestId('submitted')).toHaveText('')
})

test('preserves paragraph breaks when submitting with Mention enabled', async ({ mount }) => {
  const component = await mount(SenderNewlinesFixture, {
    props: { mention: true, modelValue: 'hello\nworld' },
  })

  await component.getByTestId('submit').click()
  await expect(component.getByTestId('submitted')).toHaveJSProperty('textContent', 'hello\nworld')
})

test('preserves leading and trailing newlines when submitting with Mention enabled', async ({ mount }) => {
  const value = '\n\nhello\nworld\n\n'
  const component = await mount(SenderNewlinesFixture, {
    props: { mention: true, modelValue: value },
  })

  await component.getByTestId('submit').click()
  await expect(component.getByTestId('submitted')).toHaveJSProperty('textContent', value)
})

test('treats HTML-like model values as plain text', async ({ mount }) => {
  const html = '<p>Hello &amp; bye</p>'
  const component = await mount(SenderNewlinesFixture, { props: { modelValue: html } })
  const editor = component.locator('.tiptap')

  await expect(editor).toHaveText(html)
  await component.getByTestId('set-external-html').click()
  await expect(editor).toHaveText('<p>second</p>')

  const defaultValue = await mount(SenderNewlinesFixture, { props: { defaultValue: html } })
  await expect(defaultValue.locator('.tiptap')).toHaveText(html)
})

test('normalizes CRLF model updates without moving the caret to the document end', async ({ mount }) => {
  const component = await mount(SenderNewlinesFixture, {
    props: { modelValue: 'first\r\nsecond', normalizeCrLf: true },
  })
  const editor = component.locator('.tiptap')

  await component.getByTestId('set-caret-start').click()
  await editor.pressSequentially('XY')

  await expect(editor).toHaveText('XYfirstsecond')
  await expect(component.getByTestId('model')).toHaveJSProperty('textContent', 'XYfirst\r\nsecond')
})

for (const mention of [false, true]) {
  test(`preserves user U+200B in plain text with mention ${mention}`, async ({ mount }) => {
    const value = 'ภาษา\u200Bไทย'
    const component = await mount(SenderNewlinesFixture, { props: { modelValue: value, mention } })

    await component.getByTestId('read').click()
    await expect(component.getByTestId('model')).toHaveJSProperty('textContent', value)
    await component.getByTestId('submit').click()
    await expect(component.getByTestId('submitted')).toHaveJSProperty('textContent', value)
  })

  test(`counts user U+200B against maxLength with mention ${mention}`, async ({ mount }) => {
    const component = await mount(SenderNewlinesFixture, {
      props: { modelValue: 'ภาษา\u200Bไทย', maxLength: 7, mention },
    })

    await expect(component.locator('.tiptap')).toHaveJSProperty('textContent', 'ภาษา\u200Bไทย')
    await component.getByTestId('submit').click()
    await expect(component.getByTestId('submitted')).toHaveJSProperty('textContent', '')
  })
}

for (const [action, expected] of [
  ['set-nested-quote-only', 'quoted'],
  ['set-nested-empty-paragraph', '\nquoted'],
]) {
  test(`preserves nested draft text through getContent and modelValue for ${action}`, async ({ mount }) => {
    const component = await mount(SenderNestedStructuredDataFixture, { props: { kind: 'plain' } })

    await component.getByTestId(action).click()
    await component.getByTestId('submit').click()
    await expect(component.getByTestId('submitted-text')).toHaveJSProperty('textContent', expected)
    await component.getByTestId('read').click()
    await expect(component.getByTestId('saved-text')).toHaveJSProperty('textContent', expected)
    await expect(component.getByTestId('model-text')).toHaveJSProperty('textContent', expected)
    await expect(component.locator('blockquote')).toHaveCount(1)

    const saved = (await component.getByTestId('saved-text').textContent()) ?? ''
    await component.unmount()
    const restored = await mount(SenderNewlinesFixture, { props: { modelValue: saved } })
    await restored.getByTestId('submit').click()
    await expect(restored.getByTestId('submitted')).toHaveJSProperty('textContent', expected)
  })
}

for (const maxLength of [6, 5]) {
  test(`uses the counted nested paragraph text in default submission with maxLength ${maxLength}`, async ({
    mount,
  }) => {
    const component = await mount(SenderNestedStructuredDataFixture, { props: { kind: 'plain', maxLength } })

    await component.getByTestId('set-nested-quote-only').click()
    await component.getByTestId('submit').click()

    await expect(component.getByTestId('submitted-text')).toHaveJSProperty(
      'textContent',
      maxLength === 6 ? 'quoted' : '',
    )
  })
}

test('preserves nested empty paragraphs in default submission', async ({ mount }) => {
  const component = await mount(SenderNestedStructuredDataFixture, { props: { kind: 'plain', maxLength: 7 } })

  await component.getByTestId('set-nested-empty-paragraph').click()
  await component.getByTestId('submit').click()

  await expect(component.getByTestId('submitted-text')).toHaveJSProperty('textContent', '\nquoted')
})

for (const kind of ['mention', 'template'] as const) {
  test(`includes serialized leaf blocks in text and count for ${kind}`, async ({ mount }) => {
    const component = await mount(SenderNestedStructuredDataFixture, {
      props: { kind, maxLength: 16, serializeLeafBlock: true },
    })

    await component.getByTestId('set-serialized-leaf-content').click()
    await component.getByTestId('submit').click()

    await expect(component.getByTestId('submitted-text')).toHaveJSProperty('textContent', 'head\n[card]\ntail')
  })

  test(`counts serialized leaf block text against maxLength for ${kind}`, async ({ mount }) => {
    const component = await mount(SenderNestedStructuredDataFixture, {
      props: { kind, maxLength: 15, serializeLeafBlock: true },
    })

    await component.getByTestId('set-serialized-leaf-content').click()
    await component.getByTestId('submit').click()

    await expect(component.getByTestId('submitted-text')).toHaveJSProperty('textContent', '')
  })

  test(`serializes a nested block with renderText once for ${kind}`, async ({ mount }) => {
    const component = await mount(SenderNestedStructuredDataFixture, {
      props: { kind, maxLength: 100, serializeNestedBlock: true },
    })

    await component.getByTestId('set-nested-serialized-content').click()
    await component.getByTestId('submit').click()

    await expect(component.getByTestId('submitted-text')).toHaveJSProperty('textContent', 'head\nab\ntail')
  })

  test(`does not count a nested block renderText multiple times for ${kind}`, async ({ mount }) => {
    const component = await mount(SenderNestedStructuredDataFixture, {
      props: { kind, maxLength: 12, serializeNestedBlock: true },
    })

    await component.getByTestId('set-nested-serialized-content').click()
    await component.getByTestId('submit').click()

    await expect(component.getByTestId('submitted-text')).toHaveJSProperty('textContent', 'head\nab\ntail')
  })

  test(`includes nested block paragraphs in ${kind} structured submission data`, async ({ mount }) => {
    const component = await mount(SenderNestedStructuredDataFixture, { props: { kind } })

    await component.getByTestId('set-nested-content').click()
    await component.getByTestId('submit').click()

    const submittedData = JSON.parse((await component.getByTestId('submitted-data').textContent()) || '[]') as Array<{
      content?: string
    }>
    expect(submittedData.map((item) => item.content ?? '').join('')).toBe('quoted\ntail')
    await expect(component.getByTestId('submitted-text')).toHaveJSProperty('textContent', 'quoted\ntail')
  })

  test(`does not count a nested block boundary as an extra newline for ${kind}`, async ({ mount }) => {
    const component = await mount(SenderNestedStructuredDataFixture, { props: { kind, maxLength: 6 } })

    await component.getByTestId('set-nested-quote-only').click()
    await component.getByTestId('submit').click()

    await expect(component.getByTestId('submitted-text')).toHaveJSProperty('textContent', 'quoted')
  })

  test(`preserves nested empty paragraphs for ${kind}`, async ({ mount }) => {
    const component = await mount(SenderNestedStructuredDataFixture, { props: { kind } })

    await component.getByTestId('set-nested-empty-paragraph').click()
    await component.getByTestId('submit').click()

    await expect(component.getByTestId('submitted-text')).toHaveJSProperty('textContent', '\nquoted')
  })
}
