import { expect, test } from '@playwright/experimental-ct-vue'
import ModelSelectorFocusTarget from './ModelSelectorFocusTarget.fixture.vue'

for (const target of ['shadow', 'frame'] as const) {
  test(`moving an open panel to a ${target} target rebinds focus tracking`, async ({ mount, page }) => {
    await mount(ModelSelectorFocusTarget)
    const trigger = page.getByTestId('target-selector').getByRole('button')
    const toggle = page.getByTestId('toggle-open')
    await toggle.click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const previousPanel = page.locator('.tr-model-selector__dropdown-wrapper')
    await expect(previousPanel).toBeVisible()
    await previousPanel.evaluate((el) => el.setAttribute('data-retained-panel', 'true'))

    await page.getByTestId(`target-${target}`).evaluate((el) => (el as HTMLElement).click())
    const scope =
      target === 'shadow' ? page.getByTestId('shadow-host') : page.frameLocator('[data-testid="target-frame-host"]')
    const panel = scope.locator('[data-retained-panel="true"]')
    await expect(panel).toHaveCount(1)
    const first = panel.getByRole('button', { name: 'First focus target' })
    const second = panel.getByRole('button', { name: 'Second focus target' })
    await first.focus()
    await expect(first).toBeFocused()
    await first.press('Escape')
    await expect(page.getByTestId('close-requests')).toHaveText('1')
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await second.focus()
    await expect(second).toBeFocused()
    await second.evaluate((el) => (el as HTMLElement).blur())
    await toggle.evaluate((el) => (el as HTMLElement).click())
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).not.toBeFocused()

    // A later external close should restore focus while focus actually remains in the panel.
    await toggle.evaluate((el) => (el as HTMLElement).click())
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const reopened = scope.getByRole('button', { name: 'First focus target' })
    await reopened.focus()
    await expect(reopened).toBeFocused()
    await toggle.evaluate((el) => (el as HTMLElement).click())
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toBeFocused()
  })
}
