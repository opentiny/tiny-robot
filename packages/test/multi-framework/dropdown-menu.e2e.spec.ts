import { expect, openScenario, test } from './helpers/harness'

test('DM-01 opens, navigates, selects, and restores focus in a dropdown menu', async ({ page }) => {
  await openScenario(page, 'dropdown-menu')
  const scenario = page.getByTestId('dropdown-menu-scenario')
  const trigger = scenario.getByTestId('dropdown-trigger')

  await trigger.focus()
  await trigger.press('ArrowDown')
  const reasoning = page.getByRole('menuitem', { name: 'Reasoning model' })
  const fast = page.getByRole('menuitem', { name: 'Fast model' })
  await expect(reasoning).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(fast).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(scenario.getByTestId('selected-item')).toHaveText('fast')
  await expect(trigger).toBeFocused()

  await trigger.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await page.getByRole('menuitem', { name: 'Reasoning model' }).press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('DM-02 closes from an external control', async ({ page }) => {
  await openScenario(page, 'dropdown-menu')
  const scenario = page.getByTestId('dropdown-menu-scenario')
  await scenario.getByTestId('dropdown-trigger').click()
  await expect(page.getByRole('menu')).toBeVisible()
  await scenario.getByTestId('dropdown-outside').click()
  await expect(page.getByRole('menu')).toBeHidden()
})
