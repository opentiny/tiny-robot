import { expect, test } from '@playwright/experimental-ct-vue'
import type { Locator } from '@playwright/test'
import DragOverlayFixture from './DragOverlay.fixture.vue'

async function expectTargetRect(overlay: Locator, target: Locator) {
  await expect(overlay).toBeVisible()
  await expect
    .poll(async () => {
      const [actual, expected] = await Promise.all([
        overlay.evaluate((element) => {
          const { x, y, width, height } = element.getBoundingClientRect()
          const style = getComputedStyle(element)
          return { x, y, width, height, boxSizing: style.boxSizing, padding: style.padding }
        }),
        target.boundingBox(),
      ])
      if (!actual || !expected) return Infinity
      return {
        x: actual.x - expected.x,
        y: actual.y - expected.y,
        extraWidth: actual.width - expected.width,
        extraHeight: actual.height - expected.height,
        boxSizing: actual.boxSizing,
        padding: actual.padding,
      }
    })
    .toEqual({ x: 0, y: 0, extraWidth: 80, extraHeight: 80, boxSizing: 'content-box', padding: '40px' })
}

test('DO-01 follows the target through scroll, replacement, null and remount', async ({ mount, page }) => {
  const first = await mount(DragOverlayFixture, { props: { label: 'First instance' } })
  const primary = first.getByTestId('primary')
  const oldTarget = await primary.elementHandle()
  const overlay = first.getByTestId('overlay')
  const scroll = first.getByTestId('scroll-host')
  const transfer = await page.evaluateHandle(() => {
    const data = new DataTransfer()
    data.items.add(new File(['ok'], 'ok.txt', { type: 'text/plain' }))
    return data
  })

  await primary.dispatchEvent('dragenter', { dataTransfer: transfer })
  await expect(first.getByText('First instance active')).toBeVisible()
  await expectTargetRect(overlay, primary)
  await scroll.evaluate((el) => {
    el.scrollTop = 72
  })
  await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBe(72)
  await expect.poll(async () => (await primary.boundingBox())!.y).toBeLessThan((await scroll.boundingBox())!.y)
  await expectTargetRect(overlay, primary)

  await first.getByRole('button', { name: 'Switch overlay target' }).click()
  await expectTargetRect(overlay, first.getByTestId('alternate'))
  await first.getByRole('button', { name: 'Remove alternate target' }).click()
  await expect(first.getByTestId('alternate')).toHaveCount(0)
  await expect(overlay).toBeHidden()
  await expect(first.getByTestId('calls')).toHaveText('[true]')

  await first.unmount()
  const second = await mount(DragOverlayFixture, { props: { label: 'Second instance' } })
  await oldTarget.dispatchEvent('dragenter', { dataTransfer: transfer })
  await expect(second.getByTestId('overlay')).toBeHidden()
  await expect(second.getByTestId('calls')).toHaveText('[]')
  await second.getByTestId('primary').dispatchEvent('dragenter', { dataTransfer: transfer })
  await expect(second.getByText('Second instance active')).toBeVisible()
  await expectTargetRect(second.getByTestId('overlay'), second.getByTestId('primary'))
  await expect(second.getByTestId('calls')).toHaveText('[true]')
  await expect(page.getByText('First instance active')).toHaveCount(0)
})
