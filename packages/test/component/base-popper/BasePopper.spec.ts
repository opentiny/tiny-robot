import { expect, test } from '@playwright/experimental-ct-vue'
import BasePopperFixture from './BasePopper.fixture.vue'

test.describe('BasePopper Vue baseline', () => {
  test('BP-01 follows a scroll container after the public update method', async ({ mount, page }) => {
    const component = await mount(BasePopperFixture)
    const trigger = component.getByRole('button', { name: 'Open panel' })

    await trigger.click()
    const panel = page.getByRole('dialog', { name: 'Floating panel' })
    await expect(panel).toBeVisible()

    const initialTop = (await panel.boundingBox())!.y
    await component.getByTestId('scroll-host').evaluate((element) => {
      element.scrollTop = 100
    })
    await component.getByRole('button', { name: 'Update position' }).click()

    await expect(component.getByTestId('update-count')).toHaveText('1')
    await expect.poll(async () => (await panel.boundingBox())!.y).not.toBe(initialTop)
  })

  test('BP-02 falls back from an invalid appendTo target and cleans up on unmount', async ({ mount, page }) => {
    const component = await mount(BasePopperFixture)
    await component.getByRole('button', { name: 'Use missing target' }).click()
    await component.getByRole('button', { name: 'Open panel' }).click()

    await expect(page.getByRole('dialog', { name: 'Floating panel' })).toBeVisible()
    await component.unmount()
    await expect(page.getByRole('dialog', { name: 'Floating panel' })).toHaveCount(0)
  })
})
