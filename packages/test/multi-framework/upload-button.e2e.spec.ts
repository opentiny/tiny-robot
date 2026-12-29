import { expect, openScenario, test } from './helpers/harness'

test.beforeEach(async ({ page }) => openScenario(page, 'sender-actions'))

test('SA-06 handles the input cancel event and selects the same name again', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Choose file' })
  const choose = async () => {
    const pending = page.waitForEvent('filechooser')
    await button.click()
    return pending
  }
  const cancelled = await choose()
  await cancelled.element().dispatchEvent('cancel')
  await expect(page.getByTestId('uploaded-files')).toHaveText('["old.txt"]')
  await expect(page.getByTestId('selections')).toHaveText('[]')
  const selected = await choose()
  const file = { name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('note') }
  const event = [{ name: 'note.txt', size: 4, isFile: true }]
  await selected.setFiles(file)
  await expect(page.getByTestId('selections')).toHaveText(JSON.stringify([event]))
  const reselected = await choose()
  expect(await reselected.element().evaluate((input) => (input instanceof HTMLInputElement ? input.value : null))).toBe(
    '',
  )
  await reselected.setFiles(file)
  await expect(page.getByTestId('selections')).toHaveText(JSON.stringify([event, event]))
  await expect(page.getByTestId('uploaded-files')).toHaveText('["old.txt","note.txt"]')
})
