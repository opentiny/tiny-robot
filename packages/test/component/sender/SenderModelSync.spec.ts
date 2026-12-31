import { expect, test } from '@playwright/experimental-ct-vue'
import type { Locator } from '@playwright/test'
import SenderModelSyncFixture from './SenderModelSync.fixture.vue'

async function setModel(component: Locator, value: string) {
  await component.getByTestId('model').evaluate((element, text) => {
    const input = element as HTMLInputElement
    input.value = text
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
}

async function endComposition(editor: Locator, text?: string) {
  await editor.evaluate((element, value) => {
    if (value !== undefined) {
      element.querySelector('p')!.firstChild!.nodeValue = value
      const range = document.createRange()
      range.selectNodeContents(element)
      range.collapse(false)
      const selection = window.getSelection()!
      selection.removeAllRanges()
      selection.addRange(range)
    }
    element.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: value ?? '' }))
    if (value !== undefined) {
      element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }))
    }
  }, text)
}

test.describe('Sender model synchronization after composition', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  })

  test('preserves the final DOM input instead of restoring the stale model', async ({ mount, page }) => {
    const component = await mount(SenderModelSyncFixture)
    const editor = component.locator('.tiptap')

    await editor.focus()
    await editor.dispatchEvent('compositionstart')
    await setModel(component, 'niha')
    await endComposition(editor, '你好')
    await page.clock.runFor(30)

    await expect(editor).toHaveText('你好')
    await expect(component.getByTestId('model')).toHaveValue('你好')
  })

  test('preserves external updates when composition produces no new input', async ({ mount, page }) => {
    const component = await mount(SenderModelSyncFixture)
    const editor = component.locator('.tiptap')

    await editor.dispatchEvent('compositionstart')
    await setModel(component, 'external')
    await endComposition(editor)
    await page.clock.runFor(30)

    await expect(editor).toHaveText('external')
  })

  test('defers model changes during the pending synchronization and uses the latest value', async ({ mount, page }) => {
    const component = await mount(SenderModelSyncFixture)
    const editor = component.locator('.tiptap')

    await editor.dispatchEvent('compositionstart')
    await setModel(component, 'first')
    await endComposition(editor)
    await setModel(component, 'latest')
    await expect(editor).toHaveText('nihao')
    await page.clock.runFor(30)

    await expect(editor).toHaveText('latest')
  })

  test('cancels the previous synchronization when a new composition starts', async ({ mount, page }) => {
    const component = await mount(SenderModelSyncFixture)
    const editor = component.locator('.tiptap')

    await editor.dispatchEvent('compositionstart')
    await setModel(component, 'external')
    await endComposition(editor)
    await editor.dispatchEvent('compositionstart')
    await page.clock.runFor(30)
    await expect(editor).toHaveText('nihao')
    await endComposition(editor)
    await page.clock.runFor(30)

    await expect(editor).toHaveText('external')
  })

  test('cancels pending synchronization on unmount', async ({ mount, page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    const component = await mount(SenderModelSyncFixture)
    const editor = component.locator('.tiptap')

    await editor.dispatchEvent('compositionstart')
    await setModel(component, 'external')
    await endComposition(editor)
    await component.unmount()
    await page.clock.runFor(30)

    expect(errors).toEqual([])
  })

  test('applies the latest empty model silently after composition', async ({ mount, page }) => {
    const component = await mount(SenderModelSyncFixture)
    const editor = component.locator('[contenteditable="true"]')
    await editor.dispatchEvent('compositionstart')
    await setModel(component, 'external')
    await setModel(component, '')
    await expect(editor).toHaveText('nihao')
    await endComposition(editor)
    await page.clock.runFor(30)

    await expect(editor).toBeEmpty()
    await expect(component.getByTestId('input-count')).toHaveText('0')
  })

  test('keeps the selection when the latest model matches the composition draft', async ({ mount, page }) => {
    const component = await mount(SenderModelSyncFixture)
    const editor = component.locator('[contenteditable="true"]')
    await editor.press('End')
    await editor.press('Shift+ArrowLeft')
    await editor.dispatchEvent('compositionstart')
    await setModel(component, 'external')
    await setModel(component, 'nihao')
    await endComposition(editor)
    await page.clock.runFor(30)

    await expect.poll(() => editor.evaluate(() => window.getSelection()?.toString())).toBe('o')
    await expect(component.getByTestId('input-count')).toHaveText('0')
  })

  test('applies ordinary external model updates without waiting for a timer', async ({ mount }) => {
    const component = await mount(SenderModelSyncFixture)

    await setModel(component, 'external')

    await expect(component.locator('.tiptap')).toHaveText('external')
  })

  test('applies a host restore after a different model value in the same Vue flush', async ({ mount }) => {
    const component = await mount(SenderModelSyncFixture, { props: { restoreAfterOverride: true } })
    const editor = component.locator('[contenteditable="true"]')

    await editor.fill('draft')

    await expect(component.getByTestId('model')).toHaveValue('draft')
    await expect(editor).toHaveText('draft')
    await expect(component.getByTestId('update-count')).toHaveText('1')
    await expect(component.getByTestId('input-count')).toHaveText('1')
  })

  for (const duringPendingSync of [false, true]) {
    test(`preserves a mention on v-model echo after removing the trailing space${duringPendingSync ? ' during pending IME sync' : ''}`, async ({
      mount,
      page,
    }) => {
      const component = await mount(SenderModelSyncFixture, { props: { withMention: true } })
      const editor = component.locator('[contenteditable="true"]')
      const mention = editor.getByText('@Model Sync User', { exact: true })
      await expect(mention).toBeVisible()
      await setModel(component, '')
      await editor.pressSequentially('@Model')
      await editor.press('Enter')
      await expect(mention).toBeVisible()
      await expect(component.getByTestId('model')).toHaveValue('@Model Sync User ')
      await expect(component.getByTestId('editor-selection')).toHaveText('3')
      const updates = Number(await component.getByTestId('update-count').textContent())
      const inputs = Number(await component.getByTestId('input-count').textContent())

      if (duringPendingSync) {
        await editor.dispatchEvent('compositionstart')
        await setModel(component, 'external')
        await endComposition(editor)
      }
      await editor.press('Backspace')
      await page.clock.runFor(30)

      await expect(component.getByTestId('model')).toHaveValue('@Model Sync User')
      await expect(mention).toBeVisible()
      await expect(component.getByTestId('editor-selection')).toHaveText('2')
      await expect(component.getByTestId('update-count')).toHaveText(String(updates + 1))
      await expect(component.getByTestId('input-count')).toHaveText(String(inputs + 1))
      await editor.press('Enter')
      await expect(component.getByTestId('submit-count')).toHaveText('1')
    })
  }

  test('silently clears a mention-only document after IME synchronization', async ({ mount, page }) => {
    const component = await mount(SenderModelSyncFixture, { props: { withMention: true } })
    const editor = component.locator('[contenteditable="true"]')
    const mention = editor.getByText('@Model Sync User', { exact: true })
    await expect(mention).toBeVisible()

    await editor.dispatchEvent('compositionstart')
    await setModel(component, '')
    await expect(mention).toBeVisible()
    await endComposition(editor)
    await page.clock.runFor(30)

    await expect(mention).toHaveCount(0)
    await expect(editor).toBeEmpty()
    await expect(component.getByTestId('update-count')).toHaveText('0')
    await expect(component.getByTestId('input-count')).toHaveText('0')
  })

  for (const value of [undefined, '']) {
    test(`clears a mention-only document when modelValue becomes ${JSON.stringify(value) ?? value} without echoing events`, async ({
      mount,
    }) => {
      const component = await mount(SenderModelSyncFixture, { props: { withMention: true } })
      const editor = component.locator('[contenteditable="true"]')
      const mention = editor.getByText('@Model Sync User', { exact: true })
      await expect(mention).toBeVisible()

      if (value === undefined) await component.getByTestId('clear-model-to-undefined').click()
      else await setModel(component, value)

      await expect(mention).toHaveCount(0)
      await expect(editor).toBeEmpty()
      await expect(component.getByTestId('update-count')).toHaveText('0')
      await expect(component.getByTestId('input-count')).toHaveText('0')
      await editor.press('Enter')
      await expect(component.getByTestId('submit-count')).toHaveText('0')
    })
  }

  test('normalizes CRLF model echoes before applying deferred composition updates', async ({ mount, page }) => {
    const component = await mount(SenderModelSyncFixture, {
      props: { initialValue: 'first\r\nsecond', normalizeCrLf: true },
    })
    const editor = component.locator('.tiptap')

    await editor.focus()
    await editor.press('ControlOrMeta+Home')
    await editor.dispatchEvent('compositionstart')
    await editor.pressSequentially('X')
    await endComposition(editor)
    await page.clock.runFor(30)
    await editor.pressSequentially('Y')

    await expect(editor).toHaveText('XYfirstsecond')
    await expect(component.getByTestId('model-value')).toHaveJSProperty('textContent', 'XYfirst\r\nsecond')
  })
})
