import { expect, openScenario, test } from './helpers/harness'

test('AG-01 reports primary and overflow operation names', async ({ page }) => {
  await openScenario(page, 'action-group')
  const scenario = page.getByTestId('action-group-scenario')

  await scenario.getByRole('button', { name: 'Primary' }).click()
  await expect(scenario.getByTestId('action-group-events')).toHaveText('primary')
  await scenario.getByRole('button', { name: '更多' }).click()
  await scenario.getByText('Overflow', { exact: true }).click()
  await expect(scenario.getByTestId('action-group-events')).toHaveText('primary,overflow')
})
