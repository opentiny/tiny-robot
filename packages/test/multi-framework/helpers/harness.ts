import { expect, test as base, type Locator, type Page } from '@playwright/test'

export type ColorMode = 'light' | 'dark'

export interface PageErrorGuard {
  readonly errors: string[]
  assertNoPageErrors: () => void
}

export interface OpenScenarioOptions {
  theme?: ColorMode
  params?: Record<string, string>
}

/**
 * Attaches an uncaught `pageerror` listener for the lifetime of the test.
 * Call `guard.assertNoPageErrors()` after key transitions and at test end.
 */
export function attachPageErrorGuard(page: Page): PageErrorGuard {
  const errors: string[] = []
  page.on('pageerror', (err) => {
    errors.push(err.message)
  })
  return {
    errors,
    assertNoPageErrors() {
      expect(errors, `Unexpected uncaught page errors: ${errors.join(' | ')}`).toEqual([])
    },
  }
}

/**
 * Shared Playwright test fixture for multi-framework behavioral contract specs.
 * Automatically captures uncaught `pageerror` events and fails the test on teardown
 * if any runtime error occurred, even when a spec forgets manual mid-test checks.
 */
export const test = base.extend<{ pageErrorGuard: PageErrorGuard }>({
  pageErrorGuard: [
    async ({ page }, use) => {
      const guard = attachPageErrorGuard(page)
      await use(guard)
      guard.assertNoPageErrors()
    },
    { auto: true },
  ],
})

export { expect }

/**
 * Navigates to a component scenario in the active framework harness
 * (`demo-vue`, `demo-react`, or `demo-angular`) using the unified query protocol:
 *   /?component=<scenario>&theme=<light|dark>&...
 */
export async function openScenario(page: Page, scenario?: string, options: OpenScenarioOptions = {}): Promise<void> {
  const search = new URLSearchParams()
  if (scenario) {
    search.set('component', scenario)
  }
  if (options.theme) {
    search.set('theme', options.theme)
  }
  for (const [key, value] of Object.entries(options.params ?? {})) {
    search.set(key, value)
  }

  const query = search.toString()
  await page.goto(query ? `/?${query}` : '/')

  const root = page.locator('main.demo-page')
  await expect(root).toBeVisible()
  await expect(root).toHaveAttribute('data-framework', /^(vue|react|angular)$/)

  if (options.theme) {
    await expectColorMode(page, options.theme)
  }
}

/**
 * Asserts that `main.demo-page`, `<html>`, and `[data-testid="theme-status"]`
 * are synchronized to the expected color mode.
 */
export async function expectColorMode(page: Page, mode: ColorMode): Promise<void> {
  await expect(page.locator('main.demo-page')).toHaveAttribute('data-tr-color-mode', mode)
  await expect(page.locator('html')).toHaveAttribute('data-tr-color-mode', mode)
  await expect(page.getByTestId('theme-status')).toHaveText(mode)
}

/**
 * Clicks the shared harness theme toggle and asserts the resulting color mode.
 */
export async function toggleTheme(page: Page, expectedMode: ColorMode): Promise<void> {
  await page.getByTestId('toggle-theme').click()
  await expectColorMode(page, expectedMode)
}

/**
 * Simulates a key press while IME composition is active (`isComposing: true`)
 * so contract specs can verify Enter / shortcut guards consistently across frameworks.
 */
export async function pressKeyDuringImeComposition(
  locator: Locator,
  key = 'Enter',
  composingText = 'ni',
): Promise<void> {
  await locator.focus()
  await locator.evaluate(
    (el, payload) => {
      el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: payload.composingText }))
      const keydown = new KeyboardEvent('keydown', {
        key: payload.key,
        bubbles: true,
        cancelable: true,
        isComposing: true,
      })
      Object.defineProperty(keydown, 'keyCode', { value: 229 })
      el.dispatchEvent(keydown)
      el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: payload.composingText }))
    },
    { key, composingText },
  )
}

/**
 * Triggers a harness unmount button, verifies the target disappears cleanly,
 * and asserts zero uncaught page errors occurred during teardown.
 */
export async function expectUnmountedCleanly(
  page: Page,
  unmountButtonTestId: string,
  targetLocator: Locator,
  errorGuard: PageErrorGuard,
): Promise<void> {
  await page.getByTestId(unmountButtonTestId).click()
  await expect(targetLocator).toHaveCount(0)
  errorGuard.assertNoPageErrors()
}
