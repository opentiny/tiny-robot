import { expect, openScenario, test } from './helpers/harness'

test('BP-01 keeps the floating menu usable inside a scroll host', async ({ page }) => {
  await openScenario(page, 'base-popper')
  const scenario = page.getByTestId('base-popper-scenario')
  const trigger = scenario.getByTestId('base-popper-trigger')

  await trigger.click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()

  const readAlignment = async () => {
    const triggerBox = await trigger.boundingBox()
    const menuBox = await menu.boundingBox()
    return triggerBox!.y - (menuBox!.y + menuBox!.height)
  }

  const initialTriggerTop = (await trigger.boundingBox())!.y
  const initialMenuTop = (await menu.boundingBox())!.y
  const initialGap = await readAlignment()

  await scenario.getByTestId('floating-scroll-host').evaluate((element) => {
    element.scrollTop = 100
  })

  await expect(trigger).toBeVisible()
  await expect.poll(async () => (await trigger.boundingBox())!.y).not.toBe(initialTriggerTop)
  await expect.poll(async () => (await menu.boundingBox())!.y).not.toBe(initialMenuTop)
  await expect.poll(readAlignment).toBeCloseTo(initialGap, 0)
  await expect(menu).toBeVisible()
  await page.getByRole('menuitem', { name: 'Second item' }).click()
  await expect(scenario.getByTestId('selected-item')).toHaveText('second')
})

test('BP-02 falls back to body and removes the floating menu on unmount', async ({ page }) => {
  await openScenario(page, 'base-popper', { params: { 'missing-target': 'true' } })
  const scenario = page.getByTestId('base-popper-scenario')
  const trigger = scenario.getByTestId('base-popper-trigger')

  await trigger.click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect.poll(() => menu.evaluate((element) => element.parentElement?.parentElement === document.body)).toBe(true)

  await scenario.getByTestId('base-popper-unmount').evaluate((element) => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: false, cancelable: true }))
  })
  await expect(menu).toHaveCount(0)

  await scenario.getByTestId('base-popper-remount').click()
  await scenario.getByTestId('base-popper-trigger').click()
  await expect(page.getByRole('menu')).toBeVisible()
  await scenario.getByTestId('base-popper-unmount').evaluate((element) => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: false, cancelable: true }))
  })
  await expect(page.getByRole('menu')).toHaveCount(0)
})
