import { expect, openScenario, test } from './helpers/harness'

test.beforeEach(async ({ page }) => openScenario(page, 'sender-actions'))

test('SA-04 counts graphemes and restores submission after deletion', async ({ page }) => {
  const editor = page.getByRole('region', { name: 'Submit and clear' }).locator('[contenteditable="true"]')
  const count = page.getByTestId('word-count')
  const value = 'e\u0301🙂'
  await editor.fill(value)
  await expect(count).toHaveText('2/2')
  await editor.press('End')
  await editor.press('x')
  await expect(count).toHaveText('3/2')
  await editor.press('Enter')
  await editor.press('Backspace')
  await expect(count).toHaveText('2/2')
  await editor.press('Enter')
  await expect(page.getByTestId('sender-events')).toHaveText(
    JSON.stringify([
      ['update', value],
      ['update', value + 'x'],
      ['update', value],
      ['submit', value],
    ]),
  )
})
