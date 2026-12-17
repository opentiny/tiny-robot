import { expect, openScenario, test } from './helpers/harness'

test('BP-01 keeps the floating menu usable inside a scroll host', async ({ page }) => {
  await openScenario(page, 'base-popper')
  const scenario = page.getByTestId('base-popper-scenario')
  const trigger = scenario.getByTestId('base-popper-trigger')

  await trigger.click()
  await expect(page.getByRole('menu')).toBeVisible()
  await scenario.getByTestId('floating-scroll-host').evaluate((element) => {
    element.scrollTop = 100
  })
  await expect(page.getByRole('menu')).toBeVisible()
  await page.getByRole('menuitem', { name: 'Second item' }).click()
  await expect(scenario.getByTestId('selected-item')).toHaveText('second')
})
