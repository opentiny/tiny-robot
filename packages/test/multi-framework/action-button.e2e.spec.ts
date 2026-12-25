import { expect, openScenario, test } from './helpers/harness'

test.beforeEach(async ({ page }) => openScenario(page, 'sender-actions'))

test('SA-01 activates once and skips disabled action', async ({ page }) => {
  const toggle = page.getByRole('button', { name: 'Toggle action disabled' })
  const bookmark = page.getByRole('button', { name: 'Bookmark' })
  await expect(bookmark.getByText('★')).toBeVisible()
  await toggle.focus()
  await page.keyboard.press('Tab')
  await expect(bookmark).toBeFocused()
  await page.keyboard.press('Space')
  await toggle.click()
  await expect(bookmark).toBeDisabled()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'After action' })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.getByTestId('activations')).toHaveText('1')
})
