import { expect, test } from '@playwright/experimental-ct-vue'
import IconButtonFixture from './IconButton.fixture.vue'

test('IC-01 uses the caller’s accessible name and activates once per keypress', async ({ mount, page }) => {
  const component = await mount(IconButtonFixture)
  const before = component.getByRole('button', { name: 'Before icon buttons' })
  const edit = component.getByRole('button', { name: 'Edit message', exact: true })
  const clicks = component.getByTestId('edit-clicks')

  await page.keyboard.press('Tab')
  await expect(before).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(edit).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(clicks).toHaveText('1')
  await page.keyboard.press('Space')
  await expect(clicks).toHaveText('2')
})

test('IC-01 skips disabled buttons during tabbing and blocks pointer activation', async ({ mount, page }) => {
  const component = await mount(IconButtonFixture)
  const edit = component.getByRole('button', { name: 'Edit message', exact: true })
  const disabled = component.getByRole('button', { name: 'Edit locked message' })
  const after = component.getByRole('button', { name: 'After icon buttons' })

  await expect(disabled).toBeDisabled()
  await edit.focus()
  await page.keyboard.press('Tab')
  await expect(after).toBeFocused()

  await disabled.click({ force: true })
  await expect(component.getByTestId('disabled-clicks')).toHaveText('0')
})

test('IC-02 applies numeric and CSS unit dimensions to the button and its icon', async ({ mount }) => {
  const component = await mount(IconButtonFixture)
  const edit = component.getByRole('button', { name: 'Edit message', exact: true })
  const standardIcon = edit.locator('svg')
  const mark = component.getByRole('button', { name: 'Mark message' })
  const customIcon = mark.getByRole('img', { name: 'Diamond' })

  await expect(edit).toHaveCSS('width', '36px')
  await expect(edit).toHaveCSS('height', '36px')
  await expect(edit).toHaveCSS('border-radius', '8px')
  await expect(standardIcon).toHaveCSS('width', '18px')
  await expect(standardIcon).toHaveCSS('height', '18px')

  await expect(mark).toHaveCSS('width', '40px')
  await expect(mark).toHaveCSS('height', '40px')
  await expect(mark).toHaveCSS('border-radius', '999px')
  await expect(customIcon).toBeVisible()
  await expect(customIcon).toHaveCSS('width', '20px')
  await expect(customIcon).toHaveCSS('height', '20px')
})
