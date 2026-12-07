import { expect, test } from '@playwright/experimental-ct-vue'
import SenderInputPrefixReviewFixture from './fixtures/SenderInputPrefixReview.fixture.vue'

test.describe('Sender input-prefix review regressions', () => {
  test('does not restore prefix focus after the consumer moves focus outside Sender', async ({ mount, page }) => {
    const component = await mount(SenderInputPrefixReviewFixture)
    const prefixInput = component.getByTestId('prefix-input')
    const externalFocusTarget = component.getByTestId('external-focus-target')

    await prefixInput.focus()
    await component.getByTestId('switch-mode').evaluate((element) => (element as HTMLButtonElement).click())

    await expect(component.locator('.tr-sender')).toHaveClass(/tr-sender--multiple/)
    await expect
      .poll(() =>
        page.evaluate(async () => {
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
          return document.activeElement?.getAttribute('data-testid')
        }),
      )
      .toBe('external-focus-target')
    await expect(externalFocusTarget).toBeFocused()
  })

  test('keeps focus in the prefix control when resizing switches to multiple mode', async ({ mount, page }) => {
    const component = await mount(SenderInputPrefixReviewFixture)
    const sender = component.locator('.tr-sender')
    const prefixInput = component.getByTestId('prefix-input')

    await expect(sender).toHaveClass(/tr-sender--single/)
    await prefixInput.fill('initial filter')
    await prefixInput.evaluate((element) => {
      ;(element as HTMLInputElement).style.width = '320px'
    })

    await expect(sender).toHaveClass(/tr-sender--multiple/)
    await page.evaluate(async () => {
      for (let frame = 0; frame < 2; frame += 1) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      }
    })
    await expect(prefixInput).toBeFocused()
    await page.keyboard.type('more')

    await expect(prefixInput).toHaveValue('initial filtermore')
    await expect(component.getByTestId('draft-value')).toHaveText('Draft message')
  })

  test('reserves enough single-line height for a taller prefix control', async ({ mount }) => {
    const component = await mount(SenderInputPrefixReviewFixture)
    const sender = component.locator('.tr-sender')
    const prefixInput = component.getByTestId('prefix-input')
    const scroll = component.locator('.tr-sender-editor-scroll')

    await prefixInput.evaluate((element) => {
      ;(element as HTMLInputElement).style.height = '40px'
    })

    await expect
      .poll(async () =>
        scroll.evaluate((element) => {
          const prefix = element.querySelector('.tr-sender-input-prefix')
          return prefix ? element.getBoundingClientRect().height >= prefix.getBoundingClientRect().height : false
        }),
      )
      .toBe(true)

    const isPrefixClickableAtBottom = await prefixInput.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      return document.elementFromPoint(rect.left + 4, rect.bottom - 2) === element
    })
    expect(isPrefixClickableAtBottom).toBe(true)
    await expect(sender).toHaveClass(/tr-sender--single/)
  })
})
