import { expect, expectColorMode, openScenario, test, toggleTheme } from './helpers/harness'

test.describe('Multi-Framework Infrastructure Smoke (Vue 3 / React 18 / Angular 20)', () => {
  test('renders framework shell, shared theme tokens, and multi-target SVG icons', async ({ page }) => {
    await openScenario(page)

    await expect(page.locator('main.demo-page')).toHaveAttribute('data-scenario', 'infrastructure')
    const badge = page.getByTestId('framework-badge')
    await expect(badge).toBeVisible()
    await expect(page.getByTestId('svg-icon')).toBeVisible()
    await expect(page.getByTestId('svg-icon').locator('path')).not.toHaveCount(0)

    await expectColorMode(page, 'light')
    const lightBadgeBg = await badge.evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(lightBadgeBg).not.toBe('rgba(0, 0, 0, 0)')

    await toggleTheme(page, 'dark')
    const darkBadgeBg = await badge.evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(darkBadgeBg).not.toBe('rgba(0, 0, 0, 0)')
    expect(darkBadgeBg).not.toBe(lightBadgeBg)

    await toggleTheme(page, 'light')
    await expect.poll(() => badge.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(lightBadgeBg)
  })

  test('supports initial dark theme query parameter and unknown scenario fallback', async ({ page }) => {
    await openScenario(page, 'non-existent-component', { theme: 'dark' })
    await expect(page.locator('main.demo-page')).toHaveAttribute('data-scenario', 'non-existent-component')
    await expect(page.getByTestId('unknown-scenario')).toContainText('non-existent-component')

    await openScenario(page, '__proto__')
    await expect(page.locator('main.demo-page')).toHaveAttribute('data-scenario', '__proto__')
    await expect(page.getByTestId('unknown-scenario')).toContainText('__proto__')
  })
})
