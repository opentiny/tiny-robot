import { existsSync } from 'node:fs'
import { expect, test as base, type Page } from '@playwright/test'
import {
  buildSnapshotFileName,
  VISUAL_SCENARIOS,
  VISUAL_VIEWPORTS,
  type VisualFramework,
  type VisualGroup,
  type VisualScenario,
  type VisualTheme,
  type VisualViewport,
} from '../scenarios'

const FIXED_TIMESTAMP = new Date('2026-01-01T12:00:00Z')
const PLACEHOLDER_EXTERNAL_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><rect width="36" height="36" rx="8" fill="#deecff"/><circle cx="18" cy="18" r="7" fill="#1476ff"/></svg>'

export interface VisualPageGuard {
  readonly errors: string[]
  assertNoPageErrors: () => void
}

export const test = base.extend<{ visualPageGuard: VisualPageGuard }>({
  visualPageGuard: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('pageerror', (err) => {
        errors.push(`pageerror: ${err.message}`)
      })
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          errors.push(`console.error: ${msg.text()}`)
        }
      })
      await use({
        errors,
        assertNoPageErrors() {
          expect(errors, `Unexpected page/console errors: ${errors.join(' | ')}`).toEqual([])
        },
      })
      expect(errors, `Unexpected page/console errors: ${errors.join(' | ')}`).toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

async function prepareDeterministicPage(page: Page, theme: VisualTheme, viewport: VisualViewport): Promise<void> {
  await page.clock.install({ time: FIXED_TIMESTAMP })
  await page.setViewportSize(VISUAL_VIEWPORTS[viewport])
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })

  // Block accidental external network fetches so visual baselines never flake on remote assets.
  // Fulfill external image assets (e.g. built-in CDN default thumbnails) with a deterministic local SVG.
  await page.route('**/*', (route) => {
    const request = route.request()
    const url = request.url()
    if (
      url.startsWith('http://127.0.0.1:') ||
      url.startsWith('http://localhost:') ||
      url.startsWith('data:') ||
      url.startsWith('blob:')
    ) {
      return route.continue()
    }
    if (request.resourceType() === 'image') {
      return route.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: PLACEHOLDER_EXTERNAL_SVG,
      })
    }
    return route.abort('blockedbyclient')
  })
}

async function waitForVisualStability(page: Page): Promise<void> {
  const root = page.getByTestId('visual-root')
  await expect(root).toBeVisible()
  await expect(root).toHaveAttribute('data-visual-ready', 'true')
  await expect(root.locator(':scope > *')).not.toHaveCount(0)
  await expect(page.getByTestId('unknown-visual-scenario')).toHaveCount(0)

  await page.evaluate(async () => {
    await document.fonts.ready
    const images = Array.from(document.querySelectorAll('img'))
    await Promise.all(
      images.map(async (img) => {
        if (!img.complete) {
          await new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true })
            img.addEventListener('error', () => resolve(), { once: true })
          })
        }
        if (typeof img.decode === 'function') {
          try {
            await img.decode()
          } catch {
            // Keep test resilient if an inline SVG data URI rejects decode()
          }
        }
      }),
    )
    // Freeze SVG SMIL animations (e.g. <animateTransform> spinners) at t=0 for deterministic captures.
    for (const svg of Array.from(document.querySelectorAll('svg'))) {
      if (typeof svg.pauseAnimations === 'function') {
        svg.pauseAnimations()
      }
      if (typeof svg.setCurrentTime === 'function') {
        svg.setCurrentTime(0)
      }
    }
    // Flush two animation frames for floating/popover layout measurement to settle.
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  })
}

export async function runVisualScenario(
  page: Page,
  entry: VisualScenario,
  theme: VisualTheme,
  viewport: VisualViewport,
): Promise<void> {
  await prepareDeterministicPage(page, theme, viewport)

  const search = new URLSearchParams({
    visual: '1',
    component: entry.component,
    scenario: entry.scenario,
    theme,
  })

  await page.goto(`/?${search.toString()}`, { waitUntil: 'networkidle' })
  await expect(page.locator('html')).toHaveAttribute('data-tr-color-mode', theme)
  await waitForVisualStability(page)
  await entry.prepare?.(page)

  for (const input of entry.fillInputs ?? []) {
    const field = page.getByTestId(input.testId)
    await expect(field).toBeVisible()
    await field.fill(input.value)
    await field.blur()
  }
  if ((entry.fillInputs?.length ?? 0) > 0) {
    await waitForVisualStability(page)
  }

  for (const selector of entry.assertVisibleSelectors ?? []) {
    await expect(page.locator(selector).first()).toBeVisible()
  }

  for (const expectedText of entry.assertVisibleText ?? []) {
    await expect(page.getByText(expectedText).first()).toBeVisible()
  }

  for (const hiddenText of entry.assertHiddenText ?? []) {
    await expect(page.getByText(hiddenText)).toHaveCount(0)
  }

  for (const [text, expectedCount] of Object.entries(entry.assertTextCounts ?? {})) {
    await expect(page.getByText(text, { exact: true })).toHaveCount(expectedCount)
  }

  for (const viewportText of entry.assertInViewportText ?? []) {
    const target = page.getByText(viewportText).first()
    await expect(target).toBeVisible()
    await expect(target).toBeInViewport({ ratio: 1 })
  }

  for (const selector of entry.assertFullViewportSelectors ?? []) {
    const target = page.locator(selector).first()
    await expect(target).toBeVisible()
    await expect(target).toBeInViewport({ ratio: 1 })
  }

  const snapshotName = buildSnapshotFileName(entry.scenario, theme, viewport)
  const info = test.info()
  if (
    entry.pendingBaseline &&
    info.config.updateSnapshots === 'none' &&
    !existsSync(info.snapshotPath(entry.component, snapshotName))
  ) {
    info.annotations.push({ type: 'pending-baseline', description: snapshotName })
    return
  }
  if (entry.captureTarget === 'page') {
    await expect(page).toHaveScreenshot([entry.component, snapshotName])
  } else {
    await expect(page.getByTestId('visual-root')).toHaveScreenshot([entry.component, snapshotName])
  }
}

export function registerVisualGroup(group: VisualGroup): void {
  const entries = VISUAL_SCENARIOS.filter((item) => item.group === group)

  test.describe(`Visual Baseline [${group}]`, () => {
    if (group === 'basic') {
      test('scenario matrix covers light/dark themes and desktop/mobile viewports for every component family', () => {
        const byComponent = new Map<string, Set<string>>()
        for (const item of VISUAL_SCENARIOS) {
          const combos = byComponent.get(item.component) ?? new Set<string>()
          for (const theme of item.themes) {
            for (const viewport of item.viewports) {
              combos.add(`${theme}:${viewport}`)
            }
          }
          byComponent.set(item.component, combos)
        }

        const required = ['light:desktop', 'dark:desktop', 'light:mobile', 'dark:mobile']
        for (const [component, combos] of byComponent.entries()) {
          for (const key of required) {
            expect(
              combos.has(key),
              `Component "${component}" is missing required visual matrix combination "${key}"`,
            ).toBe(true)
          }
        }
      })
    }

    for (const entry of entries) {
      for (const theme of entry.themes) {
        for (const viewport of entry.viewports) {
          test(`${entry.component}/${entry.scenario} [${theme}][${viewport}]`, async ({ page }, testInfo) => {
            const framework = testInfo.project.name as VisualFramework
            test.skip(
              !entry.frameworks.includes(framework),
              `Visual baseline for "${entry.component}" is not yet enabled on framework "${framework}"`,
            )

            await runVisualScenario(page, entry, theme, viewport)
          })
        }
      }
    }
  })
}
