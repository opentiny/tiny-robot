import { expect, test } from '@playwright/experimental-ct-vue'
import PromptsFixture from './Prompts.fixture.vue'

for (const standalone of [true, false]) {
  test(`${standalone ? 'Prompt' : 'Prompts'} ignores disabled pointer hits and forwards the original click`, async ({
    mount,
    page,
  }) => {
    const host = await mount(PromptsFixture, { props: { standalone } })
    const disabled = host.getByRole('heading', { name: 'Unavailable' })
    await expect(disabled).toBeVisible()
    // Hit-test the user's pointer position even when the target ignores pointer events.
    const { x, y } = await disabled.evaluate((el) => {
      const rect = el.getBoundingClientRect()
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    })
    await page.mouse.click(x, y)
    await expect(host.getByRole('status')).toBeEmpty()
    await host.getByText('Create a summary').click()
    await expect(host.getByRole('status')).toHaveText(standalone ? 'click:standalone' : 'click:on')
  })
}

test('Prompts wraps at narrow widths and keeps footer clicks separate', async ({ mount, page }) => {
  await page.setViewportSize({ width: 640, height: 480 })
  const host = await mount(PromptsFixture)
  const headings = host.getByRole('heading')
  await expect(headings).toHaveCount(2)
  const rows = () =>
    headings.evaluateAll((nodes) => new Set(nodes.map((node) => node.getBoundingClientRect().top)).size)
  await expect.poll(rows).toBe(1)
  await page.setViewportSize({ width: 320, height: 480 })
  await expect.poll(rows).toBe(2)
  await expect(headings.last()).toBeInViewport({ ratio: 1 })
  await host.getByRole('button', { name: 'More (0)' }).click()
  await expect(host.getByRole('button', { name: 'More (1)' })).toBeVisible()
  await expect(host.getByRole('status')).toBeEmpty()
})
