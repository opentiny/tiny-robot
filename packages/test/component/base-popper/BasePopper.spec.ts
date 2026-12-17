import { expect, test } from '@playwright/experimental-ct-vue'
import BasePopperFixture from './BasePopper.fixture.vue'

test.describe('BasePopper Vue baseline', () => {
  test('BP-01 follows scrolling and responds to the public update method', async ({ mount, page }) => {
    const component = await mount(BasePopperFixture)
    const trigger = component.getByRole('button', { name: 'Open panel' })

    await trigger.click()
    const panel = page.getByRole('dialog', { name: 'Floating panel' })
    await expect(panel).toBeVisible()

    const initialTop = (await panel.boundingBox())!.y
    await component.getByTestId('scroll-host').evaluate((element) => {
      element.scrollTop = 100
    })

    await expect.poll(async () => (await panel.boundingBox())!.y).not.toBe(initialTop)

    const triggerBeforeMove = await trigger.boundingBox()
    await component.getByRole('button', { name: 'Move ancestor' }).click()
    await expect.poll(async () => (await trigger.boundingBox())!.y).not.toBe(triggerBeforeMove!.y)
    await expect
      .poll(async () => {
        const triggerBox = await trigger.boundingBox()
        const panelBox = await panel.boundingBox()
        return Math.abs(panelBox!.y - (triggerBox!.y + triggerBox!.height))
      })
      .toBeGreaterThan(2)

    await component.getByRole('button', { name: 'Update position' }).click()

    await expect(component.getByTestId('update-count')).toHaveText('1')
    await expect
      .poll(async () => {
        const triggerBox = await trigger.boundingBox()
        const panelBox = await panel.boundingBox()
        return Math.abs(panelBox!.y - (triggerBox!.y + triggerBox!.height))
      })
      .toBeLessThan(2)
  })

  test('BP-02 falls back from an invalid appendTo target and cleans up on unmount', async ({ mount, page }) => {
    const component = await mount(BasePopperFixture, { props: { appendTo: '#missing-panel-host' } })
    await component.getByRole('button', { name: 'Open panel' }).click()

    const panel = page.getByRole('dialog', { name: 'Floating panel' })
    await expect(panel).toBeVisible()
    await expect
      .poll(() => panel.evaluate((element) => element.parentElement?.parentElement === document.body))
      .toBe(true)

    await component.unmount()
    await expect(panel).toHaveCount(0)

    const remounted = await mount(BasePopperFixture, { props: { appendTo: '#missing-panel-host' } })
    await remounted.getByRole('button', { name: 'Open panel' }).click()
    await expect(page.getByRole('dialog', { name: 'Floating panel' })).toBeVisible()
    await remounted.unmount()
    await expect(panel).toHaveCount(0)
  })
})
