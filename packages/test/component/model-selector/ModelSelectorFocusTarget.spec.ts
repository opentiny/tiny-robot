import { expect, test } from '@playwright/experimental-ct-vue'
import ModelSelectorFocusTarget from './ModelSelectorFocusTarget.fixture.vue'
import ModelSelectorNamedHost from './ModelSelectorNamedHost.fixture.vue'

for (const target of ['shadow', 'frame'] as const) {
  test(`moving an open panel to a ${target} target rebinds focus tracking`, async ({ mount, page }) => {
    await mount(ModelSelectorFocusTarget)
    const trigger = page.getByTestId('target-selector').getByRole('button')
    const toggle = page.getByTestId('toggle-open')
    await toggle.click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const previousPanel = page.getByTestId('focus-panel-header')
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

test('observeFocusInside stays true across A -> B focus moves inside a panel moved to a same-origin iframe', async ({
  mount,
  page,
}) => {
  await mount(ModelSelectorFocusTarget)
  const trigger = page.getByTestId('target-selector').getByRole('button')
  const toggle = page.getByTestId('toggle-open')
  await toggle.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')

  const initialPanel = page.getByTestId('focus-panel-header')
  await expect(initialPanel).toBeVisible()
  await initialPanel.evaluate((el) => el.setAttribute('data-retained-panel', 'true'))

  await page.getByTestId('target-frame').evaluate((el) => (el as HTMLElement).click())
  const frameScope = page.frameLocator('[data-testid="target-frame-host"]')
  const panel = frameScope.locator('[data-retained-panel="true"]')
  await expect(panel).toHaveCount(1)

  const first = panel.getByRole('button', { name: 'First focus target' })
  const second = panel.getByRole('button', { name: 'Second focus target' })
  const outside = frameScope.getByTestId('frame-outside-button')

  // Verify the moved panel's children are genuinely cross-realm nodes (parent-realm prototypes
  // adopted into the iframe document, so `instanceof iframeWindow.Node` is false).
  const isIframeRealmNode = await second.evaluate(
    (el) => el instanceof (el.ownerDocument.defaultView as Window & typeof globalThis).Node,
  )
  expect(isIframeRealmNode).toBe(false)

  await first.focus()
  await expect(first).toBeFocused()

  await page.getByTestId('observe-frame-panel').evaluate((el) => (el as HTMLElement).click())
  const log = page.getByTestId('focus-inside-log')
  await expect(log).toHaveText('true')

  // Focus moves A -> B -> A inside the moved panel: observeFocusInside must NEVER flash false.
  await second.focus()
  await expect(second).toBeFocused()
  await expect(log).toHaveText('true,true')

  await first.focus()
  await expect(first).toBeFocused()
  await expect(log).toHaveText('true,true,true')

  // Moving focus outside the moved panel inside the iframe reports false.
  await outside.focus()
  await expect(outside).toBeFocused()
  await expect(log).toHaveText('true,true,true,false')

  // Moving focus back inside reports true (focusout relatedTarget inside + focusin) and blurring reports false.
  await first.focus()
  await expect(first).toBeFocused()
  await expect(log).toHaveText('true,true,true,false,true,true')

  await first.evaluate((el) => (el as HTMLElement).blur())
  await expect(log).toHaveText('true,true,true,false,true,true,false')
})

test('opening, moving focus out, and closing work when the page contains named host elements', async ({
  mount,
  page,
}) => {
  await mount(ModelSelectorNamedHost)

  // Confirm Chromium exposes `<form name="host">` / `<img name="host">` via `document.host`.
  const hasDocumentHost = await page.evaluate(() => Boolean((document as unknown as Record<string, unknown>).host))
  expect(hasDocumentHost).toBe(true)

  const trigger = page.getByTestId('named-host-selector').getByRole('button')
  const outsideButton = page.getByTestId('named-host-outside-button')

  await trigger.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  const listbox = page.getByRole('listbox')
  await expect(listbox).toBeFocused()

  await outsideButton.focus()
  await expect(outsideButton).toBeFocused()

  await outsideButton.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(outsideButton).toBeFocused()
})
