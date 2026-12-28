import { expect, expectUnmountedCleanly, openScenario, test } from './helpers/harness'

const outerTheme = { theme: 'stored-ocean', colorMode: 'light' }
const innerTheme = { theme: 'stored-forest', colorMode: 'dark' }
const storageKeys = { outer: 'theme-provider-outer', inner: 'theme-provider-inner' }
const lightText = 'rgb(25, 25, 25)'
const darkText = 'rgb(230, 230, 230)'

test('TH-01 isolates nested theme targets and storage through inner unmount', async ({ page, pageErrorGuard }) => {
  await page.addInitScript(
    ({ keys, outer, inner }) => {
      localStorage.setItem(keys.outer, JSON.stringify(outer))
      localStorage.setItem(keys.inner, JSON.stringify(inner))
    },
    { keys: storageKeys, outer: outerTheme, inner: innerTheme },
  )
  await openScenario(page, 'theme-provider', { theme: 'light' })

  const outer = page.getByTestId('theme-provider-outer-target')
  const inner = outer.getByTestId('theme-provider-inner-target')
  const outerControl = outer.getByRole('button', { name: 'Toggle outer theme' })
  const innerControl = inner.getByRole('button', { name: 'Toggle inner theme' })
  const readThemes = () =>
    page.evaluate(
      (keys) => ({
        outer: JSON.parse(localStorage.getItem(keys.outer) ?? 'null'),
        inner: JSON.parse(localStorage.getItem(keys.inner) ?? 'null'),
      }),
      storageKeys,
    )

  await expect(outer).toHaveAttribute('data-tr-theme', outerTheme.theme)
  await expect(outer).toHaveAttribute('data-tr-color-mode', 'light')
  await expect(outerControl).toHaveCSS('color', lightText)
  await expect(inner).toHaveAttribute('data-tr-theme', innerTheme.theme)
  await expect(inner).toHaveAttribute('data-tr-color-mode', 'dark')
  await expect(innerControl).toHaveCSS('color', darkText)

  await innerControl.click()
  await expect(inner).toHaveAttribute('data-tr-color-mode', 'light')
  await expect(innerControl).toHaveCSS('color', lightText)
  await expect(outer).toHaveAttribute('data-tr-color-mode', 'light')
  await expect(outerControl).toHaveCSS('color', lightText)
  await expect.poll(readThemes).toEqual({ outer: outerTheme, inner: { ...innerTheme, colorMode: 'light' } })

  await expectUnmountedCleanly(page, 'theme-provider-unmount-inner', inner, pageErrorGuard)
  await outerControl.click()
  await expect(outer).toHaveAttribute('data-tr-color-mode', 'dark')
  await expect(outerControl).toHaveCSS('color', darkText)
  await expect.poll(readThemes).toEqual({
    outer: { ...outerTheme, colorMode: 'dark' },
    inner: { ...innerTheme, colorMode: 'light' },
  })
})

test('TH-02 rethemes and removes a dropdown mounted in the inner target', async ({ page, pageErrorGuard }) => {
  await openScenario(page, 'theme-provider', { theme: 'light' })

  const outer = page.getByTestId('theme-provider-outer-target')
  const inner = outer.getByTestId('theme-provider-inner-target')
  const outerControl = outer.getByRole('button', { name: 'Toggle outer theme' })
  const trigger = outer.getByRole('button', { name: 'Open actions' })
  const panel = inner.getByTestId('theme-provider-menu-panel')
  const menu = panel.getByRole('menu')
  const item = menu.getByRole('menuitem', { name: 'Rename' })

  await expect(outer).toHaveAttribute('data-tr-color-mode', 'light')
  await expect(inner).toHaveAttribute('data-tr-color-mode', 'dark')
  await expect(outerControl).toHaveCSS('color', lightText)
  await trigger.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(menu).toBeVisible()
  await expect(panel).toHaveCSS('background-color', 'rgb(51, 51, 51)')
  await expect(item).toHaveCSS('color', darkText)

  await inner.getByRole('button', { name: 'Toggle inner theme' }).click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(menu).toBeVisible()
  await expect(panel).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(item).toHaveCSS('color', lightText)
  await expect(outerControl).toHaveCSS('color', lightText)

  await expectUnmountedCleanly(page, 'theme-provider-unmount-inner', inner, pageErrorGuard)
  await expect(page.getByTestId('theme-provider-menu-panel')).toHaveCount(0)
})

test('TH-03 keeps nested theme controls usable when the browser blocks storage access', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage access denied', 'SecurityError')
      },
    })
  })
  await openScenario(page, 'theme-provider')

  const outer = page.getByTestId('theme-provider-outer-target')
  const inner = page.getByTestId('theme-provider-inner-target')
  await expect(outer).toHaveAttribute('data-tr-color-mode', 'light')
  await expect(inner).toHaveAttribute('data-tr-color-mode', 'dark')
  await inner.getByRole('button', { name: 'Toggle inner theme' }).click()
  await expect(inner).toHaveAttribute('data-tr-color-mode', 'light')
  await outer.getByRole('button', { name: 'Toggle outer theme' }).click()
  await expect(outer).toHaveAttribute('data-tr-color-mode', 'dark')
})
