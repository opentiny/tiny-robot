import { expect, openScenario, test } from './helpers/harness'

test('IC-01 honors accessible names, keyboard activation, and the disabled state', async ({ page }) => {
  await openScenario(page, 'icon-button')

  const before = page.getByRole('button', { name: 'Before icon buttons' })
  const edit = page.getByRole('button', { name: 'Edit message', exact: true })
  const disabled = page.getByRole('button', { name: 'Edit locked message' })
  const after = page.getByRole('button', { name: 'After icon buttons' })
  const editClicks = page.getByTestId('icon-button-edit-clicks')

  await expect(edit).toHaveJSProperty('tagName', 'BUTTON')
  await expect(edit).toHaveAttribute('type', 'button')
  await before.focus()
  await page.keyboard.press('Tab')
  await expect(edit).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(editClicks).toHaveText('1')
  await page.keyboard.press('Space')
  await expect(editClicks).toHaveText('2')

  await expect(disabled).toBeDisabled()
  await page.keyboard.press('Tab')
  await expect(after).toBeFocused()
  await disabled.click({ force: true })
  await expect(page.getByTestId('icon-button-disabled-clicks')).toHaveText('0')
})

test('IC-02 applies numeric and CSS unit sizing and renders a custom icon', async ({ page }) => {
  await openScenario(page, 'icon-button')

  const edit = page.getByRole('button', { name: 'Edit message', exact: true })
  const editIcon = edit.getByTestId('icon-button-edit-icon')
  const mark = page.getByRole('button', { name: 'Mark message' })
  const customIcon = mark.getByRole('img', { name: 'Diamond' })

  await expect(edit).toHaveCSS('width', '36px')
  await expect(edit).toHaveCSS('height', '36px')
  await expect(edit).toHaveCSS('border-radius', '8px')
  await expect(editIcon).toHaveCSS('width', '18px')
  await expect(editIcon).toHaveCSS('height', '18px')

  await expect(mark).toHaveCSS('width', '40px')
  await expect(mark).toHaveCSS('height', '40px')
  await expect(mark).toHaveCSS('border-radius', '999px')
  await expect(customIcon).toBeVisible()
  await expect(customIcon).toHaveCSS('width', '20px')
  await expect(customIcon).toHaveCSS('height', '20px')
  await expect(customIcon).toHaveCSS('font-size', '20px')
})

test('IC-03 inherits the custom background while hover follows the nested color mode', async ({ page }) => {
  await openScenario(page, 'icon-button', { theme: 'light' })
  const edit = page.getByRole('button', { name: 'Edit message', exact: true })
  await page.addStyleTag({ content: 'body { --tr-icon-button-bg: rgb(18, 52, 86) }' })
  for (const [mode, hover] of [
    ['light', 'rgba(0, 0, 0, 0.04)'],
    ['dark', 'rgba(255, 255, 255, 0.1)'],
  ]) {
    await page.mouse.move(0, 0)
    await edit.evaluate((button, value) => button.parentElement!.setAttribute('data-tr-color-mode', value), mode)
    await expect(edit).toHaveCSS('background-color', 'rgb(18, 52, 86)')
    await edit.hover()
    await expect(edit).toHaveCSS('background-color', hover)
    const override = await page.addStyleTag({ content: 'body { --tr-icon-button-hover-bg: red }' })
    await expect(edit).toHaveCSS('background-color', 'rgb(255, 0, 0)')
    await override.evaluate((style) => style.remove())
  }
})
