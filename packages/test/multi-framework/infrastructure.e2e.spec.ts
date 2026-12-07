import { expect, test } from '@playwright/test'
import { attachPageErrorGuard, expectColorMode, openScenario, toggleTheme } from './helpers/harness'

test.describe('Multi-Framework Infrastructure Smoke (Vue 3 / React 18 / Angular 20)', () => {
  test('renders framework shell, shared theme tokens, and multi-target SVG icons', async ({ page }) => {
    const errors = attachPageErrorGuard(page)

    await openScenario(page)
    errors.assertNoPageErrors()

    await expect(page.locator('main.demo-page')).toHaveAttribute('data-scenario', 'infrastructure')
    await expect(page.getByTestId('framework-badge')).toBeVisible()
    await expect(page.getByTestId('svg-icon')).toBeVisible()
    await expect(page.getByTestId('svg-icon').locator('path')).not.toHaveCount(0)

    await expectColorMode(page, 'light')
    await toggleTheme(page, 'dark')
    await toggleTheme(page, 'light')
    errors.assertNoPageErrors()
  })

  test('supports initial dark theme query parameter and unknown scenario fallback', async ({ page }) => {
    const errors = attachPageErrorGuard(page)

    await openScenario(page, 'non-existent-component', { theme: 'dark' })
    await expect(page.locator('main.demo-page')).toHaveAttribute('data-scenario', 'non-existent-component')
    await expect(page.getByTestId('unknown-scenario')).toContainText('non-existent-component')

    errors.assertNoPageErrors()
  })
})
