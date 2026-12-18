import { expect, openScenario, test } from './helpers/harness'

test('AG-01 reports primary and overflow operation names', async ({ page }) => {
  await openScenario(page, 'action-group')
  const scenario = page.getByTestId('action-group-scenario')

  await scenario.getByRole('button', { name: 'Primary' }).click()
  await expect(scenario.getByTestId('action-group-events')).toHaveText('primary')
  await scenario.getByRole('button', { name: 'More actions' }).click()
  const overflow = scenario.getByRole('button', { name: 'Overflow' })
  await expect(overflow).toBeVisible()
  await scenario.getByTestId('action-group-outside').click()
  await expect(overflow).toBeHidden()

  await scenario.getByRole('button', { name: 'More actions' }).click()
  await overflow.click()
  await expect(scenario.getByTestId('action-group-events')).toHaveText('primary,overflow')
  await expect(overflow).toBeHidden()
})
