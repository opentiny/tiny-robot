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
    await expect(scope.getByRole('listbox')).toBeFocused()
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

test('moving focus from an iframe panel to a parent-document button clears rejected close intent while accepted Escape still restores trigger focus', async ({
  mount,
  page,
}) => {
  await mount(ModelSelectorFocusTarget)
  const trigger = page.getByTestId('target-selector').getByRole('button')
  const toggle = page.getByTestId('toggle-open')
  const acceptCloseToggle = page.getByTestId('toggle-accept-close')
  const parentOutside = page.getByTestId('parent-outside-button')

  await toggle.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await page.getByTestId('target-frame').evaluate((el) => (el as HTMLElement).click())

  const frameScope = page.frameLocator('[data-testid="target-frame-host"]')
  const first = frameScope.getByRole('button', { name: 'First focus target' })
  await first.focus()
  await expect(first).toBeFocused()

  // Parent rejects Escape while panel is mounted in the same-origin iframe.
  await first.press('Escape')
  await expect(page.getByTestId('close-requests')).toHaveText('1')
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')

  // Focus moves directly from the iframe panel back to a parent-document button.
  await parentOutside.focus()
  await expect(parentOutside).toBeFocused()

  // Delayed parent close must preserve focus on the parent button instead of stealing it back to trigger.
  await toggle.evaluate((el) => (el as HTMLElement).click())
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(parentOutside).toBeFocused()
  await expect(trigger).not.toBeFocused()

  // Normal accepted Escape from the iframe panel still restores focus to the trigger.
  await acceptCloseToggle.evaluate((el) => (el as HTMLElement).click())
  await toggle.evaluate((el) => (el as HTMLElement).click())
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(frameScope.getByRole('listbox')).toBeFocused()
  const reopenedFirst = frameScope.getByRole('button', { name: 'First focus target' })
  await reopenedFirst.focus()
  await expect(reopenedFirst).toBeFocused()
  await reopenedFirst.press('Escape')
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(trigger).toBeFocused()
})

test('observeFocusInside reports onExternalFocus accurately across blur/refocus and open ShadowRoot siblings', async ({
  mount,
  page,
}) => {
  await mount(ModelSelectorFocusTarget)

  // Light DOM: A -> B -> B.blur() -> B.focus() notifies onExternalFocus twice without duplicating onChange(false).
  const lightInside = page.getByTestId('light-probe-inside')
  const lightOutside = page.getByTestId('light-probe-outside')
  const lightExternalCount = page.getByTestId('light-external-count')
  const lightTransitions = page.getByTestId('light-transitions')

  await lightInside.focus()
  await expect(lightInside).toBeFocused()
  await lightOutside.focus()
  await expect(lightOutside).toBeFocused()
  await expect(lightExternalCount).toHaveText('1')

  await lightOutside.evaluate((el) => (el as HTMLElement).blur())
  await lightOutside.focus()
  await expect(lightOutside).toBeFocused()
  await expect(lightExternalCount).toHaveText('2')
  await expect(lightTransitions).toHaveText('false,true,false')

  // Open ShadowRoot containing both panel and external sibling: single A -> B notifies onExternalFocus once.
  const shadowHost = page.getByTestId('shadow-probe-host')
  const shadowInside = shadowHost.getByTestId('shadow-probe-inside')
  const shadowOutside = shadowHost.getByTestId('shadow-probe-outside')
  const shadowExternalCount = page.getByTestId('shadow-external-count')
  const shadowTransitions = page.getByTestId('shadow-transitions')

  await page.getByTestId('reset-shadow-probe').evaluate((el) => (el as HTMLElement).click())
  await expect(shadowExternalCount).toHaveText('0')
  await shadowInside.focus()
  await expect(shadowInside).toBeFocused()
  await expect(shadowExternalCount).toHaveText('0')
  await shadowOutside.focus()
  await expect(shadowOutside).toBeFocused()
  await expect(shadowExternalCount).toHaveText('1')

  // Single-level open ShadowRoot -> document.body button: onExternalFocus fires once,
  // and blur -> focus on that button increments to 2 without duplicating onChange(false).
  await page.getByTestId('reset-shadow-probe').evaluate((el) => (el as HTMLElement).click())
  await shadowInside.focus()
  await expect(shadowInside).toBeFocused()
  await lightOutside.focus()
  await expect(lightOutside).toBeFocused()
  await expect(shadowExternalCount).toHaveText('1')
  await expect(shadowTransitions).toHaveText('true,true,false')

  await lightOutside.evaluate((el) => (el as HTMLElement).blur())
  await lightOutside.focus()
  await expect(lightOutside).toBeFocused()
  await expect(shadowExternalCount).toHaveText('2')
  await expect(shadowTransitions).toHaveText('true,true,false')

  // Two-level nested open ShadowRoots -> document.body button: same focusout across doc + 2 ShadowRoots
  // still fires onExternalFocus once, and blur -> focus increments to 2 without duplicating onChange(false).
  const nestedShadowHost = page.getByTestId('nested-shadow-probe-host')
  const nestedShadowInside = nestedShadowHost.getByTestId('nested-shadow-probe-inside')
  const nestedShadowExternalCount = page.getByTestId('nested-shadow-external-count')
  const nestedShadowTransitions = page.getByTestId('nested-shadow-transitions')

  await page.getByTestId('reset-shadow-probe').evaluate((el) => (el as HTMLElement).click())
  await nestedShadowInside.focus()
  await expect(nestedShadowInside).toBeFocused()
  await lightOutside.focus()
  await expect(lightOutside).toBeFocused()
  await expect(nestedShadowExternalCount).toHaveText('1')
  await expect(nestedShadowTransitions).toHaveText('true,false')

  await lightOutside.evaluate((el) => (el as HTMLElement).blur())
  await lightOutside.focus()
  await expect(lightOutside).toBeFocused()
  await expect(nestedShadowExternalCount).toHaveText('2')
  await expect(nestedShadowTransitions).toHaveText('true,false')
})

for (const kind of ['form', 'img'] as const) {
  test(`opening, moving focus out, and closing work when the page contains a single named host ${kind}`, async ({
    mount,
    page,
  }) => {
    await mount(ModelSelectorNamedHost, { props: { kind } })

    // Confirm Chromium exposes the single named element directly on `document.host` with getRootNode() === document.
    const isSingleLoopingHost = await page.evaluate(() => {
      const docHost = (document as unknown as Record<string, unknown>).host
      const target = document.querySelector('[data-testid="named-host-target"]')
      return Boolean(target && docHost === target && (docHost as Node).getRootNode() === document)
    })
    expect(isSingleLoopingHost).toBe(true)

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
}
