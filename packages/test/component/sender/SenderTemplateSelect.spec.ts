import { expect, test } from '@playwright/experimental-ct-vue'
import SenderExtensionsFixture from './fixtures/SenderExtensions.fixture.vue'
import SenderEditorFixture from './fixtures/SenderEditor.fixture.vue'

const triggers = (component: { locator: (selector: string) => import('@playwright/test').Locator }) =>
  component.locator('.template-select__trigger')

const dropdown = (page: import('@playwright/test').Page) => page.locator('.template-select__dropdown')
const options = (page: import('@playwright/test').Page) => page.locator('.template-select__option')

test.describe('Sender TemplateSelect', () => {
  for (const appendTarget of ['body', 'selector'] as const) {
    test(`closes only the disabled Sender menu mounted in ${appendTarget}`, async ({ mount, page }) => {
      const props = { kind: 'template', templateScenario: 'two-selects', appendTarget, withSecondSender: true } as const
      const component = await mount(SenderExtensionsFixture, { props })
      const trigger = triggers(component.getByTestId('sender-root')).first()
      const otherTrigger = triggers(component.getByTestId('second-sender')).first()
      const ownMenu = page.locator(
        appendTarget === 'body'
          ? 'body > .template-select__dropdown'
          : '#sender-template-selector-target .template-select__dropdown',
      )
      const otherMenu = page.locator('#sender-template-element-target .template-select__dropdown')
      const editor = component.getByTestId('sender-root').locator('.tiptap')
      const before = await component.getByTestId('node-summary').textContent()

      await otherTrigger.dispatchEvent('mousedown')
      await trigger.dispatchEvent('mousedown')
      await expect(ownMenu).toBeVisible()
      await expect(otherMenu).toBeVisible()
      await editor.press('ArrowDown')
      const option = await ownMenu.getByText('第二个', { exact: true }).elementHandle()
      await component.update({ props: { ...props, disabled: true } })
      await option?.dispatchEvent('mousedown')
      await expect(ownMenu).toHaveCount(0)
      await editor.press('Enter')
      await trigger.dispatchEvent('mousedown')
      await expect(ownMenu).toHaveCount(0)
      await expect(component.getByTestId('node-summary')).toHaveText(before!)
      await expect(component.getByTestId('submit-count')).toHaveText('0')
      await expect(otherMenu).toBeVisible()
      await otherMenu.getByText('第二个', { exact: true }).click()
      await expect(otherTrigger).toHaveText('第二个')

      await component.update({ props: { ...props, disabled: false } })
      await trigger.click()
      await expect(ownMenu).toBeVisible()
      await editor.press('ArrowDown')
      await editor.press('Enter')
      await expect(ownMenu).toHaveCount(0)
      await expect(trigger).toHaveText('第一个')
    })
  }

  for (const attrs of [' data-id="shared"', '']) {
    test(`tracks each opened select ${attrs ? 'with duplicate IDs' : 'without IDs'}`, async ({ mount, page }) => {
      const component = await mount(SenderEditorFixture, {
        props: {
          extension: 'template',
          valueFormat: 'html',
          defaultValue: `<p><span data-template-select${attrs} data-placeholder="First" data-options='[{"label":"Alpha","value":"a"}]'></span> / <span data-template-select${attrs} data-placeholder="Second" data-options='[{"label":"Beta","value":"b"}]'></span></p>`,
        },
      })
      const editor = component.getByTestId('sender-root').locator('[contenteditable="true"]')
      const alpha = page.getByText('Alpha', { exact: true })
      const beta = page.getByText('Beta', { exact: true })
      await editor.getByText('First', { exact: true }).dispatchEvent('mousedown')
      await expect(alpha).toBeVisible()
      await editor.getByText('Second', { exact: true }).dispatchEvent('mousedown')
      await expect(alpha).toHaveCount(0)
      await expect(beta).toBeVisible()
      await component.getByTestId('placeholder-input').press('Enter')
      await expect(beta).toBeVisible()
      await editor.press('ArrowDown')
      await editor.press('Enter')
      await expect(beta).toHaveCount(1)
      await expect(editor.getByText('First', { exact: true })).toBeVisible()
      await expect(editor.getByText('Beta', { exact: true })).toBeVisible()
      await expect(component.getByTestId('submit-count')).toHaveText('0')

      await editor.getByText('Beta', { exact: true }).dispatchEvent('mousedown')
      await expect(beta).toHaveCount(2)
      await editor.press('End')
      await editor.press('Backspace')
      await expect(beta).toHaveCount(0)
      await editor.press('Enter')
      await expect(component.getByTestId('submit-count')).toHaveText('1')
    })
  }

  test('updates a plain array template only through the host command', async ({ mount }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects', plainTemplateItems: true },
    })
    await expect(triggers(component)).toHaveCount(0)
    await component.getByTestId('set-template-mixed').click()
    await expect(triggers(component)).toHaveCount(1)
    await component.getByTestId('set-template-empty').click()
    await expect(triggers(component)).toHaveCount(0)
  })

  test('COMPACT-SELECT-TOGGLE opens without submitting and closes via trigger', async ({ mount, page }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects' },
    })
    const trigger = triggers(component).first()

    await trigger.click()
    await expect(dropdown(page)).toBeVisible()
    await expect(component.getByTestId('submit-count')).toHaveText('0')
    await trigger.click()
    await expect(dropdown(page)).toHaveCount(0)
    await trigger.click()
    await expect(dropdown(page)).toBeVisible()
    await trigger.press('Escape')
    await expect(dropdown(page)).toHaveCount(0)
  })

  test('SELECT-04 supports hover highlighting and mouse selection', async ({ mount, page }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects' },
    })

    await triggers(component).first().click()
    await options(page).nth(1).hover()
    await expect(options(page).nth(1)).toHaveClass(/is-highlighted/)
    await options(page).nth(1).click()
    await expect(triggers(component).first().locator('.template-select__text')).toHaveText('第二个')
  })

  test('COMPACT-SELECT-KEYBOARD wraps navigation and selects the first option with Enter', async ({ mount, page }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects' },
    })
    const trigger = triggers(component).first()

    await trigger.click()
    await trigger.press('ArrowDown')
    await expect(options(page).nth(0)).toHaveClass(/is-highlighted/)
    await trigger.press('ArrowDown')
    await expect(options(page).nth(1)).toHaveClass(/is-highlighted/)
    await trigger.press('ArrowDown')
    await expect(options(page).nth(0)).toHaveClass(/is-highlighted/)
    await trigger.press('ArrowUp')
    await expect(options(page).nth(1)).toHaveClass(/is-highlighted/)
    await trigger.press('ArrowUp')
    await expect(options(page).nth(0)).toHaveClass(/is-highlighted/)
    await trigger.press('Enter')
    await expect(trigger.locator('.template-select__text')).toHaveText('第一个')
    await expect(dropdown(page)).toHaveCount(0)
    await expect(component.getByTestId('submit-count')).toHaveText('0')
  })

  test('SELECT-07 closes on Enter when no option is highlighted', async ({ mount, page }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects' },
    })
    const trigger = triggers(component).first()

    await trigger.click()
    await trigger.press('Enter')
    await expect(dropdown(page)).toHaveCount(0)
    await expect(trigger.locator('.template-select__text')).toHaveText('选择一')
  })

  test('leaves Tab to browser focus navigation when the template select is closed', async ({ mount }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects' },
    })
    const editor = component.getByTestId('sender-root').locator('[contenteditable="true"]')

    await editor.press('Shift+Tab')
    await expect(editor).not.toBeFocused()
    await expect(component.getByTestId('submit-count')).toHaveText('0')
  })

  test('SELECT-11 removes the whole node with Backspace from its right boundary', async ({ mount }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects' },
    })
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')

    await component.getByTestId('select-after-select').click()
    await editor.press('Backspace')
    await expect(triggers(component)).toHaveCount(1)
    await expect(triggers(component).first().locator('.template-select__text')).toHaveText('选择二')
  })

  test('SELECT-12 removes the whole node with Delete from its left boundary', async ({ mount }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects' },
    })
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')

    await component.getByTestId('select-before-select').click()
    await editor.press('Delete')
    await expect(triggers(component)).toHaveCount(1)
    await expect(triggers(component).first().locator('.template-select__text')).toHaveText('选择二')
  })

  test('COMPACT-SELECT-BODY renders placeholders and selects an option in the body menu', async ({ mount, page }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects', appendTarget: 'body' },
    })

    await expect(triggers(component).first().locator('.template-select__text')).toHaveText('选择一')
    await expect(triggers(component).nth(1).locator('.template-select__text')).toHaveText('选择二')
    await triggers(component).first().click()
    await expect(dropdown(page).evaluate((element) => element.parentElement?.tagName)).resolves.toBe('BODY')
    await options(page).first().click()
    await expect(triggers(component).first().locator('.template-select__text')).toHaveText('第一个')
    await expect(dropdown(page)).toHaveCount(0)
    await triggers(component).first().click()
    await expect(dropdown(page)).toBeVisible()
    await component.unmount()
    await expect(dropdown(page)).toHaveCount(0)
  })

  test('COMPACT-SELECT-SELECTOR positions in selector target then closes on Escape', async ({ mount, page }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects', appendTarget: 'selector' },
    })

    await triggers(component).first().click()
    await expect(dropdown(page)).toHaveClass(/is-absolute/)
    await expect(dropdown(page).evaluate((element) => element.parentElement?.id)).resolves.toBe(
      'sender-template-selector-target',
    )
    await triggers(component).first().press('Escape')
    await expect(dropdown(page)).toHaveCount(0)
  })

  test('COMPACT-SELECT-ELEMENT positions in HTMLElement target then closes on outside click', async ({
    mount,
    page,
  }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects', appendTarget: 'element' },
    })

    await triggers(component).first().click()
    await expect(dropdown(page).evaluate((element) => element.parentElement?.id)).resolves.toBe(
      'sender-template-element-target',
    )
    await expect(dropdown(page)).toHaveClass(/is-absolute/)
    await component.getByTestId('sender-root').locator('.ProseMirror').click()
    await expect(dropdown(page)).toHaveCount(0)
  })

  test('COMPACT-SELECT-SHADOW positions in connected ShadowRoot target and cleans up on unmount', async ({
    mount,
    page,
  }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects', appendTarget: 'shadow' },
    })

    await triggers(component).first().click()
    await expect(dropdown(page).evaluate((element) => element.parentElement?.dataset.testid)).resolves.toBe(
      'shadow-target',
    )
    await expect(dropdown(page)).toHaveClass(/is-absolute/)
    await expect(dropdown(page)).toBeVisible()
    await component.unmount()
    await expect(dropdown(page)).toHaveCount(0)
  })

  test('SELECT-17 keeps only one menu open for two selects in the same Sender', async ({ mount, page }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects' },
    })

    await triggers(component).first().click()
    await expect(dropdown(page)).toHaveCount(1)
    await triggers(component).nth(1).click()
    await expect(dropdown(page)).toHaveCount(1)
    await component.getByTestId('sender-root').locator('.ProseMirror').click()
    await expect(dropdown(page)).toHaveCount(0)
  })

  for (const [name, appendTarget, senderLocation] of [
    ['SELECT-21 falls back to body for an invalid selector', 'invalid-selector', 'document'],
    ['SELECT-22 falls back to body for a detached HTMLElement', 'detached-element', 'document'],
    ['SELECT-23 falls back to body for a missing selector inside a real ShadowRoot', 'missing-selector', 'shadow'],
  ] as const) {
    test(name, async ({ mount, page }) => {
      const component = await mount(SenderExtensionsFixture, {
        props: { kind: 'template', templateScenario: 'two-selects', appendTarget, senderLocation },
      })
      const trigger = page.locator('[data-testid="sender-root"] .template-select__trigger').first()

      await expect(trigger.evaluate((element) => element.getRootNode() instanceof ShadowRoot)).resolves.toBe(
        senderLocation === 'shadow',
      )
      await trigger.click()
      await expect(dropdown(page)).toBeVisible()
      await expect(dropdown(page).evaluate((element) => element.parentElement?.tagName)).resolves.toBe('BODY')
      await expect(dropdown(page)).not.toHaveClass(/is-absolute/)
      await options(page).first().click()
      await expect(trigger.locator('.template-select__text')).toHaveText('第一个')
      await expect(dropdown(page)).toHaveCount(0)
      await expect(component.getByTestId('submit-count')).toHaveText('0')
      await trigger.click()
      await expect(dropdown(page)).toBeVisible()
      await trigger.press('Escape')
      await expect(dropdown(page)).toHaveCount(0)
      await trigger.click()
      await expect(dropdown(page)).toBeVisible()
      await component.unmount()
      await expect(dropdown(page)).toHaveCount(0)
    })
  }

  test('SELECT-19 resolves the default target to body for a Sender inside a real ShadowRoot', async ({
    mount,
    page,
  }) => {
    await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'two-selects', senderLocation: 'shadow', appendTarget: 'body' },
    })
    const trigger = page.locator('[data-testid="sender-root"] .template-select__trigger').first()

    await expect(trigger.evaluate((element) => element.getRootNode() instanceof ShadowRoot)).resolves.toBe(true)
    await trigger.click()
    await expect(dropdown(page)).toBeVisible()
    await expect(dropdown(page).evaluate((element) => element.parentElement?.tagName)).resolves.toBe('BODY')
  })

  test('SELECT-20 resolves an explicit body target for a Sender inside a real ShadowRoot', async ({ mount, page }) => {
    await mount(SenderExtensionsFixture, {
      props: {
        kind: 'template',
        templateScenario: 'two-selects',
        senderLocation: 'shadow',
        appendTarget: 'explicit-body',
      },
    })
    const trigger = page.locator('[data-testid="sender-root"] .template-select__trigger').first()

    await expect(trigger.evaluate((element) => element.getRootNode() instanceof ShadowRoot)).resolves.toBe(true)
    await trigger.click()
    await expect(dropdown(page)).toBeVisible()
    await expect(dropdown(page).evaluate((element) => element.parentElement?.tagName)).resolves.toBe('BODY')
  })
})
