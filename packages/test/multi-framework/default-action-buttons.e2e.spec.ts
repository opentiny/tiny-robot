import { expect, openScenario, test } from './helpers/harness'

test.beforeEach(async ({ page }) => openScenario(page, 'sender-actions'))

for (const mode of ['single', 'multiple'] as const) {
  test(`SA-05 keeps prepend reachable in blank, populated and loading ${mode}`, async ({ page }) => {
    const region = page.getByRole('region', { name: 'Default actions' })
    const sender = region.getByTestId('default-sender')
    const prepend = sender.getByRole('button', { name: 'Prepend action' })
    const editor = sender.locator('[contenteditable="true"]')
    const clear = sender.getByRole('button', { name: '', exact: true })
    // The Vue submit control has no native button role or accessible name.
    // The configured tooltip supplies the ARIA description on the real submit control.
    const submit = sender.locator('[aria-describedby]')
    const stop = sender.getByText('Stop default', { exact: true })
    if (mode === 'multiple') await region.getByRole('button', { name: 'Switch default layout' }).click()
    await expect(sender.getByText('Multiple layout footer', { exact: true })).toHaveCount(mode === 'multiple' ? 1 : 0)

    await prepend.click()
    await expect(editor).toBeEmpty()
    await expect(clear).toHaveCount(0)
    await expect(submit).toHaveCount(0)
    await expect(stop).toHaveCount(0)

    await editor.fill('草稿')
    await prepend.click()
    await expect(clear).toBeVisible()
    await expect(stop).toHaveCount(0)
    await submit.hover()
    await expect(page.getByRole('tooltip').filter({ hasText: 'Send default' })).toBeVisible()
    await submit.click()

    await region.getByRole('button', { name: 'Toggle default loading' }).click()
    await prepend.click()
    await expect(clear).toHaveCount(0)
    await expect(submit).toHaveCount(0)
    await expect(stop).toBeVisible()
    await stop.click()
    await expect(region.getByTestId('prepends')).toHaveText('3')
    await expect(page.getByTestId('sender-events')).toHaveText('[["default-submit","草稿"],["default-cancel"]]')
  })
}
