import type { Page } from '@playwright/test'
import {
  expect,
  expectColorMode,
  expectUnmountedCleanly,
  openScenario,
  pressKeyDuringImeComposition,
  test,
  toggleTheme,
} from './helpers/harness'

async function getPanel(page: Page, testId: string) {
  const trigger = page.getByTestId(testId).getByRole('button')
  const listboxId = await trigger.getAttribute('aria-controls')
  expect(listboxId).toBeTruthy()
  return page.locator(`[id="${listboxId}"]`).locator('..')
}

test.describe('ModelSelector Cross-Framework Contract (Vue 3 / React 18 / Angular 20)', () => {
  test('1. Basic grouped selection, SVG & URL icons, search filtering, and feature fields', async ({ page }) => {
    await openScenario(page, 'model-selector')

    const host = page.getByTestId('model-selector-basic')
    const trigger = host.getByRole('button')

    await expect(trigger).toContainText('Alpha model')
    await expect(trigger).toHaveAttribute('aria-haspopup', 'listbox')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    // Model icon SVG + chevron SVG
    await expect(trigger.locator('svg')).toHaveCount(2)

    await trigger.click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')

    const panel = await getPanel(page, 'model-selector-basic')
    const listbox = panel.getByRole('listbox', { name: 'Choose model' })
    const search = panel.getByRole('combobox', { name: 'Search models' })

    await expect(listbox.getByRole('group', { name: 'Team Alpha' })).toBeVisible()
    await expect(listbox.getByRole('group', { name: 'Team Beta' })).toBeVisible()
    await expect(panel.locator('img')).toHaveCount(1)

    // Toggle switch & select feature fields
    const searchSwitch = panel.getByRole('switch', { name: '搜索' })
    await expect(searchSwitch).toHaveAttribute('aria-checked', 'false')
    await searchSwitch.click()
    await expect(searchSwitch).toHaveAttribute('aria-checked', 'true')

    const highBtn = panel.getByRole('button', { name: '高', exact: true })
    await highBtn.click()
    await expect(highBtn).toHaveAttribute('aria-pressed', 'true')

    // Search filters by description
    await search.fill('multimodal')
    await expect(listbox.getByRole('option')).toHaveCount(1)
    await search.fill('')
    await expect(listbox.getByRole('option')).toHaveCount(3)

    // Disabled item cannot be selected
    const lockedOption = listbox.getByRole('option', { name: /Locked model/ })
    await expect(lockedOption).toHaveAttribute('aria-disabled', 'true')
    await lockedOption.click({ force: true })
    await expect(trigger).toContainText('Alpha model')

    // Select Beta model closes panel and records events
    await listbox.getByRole('option', { name: /Beta model/ }).click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toContainText('Beta model')
    await expect(page.getByTestId('model-selector-basic-events')).toHaveText(
      '["field:search=true","field:mode=high","model:beta"]',
    )
  })

  test('2. Controlled value/open and rejected-update fidelity', async ({ page }) => {
    await openScenario(page, 'model-selector')

    const trigger = page.getByTestId('model-selector-controlled').getByRole('button')
    await expect(trigger).toContainText('Alpha model')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')

    // Enable reject mode -> clicking trigger emits open:true but stays closed
    await page.getByTestId('model-selector-controlled-reject-toggle').click()
    await expect(page.getByTestId('model-selector-controlled-state')).toHaveText('alpha:false:true')
    await trigger.click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByTestId('model-selector-controlled-events')).toHaveText('["open:true"]')

    // Open via parent button while still rejecting updates -> clicking option emits callbacks but stays locked
    await page.getByTestId('model-selector-controlled-open-btn').click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const panel = await getPanel(page, 'model-selector-controlled')
    await panel.getByRole('option', { name: /Beta model/ }).click()
    await expect(trigger).toContainText('Alpha model')
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByTestId('model-selector-controlled-events')).toHaveText(
      '["open:true","model:beta","open:false"]',
    )

    // Disable reject mode -> selecting Beta now commits and closes
    await page.getByTestId('model-selector-controlled-reject-toggle').click()
    await panel.getByRole('option', { name: /Beta model/ }).click()
    await expect(page.getByTestId('model-selector-controlled-state')).toHaveText('beta:false:false')
    await expect(trigger).toContainText('Beta model')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  test('Rejected close followed by nested ShadowRoot focus and blur does not steal focus on parent close', async ({
    page,
  }) => {
    await openScenario(page, 'model-selector')
    const trigger = page.getByTestId('model-selector-controlled').getByRole('button')
    const parentToggle = page.getByTestId('model-selector-controlled-open-btn')
    await page.getByTestId('model-selector-controlled-reject-toggle').click()
    await parentToggle.click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const panel = await getPanel(page, 'model-selector-controlled')
    await panel.evaluate((el) => {
      const outer = document.createElement('div')
      el.appendChild(outer)
      const inner = document.createElement('div')
      outer.attachShadow({ mode: 'open' }).appendChild(inner)
      const root = inner.attachShadow({ mode: 'open' })
      for (const label of ['Nested first', 'Nested second']) {
        const button = document.createElement('button')
        button.textContent = label
        root.appendChild(button)
      }
    })
    const first = panel.getByRole('button', { name: 'Nested first' })
    const second = panel.getByRole('button', { name: 'Nested second' })
    await first.focus()
    await expect(first).toBeFocused()

    // The parent rejects Escape: a focus-restoration intent must not outlive a later intra-root focus shift.
    await first.press('Escape')
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await second.focus()
    await expect(second).toBeFocused()
    await second.evaluate((el) => (el as HTMLElement).blur())
    await expect.poll(() => page.evaluate(() => document.activeElement === document.body)).toBe(true)

    // Emulate a delayed parent-driven close without a new pointer event resetting the intent.
    await parentToggle.evaluate((el) => (el as HTMLElement).click())
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).not.toBeFocused()
  })

  test('Rejected Escape followed by direct Shift+Tab to external control preserves external focus on parent close', async ({
    page,
  }) => {
    await openScenario(page, 'model-selector')
    const trigger = page.getByTestId('model-selector-controlled').getByRole('button')
    const parentToggle = page.getByTestId('model-selector-controlled-open-btn')
    const rejectToggle = page.getByTestId('model-selector-controlled-reject-toggle')

    await rejectToggle.click()
    await parentToggle.click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')

    const panel = await getPanel(page, 'model-selector-controlled')
    const listbox = panel.getByRole('listbox', { name: 'Controlled model' })
    await expect(listbox).toBeFocused()

    // Parent rejects Escape: focus stays inside listbox while panel remains open.
    await listbox.press('Escape')
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(listbox).toBeFocused()

    // Directly Shift+Tab out of the panel onto an external focusable control.
    await page.keyboard.press('Shift+Tab')
    const movedOutsidePanel = await page.evaluate(() => {
      const active = document.activeElement as HTMLElement | null
      if (!active || active === document.body || active === document.documentElement) {
        return false
      }
      const controlledRoot = document.querySelector('[data-testid="model-selector-controlled"]')
      const openListbox = document.querySelector('[role="listbox"][aria-label="Controlled model"]')
      if (controlledRoot?.contains(active) || openListbox?.contains(active)) {
        return false
      }
      active.setAttribute('data-shift-tab-external-target', 'true')
      return true
    })
    expect(movedOutsidePanel).toBe(true)

    const externalControl = page.locator('[data-shift-tab-external-target="true"]')
    await expect(externalControl).toBeFocused()

    // Delayed parent close must NOT steal focus back from the external control to the trigger.
    await parentToggle.evaluate((el) => (el as HTMLElement).click())
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(externalControl).toBeFocused()
    await expect(trigger).not.toBeFocused()

    // Accepted Escape close still restores focus to the trigger.
    await rejectToggle.click()
    await parentToggle.click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const reopenedPanel = await getPanel(page, 'model-selector-controlled')
    const reopenedListbox = reopenedPanel.getByRole('listbox', { name: 'Controlled model' })
    await expect(reopenedListbox).toBeFocused()

    await reopenedListbox.press('Escape')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toBeFocused()
  })

  test('3. Contextual dynamic renderers (header, item, empty, footer with setFeatureValue & close)', async ({
    page,
  }) => {
    await openScenario(page, 'model-selector')

    const trigger = page.getByTestId('model-selector-slots').getByRole('button')
    await trigger.click()
    const panel = await getPanel(page, 'model-selector-slots')
    const listbox = panel.getByRole('listbox', { name: 'Choose model' })
    const search = panel.getByRole('combobox', { name: 'Search models' })

    await expect(panel.getByTestId('model-selector-slots-header')).toHaveText('Alpha model:')
    await expect(listbox.getByRole('option', { name: 'Alpha model selected highlighted' })).toBeVisible()

    // Execute setFeatureValue via custom footer renderer
    const footerToggle = panel.getByTestId('model-selector-slots-footer-toggle')
    await expect(footerToggle).toContainText('Footer Search: false')
    await footerToggle.click()
    await expect(footerToggle).toContainText('Footer Search: true')

    // Search updates header context and triggers custom empty renderer
    await search.fill('missing')
    await expect(panel.getByTestId('model-selector-slots-header')).toHaveText('Alpha model:missing')
    await expect(panel.getByTestId('model-selector-slots-empty')).toHaveText('Nothing for missing')
    await expect(listbox.getByRole('option')).toHaveCount(0)

    // Close via custom footer renderer callback & restore focus to trigger
    await panel.getByTestId('model-selector-slots-footer-close').click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toBeFocused()
  })

  test('4. Keyboard navigation, disabled skipping, boundaries, Escape focus restore, and IME guard', async ({
    page,
  }) => {
    await openScenario(page, 'model-selector')

    // Non-searchable keyboard navigation
    const kbTrigger = page.getByTestId('model-selector-keyboard').getByRole('button')
    await kbTrigger.focus()
    await kbTrigger.press('Enter')
    await expect(kbTrigger).toHaveAttribute('aria-expanded', 'true')

    const kbPanel = await getPanel(page, 'model-selector-keyboard')
    const listbox = kbPanel.getByRole('listbox', { name: 'Keyboard model' })
    await expect(listbox).toBeFocused()

    // ArrowDown skips locked -> beta
    await listbox.press('ArrowDown')
    await listbox.press('Enter')
    await expect(kbTrigger).toContainText('Beta model')
    await expect(page.getByTestId('model-selector-keyboard-events')).toHaveText('["model:beta"]')

    // Home -> alpha, End -> beta
    await listbox.press('Home')
    await listbox.press(' ')
    await expect(kbTrigger).toContainText('Alpha model')

    await listbox.press('End')
    await listbox.press('Enter')
    await expect(kbTrigger).toContainText('Beta model')

    // Escape closes and restores focus to trigger
    await listbox.press('Escape')
    await expect(kbTrigger).toHaveAttribute('aria-expanded', 'false')
    await expect(kbTrigger).toBeFocused()

    // IME composition guard in searchable combobox (ArrowDown & Escape ignored while composing)
    const searchTrigger = page.getByTestId('model-selector-basic').getByRole('button')
    await searchTrigger.click()
    const searchPanel = await getPanel(page, 'model-selector-basic')
    const search = searchPanel.getByRole('combobox', { name: 'Search models' })

    await search.fill('beta')
    await search.press('Home')
    await expect(search).toHaveValue('beta')

    const beforeActive = await search.getAttribute('aria-activedescendant')
    await pressKeyDuringImeComposition(search, 'ArrowDown')
    await expect(search).toHaveAttribute('aria-activedescendant', beforeActive ?? '')

    await pressKeyDuringImeComposition(search, 'Escape')
    await expect(searchTrigger).toHaveAttribute('aria-expanded', 'true')
    await search.press('Escape')
    await expect(searchTrigger).toHaveAttribute('aria-expanded', 'false')
  })

  test('5. Multi-instance isolation, outside click focus preservation, disabled state, theme, and unmount cleanup', async ({
    page,
    pageErrorGuard,
  }) => {
    await openScenario(page, 'model-selector')

    const primary = page.getByTestId('model-selector-primary').getByRole('button')
    const secondary = page.getByTestId('model-selector-secondary').getByRole('button')

    const primaryControls = await primary.getAttribute('aria-controls')
    const secondaryControls = await secondary.getAttribute('aria-controls')
    expect(primaryControls).toBeTruthy()
    expect(secondaryControls).toBeTruthy()
    expect(primaryControls).not.toBe(secondaryControls)

    await primary.click()
    await expect(primary).toHaveAttribute('aria-expanded', 'true')
    await expect(secondary).toHaveAttribute('aria-expanded', 'false')

    await secondary.click()
    await expect(primary).toHaveAttribute('aria-expanded', 'false')
    await expect(secondary).toHaveAttribute('aria-expanded', 'true')

    // Outside click closes without stealing focus from clicked target
    const outside = page.getByTestId('model-selector-outside-action')
    await outside.click()
    await expect(secondary).toHaveAttribute('aria-expanded', 'false')
    await expect(outside).toBeFocused()

    // Disabled selector cannot open
    const disabledTrigger = page.getByTestId('model-selector-disabled').getByRole('button')
    await expect(disabledTrigger).toBeDisabled()

    // Theme switching updates tokens on trigger and open floating panel
    await expectColorMode(page, 'light')
    const lightBg = await primary.evaluate((el) => getComputedStyle(el).backgroundColor)
    await primary.click()
    const lightPanel = await getPanel(page, 'model-selector-primary')
    await expect(lightPanel).toBeVisible()
    const lightPanelBg = await lightPanel.evaluate((el) => getComputedStyle(el).backgroundColor)
    await lightPanel.press('Escape')

    await toggleTheme(page, 'dark')
    await expect.poll(() => primary.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(lightBg)
    await primary.click()
    const darkPanel = await getPanel(page, 'model-selector-primary')
    await expect(darkPanel).toBeVisible()
    await expect.poll(() => darkPanel.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(lightPanelBg)
    await darkPanel.press('Escape')

    // Unmount cleanup while panel is open removes trigger & portal listbox cleanly
    const mountableTrigger = page.getByTestId('model-selector-mountable').getByRole('button')
    await mountableTrigger.click()
    const mountableListbox = page.getByRole('listbox', { name: 'Mountable model' })
    await expect(mountableListbox).toBeVisible()

    await expectUnmountedCleanly(page, 'model-selector-unmount-btn', mountableTrigger, pageErrorGuard)
    await expect(mountableListbox).toHaveCount(0)
  })

  test('6. Sizes, custom panelClass, custom filterMethod, non-shrinking width, and floating overlay host', async ({
    page,
  }) => {
    await openScenario(page, 'model-selector')

    // Sizes grow monotonically
    const [smallBox, normalBox, largeBox] = await Promise.all([
      page.getByTestId('model-selector-size-small').getByRole('button').boundingBox(),
      page.getByTestId('model-selector-size-normal').getByRole('button').boundingBox(),
      page.getByTestId('model-selector-size-large').getByRole('button').boundingBox(),
    ])
    expect(normalBox!.height).toBeGreaterThan(smallBox!.height)
    expect(largeBox!.height).toBeGreaterThan(normalBox!.height)

    // Custom panelClass
    const customPanelTrigger = page.getByTestId('model-selector-custom-panel').getByRole('button')
    await customPanelTrigger.click()
    const customPanel = await getPanel(page, 'model-selector-custom-panel')
    await expect(customPanel).toHaveClass(/demo-custom-panel/)
    await customPanel.press('Escape')

    // Custom filterMethod filters by id
    const customFilterTrigger = page.getByTestId('model-selector-custom-filter').getByRole('button')
    await customFilterTrigger.click()
    const customFilterPanel = await getPanel(page, 'model-selector-custom-filter')
    await customFilterPanel.getByRole('combobox', { name: 'Filter by id' }).fill('beta')
    await expect(customFilterPanel.getByRole('option')).toHaveCount(1)
    await expect(customFilterPanel.getByRole('option')).toContainText('Beta model')
    await customFilterPanel.getByRole('combobox', { name: 'Filter by id' }).press('Escape')

    // Non-shrinking width on filter + expands when wider models load
    const dynTrigger = page.getByTestId('model-selector-dynamic-width').getByRole('button')
    await dynTrigger.click()
    const dynPanel = await getPanel(page, 'model-selector-dynamic-width')
    const initialWidth = (await dynPanel.boundingBox())!.width
    await dynPanel.getByRole('combobox', { name: 'Filter width' }).fill('A')
    await expect.poll(async () => (await dynPanel.boundingBox())!.width).toBeGreaterThanOrEqual(initialWidth - 1)
    await dynPanel.getByRole('combobox', { name: 'Filter width' }).fill('')
    await dynPanel.getByTestId('model-selector-load-wide').click()
    await expect.poll(async () => (await dynPanel.boundingBox())!.width).toBeGreaterThan(initialWidth + 80)
    await dynPanel.getByRole('combobox', { name: 'Filter width' }).press('Escape')

    // Floating overlay host portal mounting
    const floatingTrigger = page.getByTestId('model-selector-floating-host').getByRole('button')
    await floatingTrigger.click()
    const overlayHost = page.getByTestId('model-selector-floating-overlay-host')
    await expect(overlayHost.getByRole('listbox', { name: 'Floating host model' })).toBeVisible()
  })

  test('7. Hovering between options never flickers visibility or replays dropdown enter animation', async ({
    page,
  }) => {
    await openScenario(page, 'model-selector')

    const trigger = page.getByTestId('model-selector-keyboard').getByRole('button')
    await trigger.click()

    const panel = await getPanel(page, 'model-selector-keyboard')
    const listbox = panel.getByRole('listbox', { name: 'Keyboard model' })
    await expect(listbox).toBeVisible()

    // Wait for initial open animation on the dropdown surface to settle before probing hover.
    await expect
      .poll(() =>
        listbox.evaluate((el) => {
          const wrapper = el.parentElement?.parentElement?.parentElement ?? el
          const anims = wrapper.getAnimations({ subtree: true })
          return getComputedStyle(el).visibility === 'visible' && anims.every((a) => a.playState !== 'running')
        }),
      )
      .toBe(true)

    // Attach animationstart + visibility MutationObserver on listbox ancestor wrapper.
    await listbox.evaluate((el) => {
      const state = { animationStarts: 0, hiddenTransitions: 0 }
      ;(window as unknown as { __hoverFlickerProbe?: typeof state }).__hoverFlickerProbe = state

      const onAnimationStart = () => {
        state.animationStarts += 1
      }
      document.addEventListener('animationstart', onAnimationStart, true)

      const wrapper = el.parentElement?.parentElement?.parentElement ?? document.body
      const observer = new MutationObserver(() => {
        if (getComputedStyle(el).visibility !== 'visible') {
          state.hiddenTransitions += 1
        }
      })
      observer.observe(wrapper, { attributes: true, attributeFilter: ['class', 'style'], subtree: true })
      ;(window as unknown as { __stopHoverFlickerProbe?: () => void }).__stopHoverFlickerProbe = () => {
        document.removeEventListener('animationstart', onAnimationStart, true)
        observer.disconnect()
      }
    })

    const optionAlpha = panel.getByRole('option', { name: /Alpha model/ })
    const optionBeta = panel.getByRole('option', { name: /Beta model/ })
    const alphaId = await optionAlpha.getAttribute('id')
    const betaId = await optionBeta.getAttribute('id')

    await optionBeta.hover()
    await expect(listbox).toHaveAttribute('aria-activedescendant', betaId!)
    await optionAlpha.hover()
    await expect(listbox).toHaveAttribute('aria-activedescendant', alphaId!)
    await optionBeta.hover()
    await expect(listbox).toHaveAttribute('aria-activedescendant', betaId!)
    await optionAlpha.hover()
    await expect(listbox).toHaveAttribute('aria-activedescendant', alphaId!)

    const probe = await page.evaluate(() => {
      const win = window as unknown as {
        __hoverFlickerProbe?: { animationStarts: number; hiddenTransitions: number }
        __stopHoverFlickerProbe?: () => void
      }
      win.__stopHoverFlickerProbe?.()
      return win.__hoverFlickerProbe
    })

    expect(probe).toEqual({ animationStarts: 0, hiddenTransitions: 0 })
  })

  test('8. i18n locale switching, open-state preservation, and DOM lang/dir sync across root & floating overlay', async ({
    page,
  }) => {
    await openScenario(page, 'model-selector')

    // 1. Unconfigured path: default zh-CN with zero DOM lang/dir attributes on root & floating overlay
    const unconfiguredTrigger = page.getByTestId('model-selector-i18n-unconfigured').getByRole('button')
    const unconfiguredRoot = unconfiguredTrigger.locator('xpath=ancestor::div[1]')
    await expect(unconfiguredTrigger).toContainText('选择模型')
    expect(await unconfiguredRoot.getAttribute('lang')).toBeNull()
    expect(await unconfiguredRoot.getAttribute('dir')).toBeNull()

    await unconfiguredTrigger.click()
    const unconfiguredListboxId = await unconfiguredTrigger.getAttribute('aria-controls')
    expect(unconfiguredListboxId).toBeTruthy()
    const unconfiguredOverlay = page.locator(`[id="${unconfiguredListboxId}"]`).locator('xpath=../../..')
    expect(await unconfiguredOverlay.getAttribute('lang')).toBeNull()
    expect(await unconfiguredOverlay.getAttribute('dir')).toBeNull()
    await expect(unconfiguredOverlay.getByRole('combobox')).toHaveAttribute('placeholder', '搜索模型')
    await unconfiguredOverlay.getByRole('combobox').fill('no-such-model')
    await expect(unconfiguredOverlay.getByRole('status')).toHaveText('暂无可用模型')
    await unconfiguredOverlay.getByRole('combobox').press('Escape')

    // 2. Scoped ConfigProvider: initial zh-CN with dir="inherit" writes lang="zh-CN" and omits dir
    const dynamicTrigger = page.getByTestId('model-selector-i18n-dynamic').getByRole('button')
    const dynamicRoot = dynamicTrigger.locator('xpath=ancestor::div[1]')
    await expect(dynamicTrigger).toContainText('选择模型')
    await expect(dynamicRoot).toHaveAttribute('lang', 'zh-CN')
    expect(await dynamicRoot.getAttribute('dir')).toBeNull()

    // Open dropdown, enter query, and keep focus on search combobox
    await dynamicTrigger.click()
    const dynamicListboxId = await dynamicTrigger.getAttribute('aria-controls')
    expect(dynamicListboxId).toBeTruthy()
    const dynamicOverlay = page.locator(`[id="${dynamicListboxId}"]`).locator('xpath=../../..')
    const search = dynamicOverlay.getByRole('combobox')
    const listbox = dynamicOverlay.getByRole('listbox')

    await expect(dynamicOverlay).toHaveAttribute('lang', 'zh-CN')
    expect(await dynamicOverlay.getAttribute('dir')).toBeNull()
    await expect(search).toBeFocused()
    await search.fill('nonexistent-query')
    await expect(dynamicOverlay.getByRole('status')).toHaveText('暂无可用模型')

    // Programmatic click intentionally isolates open-state locale retention from outside-pointerdown closing.
    // Real pointer toggles with the panel closed are covered by the explicit-attribute test below.
    await page.getByTestId('model-selector-i18n-toggle-locale').dispatchEvent('click')
    await expect(dynamicTrigger).toHaveAttribute('aria-expanded', 'true')
    await expect(dynamicTrigger).toContainText('Select model')
    await expect(dynamicRoot).toHaveAttribute('lang', 'en-US')
    await expect(dynamicOverlay).toHaveAttribute('lang', 'en-US')
    await expect(dynamicRoot).not.toHaveAttribute('dir')
    await expect(dynamicOverlay).not.toHaveAttribute('dir')
    await expect(search).toBeFocused()
    await expect(search).toHaveValue('nonexistent-query')
    await expect(search).toHaveAttribute('placeholder', 'Search models')
    await expect(search).toHaveAttribute('aria-label', 'Search models')
    await expect(listbox).toHaveAttribute('aria-label', 'Select model')
    await expect(dynamicOverlay.getByRole('status')).toHaveText('No available models')

    // This checks placement only; complete RTL logical-property styling and L4 visual baselines remain follow-up work.
    const ltrBox = await dynamicOverlay.boundingBox()
    expect(ltrBox).toBeTruthy()
    await page.getByTestId('model-selector-i18n-toggle-dir').dispatchEvent('click')
    await expect(dynamicRoot).toHaveAttribute('dir', 'rtl')
    await expect(dynamicOverlay).toHaveAttribute('dir', 'rtl')
    await expect(search).toBeFocused()
    await expect
      .poll(async () => {
        const rtlBox = await dynamicOverlay.boundingBox()
        return rtlBox ? Math.abs(rtlBox.x - ltrBox!.x) > 1 : false
      })
      .toBe(true)

    // Switch dir back to inherit -> removes dir attribute, restores LTR placement, and preserves focus
    await page.getByTestId('model-selector-i18n-toggle-dir').dispatchEvent('click')
    await expect(dynamicRoot).not.toHaveAttribute('dir')
    await expect(dynamicOverlay).not.toHaveAttribute('dir')
    await expect(search).toBeFocused()
    await expect
      .poll(async () => {
        const restoredBox = await dynamicOverlay.boundingBox()
        return restoredBox ? Math.abs(restoredBox.x - ltrBox!.x) <= 1 : false
      })
      .toBe(true)

    await search.fill('Alpha')
    await listbox.getByRole('option', { name: /Alpha model/ }).click()
    await expect(dynamicTrigger).toContainText('Alpha model')
    await expect(dynamicTrigger).toBeFocused()
    await dynamicTrigger.click()
    await expect(search).toBeFocused()
    await page.getByTestId('model-selector-i18n-toggle-locale').dispatchEvent('click')
    await expect(search).toHaveAttribute('placeholder', '搜索模型')
    await expect(search).toBeFocused()
    await expect(dynamicTrigger).toContainText('Alpha model')
    await expect(listbox.getByRole('option', { name: /Alpha model/ })).toHaveAttribute('aria-selected', 'true')
    await search.press('Escape')
    await expect(dynamicTrigger).toBeFocused()
    await expect(dynamicTrigger).toHaveAttribute('aria-expanded', 'false')
  })

  test('9. Explicit lang/dir override the provider on root and overlay, and empty text props stay empty', async ({
    page,
  }) => {
    await openScenario(page, 'model-selector')

    // Use real pointer clicks while closed: outside-click behavior is not bypassed in this contract case.
    await page.getByTestId('model-selector-i18n-toggle-locale').click()
    await page.getByTestId('model-selector-i18n-toggle-dir').click()

    const dynamicRoot = page
      .getByTestId('model-selector-i18n-dynamic')
      .getByRole('button')
      .locator('xpath=ancestor::div[1]')
    await expect(dynamicRoot).toHaveAttribute('lang', 'en-US')
    await expect(dynamicRoot).toHaveAttribute('dir', 'rtl')

    const explicitTrigger = page.getByTestId('model-selector-i18n-explicit').getByRole('button')
    const explicitRoot = explicitTrigger.locator('xpath=ancestor::div[1]')
    await expect(explicitRoot).toHaveAttribute('lang', 'zh-Hans')
    await expect(explicitRoot).toHaveAttribute('dir', 'ltr')

    await explicitTrigger.click()
    const explicitListboxId = await explicitTrigger.getAttribute('aria-controls')
    expect(explicitListboxId).toBeTruthy()
    const explicitOverlay = page.locator(`[id="${explicitListboxId}"]`).locator('xpath=../../..')
    await expect(explicitOverlay).toHaveAttribute('lang', 'zh-Hans')
    await expect(explicitOverlay).toHaveAttribute('dir', 'ltr')
    await expect(explicitOverlay.getByRole('combobox')).toHaveAttribute('placeholder', 'Search models')
    await explicitOverlay.getByRole('combobox').press('Escape')

    const inheritTrigger = page.getByTestId('model-selector-i18n-explicit-inherit').getByRole('button')
    const inheritRoot = inheritTrigger.locator('xpath=ancestor::div[1]')
    await expect(inheritRoot).toHaveAttribute('lang', '')
    await expect(inheritRoot).not.toHaveAttribute('dir')
    await inheritTrigger.click()
    const inheritListboxId = await inheritTrigger.getAttribute('aria-controls')
    expect(inheritListboxId).toBeTruthy()
    const inheritOverlay = page.locator(`[id="${inheritListboxId}"]`).locator('xpath=../../..')
    await expect(inheritOverlay).toHaveAttribute('lang', '')
    await expect(inheritOverlay).not.toHaveAttribute('dir')
    await inheritOverlay.getByRole('combobox').press('Escape')

    // Explicit auto resolves from the active en-US locale to ltr instead of inheriting the provider's rtl.
    const autoTrigger = page.getByTestId('model-selector-i18n-explicit-auto').getByRole('button')
    const autoRoot = autoTrigger.locator('xpath=ancestor::div[1]')
    await expect(autoRoot).toHaveAttribute('lang', 'en-US')
    await expect(autoRoot).toHaveAttribute('dir', 'ltr')
    await autoTrigger.click()
    const autoListboxId = await autoTrigger.getAttribute('aria-controls')
    expect(autoListboxId).toBeTruthy()
    const autoOverlay = page.locator(`[id="${autoListboxId}"]`).locator('xpath=../../..')
    await expect(autoOverlay).toHaveAttribute('lang', 'en-US')
    await expect(autoOverlay).toHaveAttribute('dir', 'ltr')
    await autoOverlay.getByRole('combobox').press('Escape')

    const emptyTrigger = page.getByTestId('model-selector-i18n-empty').getByRole('button')
    await expect(emptyTrigger).toHaveAttribute('aria-label', '')
    await emptyTrigger.click()
    const emptyListboxId = await emptyTrigger.getAttribute('aria-controls')
    expect(emptyListboxId).toBeTruthy()
    const emptyOverlay = page.locator(`[id="${emptyListboxId}"]`).locator('xpath=../../..')
    await expect(emptyOverlay.getByRole('combobox')).toHaveAttribute('placeholder', '')
    await expect(emptyOverlay.getByRole('combobox')).toHaveAttribute('aria-label', '')
    await expect(emptyOverlay.getByRole('status')).toHaveText('')
    await emptyOverlay.getByRole('combobox').press('Escape')
  })
})
