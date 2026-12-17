import { expect, test } from '@playwright/experimental-ct-vue'
import ActionGroupFixture from './ActionGroup.fixture.vue'

test.describe('ActionGroup Vue baseline', () => {
  test('AG-01 reports primary and overflow item names and closes the menu', async ({ mount }) => {
    const component = await mount(ActionGroupFixture, { props: { dropDownShowLabelOnly: true } })

    await component.getByRole('button', { name: 'Primary action' }).click()
    await expect(component.getByTestId('events')).toHaveText('primary')

    await component.getByRole('button', { name: 'More actions' }).click()
    await expect(component.getByText('Overflow', { exact: true })).toBeVisible()
    await component.getByText('Overflow', { exact: true }).click()
    await expect(component.getByTestId('events')).toHaveText('primary,overflow')
    await expect(component.getByText('Overflow', { exact: true })).toBeHidden()
  })

  test('AG-01 closes the overflow menu when clicking outside', async ({ mount }) => {
    const component = await mount(ActionGroupFixture)
    const overflowLabel = component.locator('span').filter({ hasText: /^Overflow$/ })

    await component.getByRole('button', { name: 'More actions' }).click()
    await expect(overflowLabel).toBeVisible()
    await component.getByRole('button', { name: 'Outside action' }).click()
    await expect(overflowLabel).toBeHidden()
  })

  test('AG-02 preserves the item slot and renders the overflow item content when labels are disabled', async ({
    mount,
  }) => {
    const component = await mount(ActionGroupFixture, { props: { dropDownShowLabelOnly: false } })

    await component.getByRole('button', { name: 'More actions' }).click()
    await expect(component.getByRole('button', { name: 'Overflow action' })).toBeVisible()
    await component.getByRole('button', { name: 'Overflow action' }).press('Enter')
    await expect(component.getByTestId('events')).toHaveText('overflow')
  })
})
