import { expect, test } from '@playwright/experimental-ct-vue'
import PromptKeyboard from './PromptKeyboard.fixture.vue'

for (const list of [false, true]) {
  for (const key of ['Enter', 'Space']) {
    test(`${list ? 'Prompts' : 'Prompt'} is Tab reachable and activates once with ${key}`, async ({ mount, page }) => {
      const component = await mount(PromptKeyboard, { props: { list } })
      const enabled = component.getByRole('button', { name: 'Enabled', exact: true })
      await page.keyboard.press('Tab')
      await expect(enabled).toBeFocused()
      await expect(enabled).toHaveCSS('outline-style', 'solid')
      await expect(enabled).toHaveCSS('outline-width', '2px')
      await expect(enabled).toHaveCSS('outline-offset', '-2px')
      await page.keyboard.down(key)
      await page.keyboard.down(key)
      await page.keyboard.up(key)
      const record = `click:true:true:${list}`
      await expect(component.getByTestId('records')).toHaveText(JSON.stringify([record]))
      await enabled.click()
      await expect(component.getByTestId('records')).toHaveText(JSON.stringify([record, record]))

      const disabled = component.getByRole('button', { name: 'Disabled', exact: true })
      await expect(disabled).toHaveAttribute('tabindex', '-1')
      await expect(disabled).toHaveAttribute('aria-disabled', 'true')
      await disabled.dispatchEvent('keydown', { key: key === 'Space' ? ' ' : key })
      await disabled.dispatchEvent('click')
      await expect(component.getByTestId('records')).toHaveText(JSON.stringify([record, record]))

      await enabled.focus()
      await page.keyboard.press('Tab')
      if (list) {
        await expect(component.getByRole('button', { name: 'Footer' })).toBeFocused()
        await page.keyboard.press(key)
        await expect(component.getByTestId('footer')).toHaveText('1')
        await expect(component.getByTestId('records')).toHaveText(JSON.stringify([record, record]))
      } else {
        await expect(component.getByRole('button', { name: 'With child Child action', exact: true })).toBeFocused()
        await page.keyboard.press('Tab')
        await expect(component.getByRole('button', { name: 'Child action', exact: true })).toBeFocused()
        await page.keyboard.press(key)
        await expect(component.getByTestId('child')).toHaveText('1')
        // Descendant native activation bubbles once, without a second parent keyboard activation.
        await expect(component.getByTestId('records')).toHaveText(JSON.stringify([record, record, record]))
      }
    })
  }
}

test('Space prevents its scrolling default', async ({ mount }) => {
  const component = await mount(PromptKeyboard)
  const prevented = await component.getByRole('button', { name: 'Enabled', exact: true }).evaluate((element) => {
    const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    element.dispatchEvent(event)
    return event.defaultPrevented
  })
  expect(prevented).toBe(true)
})
