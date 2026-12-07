import { expect, test } from '@playwright/test'

test.describe('Multi-Framework Infrastructure Smoke (Vue 3 / React 18 / Angular 20)', () => {
  test('renders framework shell, shared theme tokens, and multi-target SVG icons', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    await page.goto('/')
    expect(pageErrors, `Unexpected uncaught page errors: ${pageErrors.join(' | ')}`).toEqual([])

    await expect(page.getByTestId('framework-badge')).toBeVisible()
    await expect(page.getByTestId('svg-icon')).toBeVisible()
    await expect(page.getByTestId('svg-icon').locator('path')).not.toHaveCount(0)

    const root = page.locator('main.demo-page')
    const html = page.locator('html')
    await expect(root).toHaveAttribute('data-tr-color-mode', 'light')
    await expect(html).toHaveAttribute('data-tr-color-mode', 'light')
    await expect(page.getByTestId('theme-status')).toHaveText('light')

    await page.getByTestId('toggle-theme').click()
    await expect(root).toHaveAttribute('data-tr-color-mode', 'dark')
    await expect(html).toHaveAttribute('data-tr-color-mode', 'dark')
    await expect(page.getByTestId('theme-status')).toHaveText('dark')
  })
})
