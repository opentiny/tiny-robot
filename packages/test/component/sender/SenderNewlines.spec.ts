import { expect, test } from '@playwright/experimental-ct-vue'
import SenderNewlinesFixture from './SenderNewlines.fixture.vue'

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
