import { expect, openScenario, test } from './helpers/harness'

async function clickLastVisibleButton(buttons: import('@playwright/test').Locator) {
  const count = await buttons.count()
  for (let index = count - 1; index >= 0; index -= 1) {
    const button = buttons.nth(index)
    if (await button.isVisible()) {
      await button.click()
      return
    }
  }
  throw new Error('No visible feedback action button found')
}

test('FB-01 keeps operation overflow, sources, and actions observable', async ({ page }) => {
  await openScenario(page, 'feedback')
  const scenario = page.getByTestId('feedback-scenario')

  await scenario.getByRole('button', { name: '编辑' }).click()
  await expect(scenario.getByTestId('feedback-operation-events')).toHaveText('edit')

  await scenario.getByRole('button', { name: '更多' }).click()
  await scenario.getByTestId('feedback-outside').click()
  await expect(scenario.getByText('删除', { exact: true })).toBeHidden()

  await scenario.getByRole('button', { name: '更多' }).click()
  await scenario.getByText('删除', { exact: true }).click()
  await expect(scenario.getByTestId('feedback-operation-events')).toHaveText('edit,delete')

  const sources = scenario.getByText('2条来源', { exact: true })
  await sources.click()
  await expect(scenario.getByRole('link', { name: 'Source one' })).toHaveAttribute('href', 'https://example.com/one')
  await expect(scenario.getByRole('link', { name: 'Source two' })).toHaveAttribute('href', 'https://example.com/two')
  await sources.click()
  await expect(scenario.getByRole('link', { name: 'Source one' })).toBeHidden()

  await clickLastVisibleButton(scenario.getByTestId('feedback-component').locator('button'))
  await scenario.getByText('刷新', { exact: true }).click()
  await expect(scenario.getByTestId('feedback-action-events')).toHaveText('refresh')
})
