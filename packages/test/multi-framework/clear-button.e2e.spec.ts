import { expect, openScenario, test } from './helpers/harness'

test.beforeEach(async ({ page }) => openScenario(page, 'sender-actions'))

test('SA-03 clears with an update and restores editor focus', async ({ page }) => {
  const region = page.getByRole('region', { name: 'Submit and clear' })
  await region.getByRole('button', { name: 'Set draft' }).click()
  await region.getByRole('button', { name: 'Clear draft' }).click()
  const editor = region.locator('[contenteditable="true"]')
  await expect(editor).toBeFocused()
  await expect(editor).toBeEmpty()
  await expect(page.getByTestId('sender-events')).toHaveText('[["update",""],["clear"]]')
})

for (const setting of ['Toggle clearable', 'Toggle clear disabled']) {
  test('SA-03 hides the clear action for ' + setting, async ({ page }) => {
    const region = page.getByRole('region', { name: 'Submit and clear' })
    await region.getByRole('button', { name: setting }).click()
    await region.getByRole('button', { name: 'Set draft' }).click()
    await expect(region.getByRole('button', { name: 'Clear draft' })).toHaveCount(0)
    await expect(region.locator('[contenteditable="true"]')).toHaveText('保留稿')
  })
}
