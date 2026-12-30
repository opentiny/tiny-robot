import { expect, test } from '@playwright/experimental-ct-vue'
import type { Locator } from '@playwright/test'
import FeedbackFixture from './Feedback.fixture.vue'

async function clickLastVisibleButton(buttons: Locator) {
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

test.describe('Feedback Vue baseline', () => {
  test('FB-01 emits operation callbacks once and closes the overflow menu', async ({ mount }) => {
    const component = await mount(FeedbackFixture)

    await component.getByRole('button', { name: '编辑' }).click()
    await expect(component.getByTestId('operation-events')).toHaveText('edit')
    await expect(component.getByTestId('callback-events')).toHaveText('edit')

    await component.getByRole('button', { name: '更多' }).click()
    await expect(component.getByText('删除', { exact: true })).toBeVisible()
    await component.getByTestId('outside-control').click()
    await expect(component.getByText('删除', { exact: true })).toBeHidden()

    await component.getByRole('button', { name: '更多' }).click()
    await component.getByText('删除', { exact: true }).click()
    await expect(component.getByTestId('operation-events')).toHaveText('edit,delete')
    await expect(component.getByTestId('callback-events')).toHaveText('edit,delete')
    await expect(component.getByText('删除', { exact: true })).toBeHidden()
  })

  test('FB-01 expands sources and emits an action name from the overflow group', async ({ mount }) => {
    const component = await mount(FeedbackFixture)

    const sources = component.getByText('2条来源', { exact: true })
    await sources.click()
    await expect(component.getByRole('link', { name: 'Source one' })).toHaveAttribute('href', 'https://example.com/one')
    await expect(component.getByRole('link', { name: 'Source two' })).toHaveAttribute('href', 'https://example.com/two')
    await sources.click()
    await expect(component.getByRole('link', { name: 'Source one' })).toBeHidden()

    await clickLastVisibleButton(component.getByTestId('feedback').locator('button'))
    await component.getByText('刷新', { exact: true }).click()
    await expect(component.getByTestId('action-events')).toHaveText('refresh')
  })
})

test('Feedback keeps overflow groups independent and dismisses actions without firing callbacks', async ({ mount }) => {
  const host = await mount(FeedbackFixture, { props: { customCopy: true } })
  // The custom copy control leaves a single icon-only button in the closed toolbar.
  const actions = host
    .getByTestId('feedback')
    .getByRole('button')
    .filter({ hasNotText: /编辑|更多|复制/ })
  const operations = host.getByRole('button', { name: '更多' })
  const remove = host.getByText('删除', { exact: true })
  const refresh = host.getByText('刷新', { exact: true })
  await operations.click()
  await expect(remove).toBeVisible()
  await actions.click()
  await expect(remove).toBeHidden()
  await expect(refresh).toBeVisible()
  await host.getByRole('button', { name: 'Outside control' }).click()
  await expect(refresh).toBeHidden()
  await expect(host.getByTestId('callback-events')).toBeEmpty()
  await expect(host.getByTestId('action-events')).toBeEmpty()
  await expect(host.getByTestId('operation-events')).toBeEmpty()

  await actions.click()
  await refresh.click()
  await expect(refresh).toBeHidden()
  await expect(host.getByTestId('action-events')).toHaveText('refresh')
  await expect(host.getByTestId('operation-events')).toBeEmpty()
  await operations.click()
  await remove.click()
  await expect(host.getByTestId('operation-events')).toHaveText('delete')
  await expect(host.getByTestId('action-events')).toHaveText('refresh')
  await expect(host.getByTestId('callback-events')).toHaveText('refresh,delete')
})

test('Feedback reveals all remaining links from a single line of sources', async ({ mount, page }) => {
  await page.setViewportSize({ width: 400, height: 600 })
  const host = await mount(FeedbackFixture, { props: { limitedSources: true } })
  await host.getByText('10条来源').click()
  const links = host.getByRole('link')
  const more = host.getByText(/^\s*\d+\+\s*$/)
  await expect(more).toBeVisible()
  const shown = await links.count()
  expect(shown).toBeGreaterThan(0)
  const rowTops = await links.or(more).evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top))
  expect(new Set(rowTops).size).toBe(1)
  await expect(more).toHaveText(`${10 - shown}+`)
  await more.click()
  await expect(links).toHaveCount(10)
  for (let i = 0; i < 10; i++) {
    const link = links.nth(i)
    await expect(link).toHaveAccessibleName(`Source ${i + 1}`)
    await expect(link).toHaveAttribute('href', `https://example.com/${i + 1}`)
  }
  await expect(more).toBeHidden()
})
