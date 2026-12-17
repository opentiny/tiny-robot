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
