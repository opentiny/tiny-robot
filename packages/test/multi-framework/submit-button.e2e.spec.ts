import { expect, openScenario, test } from './helpers/harness'

test.beforeEach(async ({ page }) => openScenario(page, 'sender-actions'))

test('SA-02 handles attachment-only, over-limit and loading states', async ({ page }) => {
  const region = page.getByRole('region', { name: 'Submit and clear' })
  const editor = region.locator('[contenteditable="true"]')
  await region.getByRole('button', { name: 'Attach file' }).click()
  const submit = region.getByRole('button', { name: 'Submit draft' })
  await submit.click()
  await editor.fill('过长稿')
  await submit.click({ force: true })
  await expect(editor).toHaveText('过长稿')
  await region.getByRole('button', { name: 'Toggle loading' }).click()
  await region.getByRole('button', { name: 'Stop request' }).click()
  await expect(page.getByTestId('sender-events')).toHaveText('[["submit",""],["update","过长稿"],["cancel"]]')
})
