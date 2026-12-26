import { expect, test } from '@playwright/experimental-ct-vue'
import FloatingModelSelectorFixture from './FloatingModelSelector.fixture.vue'

test.describe('ModelSelector floating Layout target', () => {
  test('uses the floating overlay host by default and remains interactive', async ({ mount, page }) => {
    await mount(FloatingModelSelectorFixture)
    const trigger = page.getByTestId('model-selector').getByRole('button')
    const dropdown = page.locator('.tr-model-selector__dropdown-wrapper')

    await trigger.click()
    await expect(dropdown).toBeVisible()
    await expect
      .poll(() => dropdown.evaluate((element) => element.parentElement?.hasAttribute('data-tr-floating-overlay-host')))
      .toBe(true)

    await dropdown.getByRole('option', { name: 'GPT-4.1' }).click()
    await expect(page.getByTestId('model-value')).toHaveText('gpt-4.1')
  })

  test('LF-06 keeps appendTo as an explicit override through both Layout mode changes', async ({ mount, page }) => {
    const component = await mount(FloatingModelSelectorFixture, {
      props: { appendTo: '#model-selector-custom-target' },
    })
    const trigger = page.getByTestId('model-selector').getByRole('button')
    const dropdown = page.locator('.tr-model-selector__dropdown-wrapper')

    await trigger.click()
    await expect(dropdown).toBeVisible()
    await expect
      .poll(() => dropdown.evaluate((element) => element.parentElement?.id === 'model-selector-custom-target'))
      .toBe(true)
    for (const model of ['GPT-4.1', 'GPT-4o']) {
      await component.getByTestId('toggle-mode').click()
      if (!(await dropdown.isVisible())) await trigger.click()
      await expect(dropdown).toHaveCount(1)
      await expect
        .poll(() => dropdown.evaluate((element) => element.parentElement?.id))
        .toBe('model-selector-custom-target')
      await dropdown.getByRole('option', { name: model, exact: true }).click()
      await expect(page.getByTestId('model-value')).toHaveText(model === 'GPT-4.1' ? 'gpt-4.1' : 'gpt-4o')
      await trigger.click()
    }
  })

  test('LF-06 reopens a single interactive panel in the effective host after Layout mode changes', async ({
    mount,
    page,
  }) => {
    const component = await mount(FloatingModelSelectorFixture, { props: { mode: 'normal' } })
    const trigger = page.getByTestId('model-selector').getByRole('button')
    const dropdown = page.locator('.tr-model-selector__dropdown-wrapper')

    await trigger.click()
    await expect(dropdown).toBeVisible()
    await expect.poll(() => dropdown.evaluate((element) => element.parentElement === document.body)).toBe(true)

    await component.getByTestId('toggle-mode').click()
    await expect(dropdown).toHaveCount(0)

    await trigger.click()
    await expect(dropdown).toBeVisible()
    await expect
      .poll(() => dropdown.evaluate((element) => element.parentElement?.hasAttribute('data-tr-floating-overlay-host')))
      .toBe(true)
    await expect(dropdown).toHaveCount(1)
    await dropdown.getByRole('option', { name: 'GPT-4.1', exact: true }).click()
    await expect(page.getByTestId('model-value')).toHaveText('gpt-4.1')
    await trigger.click()
    await component.getByTestId('toggle-mode').click()
    if (!(await dropdown.isVisible())) await trigger.click()
    await expect(dropdown).toHaveCount(1)
    await expect.poll(() => dropdown.evaluate((element) => element.parentElement === document.body)).toBe(true)
    await dropdown.getByRole('option', { name: 'GPT-4o', exact: true }).click()
    await expect(page.getByTestId('model-value')).toHaveText('gpt-4o')
    await trigger.click()
    await component.unmount()
    await expect(dropdown).toHaveCount(0)
  })

  test('uses and refreshes the outer floating host through a nested normal Layout', async ({ mount, page }) => {
    const component = await mount(FloatingModelSelectorFixture, { props: { nested: true } })
    const trigger = page.getByTestId('model-selector').getByRole('button')
    const dropdown = page.locator('.tr-model-selector__dropdown-wrapper')

    await trigger.click()
    await expect(dropdown).toBeVisible()
    await expect
      .poll(() => dropdown.evaluate((element) => element.parentElement?.hasAttribute('data-tr-floating-overlay-host')))
      .toBe(true)

    await dropdown.getByRole('option', { name: 'GPT-4.1' }).click()
    await expect(page.getByTestId('model-value')).toHaveText('gpt-4.1')

    await component.getByTestId('toggle-mode').click()
    await trigger.click()
    await expect(dropdown).toBeVisible()
    await expect.poll(() => dropdown.evaluate((element) => element.parentElement === document.body)).toBe(true)

    await dropdown.getByRole('option', { name: 'GPT-4o' }).click()
    await expect(page.getByTestId('model-value')).toHaveText('gpt-4o')

    await component.getByTestId('toggle-mode').click()
    await trigger.click()
    await expect(dropdown).toBeVisible()
    await expect
      .poll(() => dropdown.evaluate((element) => element.parentElement?.hasAttribute('data-tr-floating-overlay-host')))
      .toBe(true)
  })
})
