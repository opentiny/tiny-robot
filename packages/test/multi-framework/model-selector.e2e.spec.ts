import { expect, test, type Page } from '@playwright/test'

async function getPanel(page: Page, testId: string) {
  const trigger = page.getByTestId(testId).getByRole('button')
  const listboxId = await trigger.getAttribute('aria-controls')
  return page.locator(`[id="${listboxId}"]`).locator('..')
}

test.describe('ModelSelector Cross-Framework Parity (Vue 3 / React 18 / Angular 19)', () => {
  test.beforeEach(async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))
    await page.goto('/')
    expect(pageErrors, `Unexpected uncaught page errors: ${pageErrors.join(' | ')}`).toEqual([])
    await expect(page.getByTestId('framework-badge')).toBeVisible()
  })

  test('1. Basic grouped selection, SVG & URL icons, search filtering, and feature fields', async ({ page }) => {
    const host = page.getByTestId('basic-selector')
    const trigger = host.getByRole('button')

    await expect(trigger).toContainText('Alpha model')
    await expect(host.locator('svg.tr-model-selector__trigger-icon')).toHaveCount(1)

    await trigger.click()
    const panel = await getPanel(page, 'basic-selector')
    const listbox = panel.getByRole('listbox', { name: 'Choose model' })
    const search = panel.getByRole('combobox', { name: 'Search models' })

    await expect(listbox.getByRole('group', { name: 'Team Alpha' })).toBeVisible()
    await expect(listbox.getByRole('group', { name: 'Team Beta' })).toBeVisible()
    await expect(panel.locator('img.tr-model-selector__option-icon')).toHaveCount(1)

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

    // Disabled item cannot be clicked to select
    await listbox.getByRole('option', { name: /Locked model/ }).click({ force: true })
    await expect(trigger).toContainText('Alpha model')

    // Select Beta model
    await listbox.getByRole('option', { name: /Beta model/ }).click()
    await expect(trigger).toContainText('Beta model')
    await expect(page.getByTestId('basic-events')).toHaveText('["field:search=true","field:mode=high","model:beta"]')
  })

  test('2. Controlled modelValue/open and rejected controlled updates', async ({ page }) => {
    const trigger = page.getByTestId('controlled-selector').getByRole('button')
    await expect(trigger).toContainText('Alpha model')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await page.getByTestId('toggle-controlled-open').click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')

    const panel = await getPanel(page, 'controlled-selector')
    await panel.getByRole('option', { name: /Beta model/ }).click()
    await expect(page.getByTestId('controlled-state')).toHaveText('beta:false')
    await expect(trigger).toContainText('Beta model')
    await expect(page.getByTestId('controlled-events')).toHaveText('["model:beta","open:false"]')

    // Rejected controlled instance
    const rejectedTrigger = page.getByTestId('rejected-selector').getByRole('button')
    await rejectedTrigger.click()
    await expect(rejectedTrigger).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByTestId('rejected-events')).toHaveText('["open:true"]')
  })

  test('3. Custom dynamic renderers (header, item, empty, footer with setFeatureValue & close)', async ({ page }) => {
    const trigger = page.getByTestId('slots-selector').getByRole('button')
    await trigger.click()
    const panel = await getPanel(page, 'slots-selector')
    const listbox = panel.getByRole('listbox', { name: 'Choose model' })
    const search = panel.getByRole('combobox', { name: 'Search models' })

    await expect(panel.getByTestId('custom-header')).toHaveText('Alpha model:')
    await expect(listbox.getByRole('option', { name: 'Alpha model selected highlighted' })).toBeVisible()

    // Execute setFeatureValue via custom footer renderer
    const footerToggle = panel.getByTestId('footer-toggle-search')
    await expect(footerToggle).toContainText('Footer Search: false')
    await footerToggle.click()
    await expect(footerToggle).toContainText('Footer Search: true')

    // Search updates header context and triggers custom empty renderer
    await search.fill('beta')
    await expect(panel.getByTestId('custom-header')).toHaveText('Alpha model:beta')
    await expect(listbox.getByRole('option')).toHaveCount(1)

    await search.fill('missing')
    await expect(panel.getByTestId('custom-empty')).toHaveText('Nothing for missing')
    await expect(listbox.getByRole('option')).toHaveCount(0)

    // Execute close() via custom footer renderer and restore focus to trigger
    await panel.getByTestId('footer-close').click()
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toBeFocused()
    await expect(page.getByTestId('slots-events')).toHaveText('["field:search=true","footer-close"]')
  })

  test('4. Keyboard navigation skips disabled options, supports Home/End/Enter and Escape focus restore', async ({
    page,
  }) => {
    const trigger = page.getByTestId('keyboard-selector').getByRole('button')
    await trigger.focus()
    await trigger.press('Enter')

    const panel = await getPanel(page, 'keyboard-selector')
    const listbox = panel.getByRole('listbox', { name: 'Choose model' })
    await expect(listbox).toBeFocused()
    await expect(listbox.getByRole('option', { name: /Locked model/ })).toHaveAttribute('aria-disabled', 'true')

    await listbox.press('ArrowDown')
    await expect(listbox.getByRole('option', { name: /Beta model/ })).toHaveClass(/is-highlighted/)

    await listbox.press('Home')
    await expect(listbox.getByRole('option', { name: /Alpha model/ })).toHaveClass(/is-highlighted/)

    await listbox.press('End')
    await expect(listbox.getByRole('option', { name: /Beta model/ })).toHaveClass(/is-highlighted/)

    await listbox.press('Enter')
    await expect(trigger).toContainText('Beta model')
    await expect(page.getByTestId('keyboard-events')).toHaveText('["model:beta"]')

    await listbox.press('Escape')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toBeFocused()
  })

  test('5. IME composition guard preserves search input & ignores ArrowDown while composing', async ({ page }) => {
    const trigger = page.getByTestId('basic-selector').getByRole('button')
    await trigger.click()
    const panel = await getPanel(page, 'basic-selector')
    const search = panel.getByRole('combobox', { name: 'Search models' })

    await search.fill('beta')
    await search.press('Home')
    await expect(search).toHaveValue('beta')

    const beforeActive = await search.getAttribute('aria-activedescendant')
    await search.evaluate((el) => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, isComposing: true }))
    })
    await expect(search).toHaveAttribute('aria-activedescendant', beforeActive ?? '')
  })

  test('6. Multi-instance isolation, outside click does not steal focus, and disabled state', async ({ page }) => {
    const primary = page.getByTestId('primary-selector').getByRole('button')
    const secondary = page.getByTestId('secondary-selector').getByRole('button')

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

    const outside = page.getByTestId('outside-action')
    await outside.click()
    await expect(secondary).toHaveAttribute('aria-expanded', 'false')
    await expect(outside).toBeFocused()

    const disabledTrigger = page.getByTestId('disabled-selector').getByRole('button')
    await expect(disabledTrigger).toBeDisabled()
  })

  test('7. Sizes, custom panelClass, custom filterMethod, non-shrinking width, and floating overlay host', async ({
    page,
  }) => {
    // Sizes grow monotonically
    const [smallBox, normalBox, largeBox] = await Promise.all([
      page.getByTestId('size-small').getByRole('button').boundingBox(),
      page.getByTestId('size-normal').getByRole('button').boundingBox(),
      page.getByTestId('size-large').getByRole('button').boundingBox(),
    ])
    expect(normalBox!.height).toBeGreaterThan(smallBox!.height)
    expect(largeBox!.height).toBeGreaterThan(normalBox!.height)

    // Custom panelClass
    const customPanelTrigger = page.getByTestId('custom-panel-selector').getByRole('button')
    await customPanelTrigger.click()
    const customPanel = await getPanel(page, 'custom-panel-selector')
    await expect(customPanel).toHaveClass(/demo-custom-panel/)
    await customPanel.press('Escape')

    // Custom filterMethod filters by id
    const customFilterTrigger = page.getByTestId('custom-filter-selector').getByRole('button')
    await customFilterTrigger.click()
    const customFilterPanel = await getPanel(page, 'custom-filter-selector')
    await customFilterPanel.getByRole('combobox', { name: 'Filter by id' }).fill('beta')
    await expect(customFilterPanel.getByRole('option')).toHaveCount(1)
    await expect(customFilterPanel.getByRole('option')).toContainText('Beta model')
    await customFilterPanel.getByRole('combobox').press('Escape')

    // Non-shrinking width on filter + expands when wider models load
    const dynTrigger = page.getByTestId('dynamic-width-selector').getByRole('button')
    await dynTrigger.click()
    const dynPanel = await getPanel(page, 'dynamic-width-selector')
    const initialWidth = (await dynPanel.boundingBox())!.width
    await dynPanel.getByRole('combobox', { name: 'Filter width' }).fill('A')
    await expect.poll(async () => (await dynPanel.boundingBox())!.width).toBeGreaterThanOrEqual(initialWidth - 1)
    await dynPanel.getByRole('combobox', { name: 'Filter width' }).fill('')
    await dynPanel.getByTestId('load-wide-models').click()
    await expect.poll(async () => (await dynPanel.boundingBox())!.width).toBeGreaterThan(initialWidth + 80)
    await dynPanel.getByRole('combobox').press('Escape')

    // Floating overlay host portal mounting
    const floatingTrigger = page.getByTestId('floating-host-selector').getByRole('button')
    await floatingTrigger.click()
    const floatingPanel = await getPanel(page, 'floating-host-selector')
    await expect(floatingPanel).toBeVisible()
    const mountedInOverlayHost = await floatingPanel.evaluate((el) =>
      Boolean(
        el
          .closest('.tr-model-selector__dropdown-wrapper')
          ?.parentElement?.hasAttribute('data-tr-floating-overlay-host'),
      ),
    )
    expect(mountedInOverlayHost).toBe(true)
  })
})
