import { nestAnchorContainer } from '../playwright/anchor-scroll'
import {
  expect,
  expectUnmountedCleanly,
  openScenario,
  pressKeyDuringImeComposition,
  test,
  toggleTheme,
} from './helpers/harness'

test('selects and scrolls locally, keeps roving focus, ignores IME and cleans up feedback', async ({
  page,
  pageErrorGuard,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openScenario(page, 'anchor')
  const directory = page.getByRole('navigation', { name: 'Content navigation' })
  const overview = directory.getByRole('button', { name: 'Overview' })
  const details = directory.getByRole('button', { name: 'Details' })
  const summary = directory.getByRole('button', { name: 'Summary' })
  await expect(overview).toHaveAttribute('aria-current', 'location')
  await expect(overview).toHaveAttribute('tabindex', '0')
  await expect(details).toHaveAttribute('tabindex', '-1')

  await pressKeyDuringImeComposition(overview, 'ArrowDown')
  await expect(overview).toBeFocused()
  await overview.press('ArrowDown')
  await expect(details).toBeFocused()
  await details.press('End')
  await expect(summary).toBeFocused()
  await pressKeyDuringImeComposition(summary)
  await expect(page.getByTestId('anchor-selection')).toBeEmpty()
  await summary.press('Enter')
  await expect(summary).toHaveAttribute('aria-current', 'location')
  await expect(page.getByTestId('anchor-selection')).toHaveText('summary')
  await expect(page.getByTestId('anchor-row-summary')).toHaveAttribute('data-active', 'true')
  const content = page.getByTestId('anchor-content')
  await expect.poll(() => content.evaluate((el) => el.scrollTop)).toBeGreaterThan(400)
  const target = content.getByRole('heading', { name: 'Summary' }).locator('..')
  await expect(target).toHaveClass('anchor-sample-feedback')

  await expectUnmountedCleanly(page, 'anchor-unmount', directory, pageErrorGuard)
  await expect(target).toHaveClass('')
  await content.evaluate((el) => {
    el.scrollTop = 0
  })
  await expect(page.getByTestId('anchor-selection')).toHaveText('summary')
})

test('renders contextual search, marker and item content and honors rejected controlled updates', async ({ page }) => {
  await openScenario(page, 'anchor')
  const directory = page.getByRole('navigation', { name: 'Content navigation' })
  const search = page.getByRole('searchbox', { name: 'Find a section' })
  await expect(page.getByTestId('anchor-marker-overview')).toBeVisible()
  await search.fill('DET')
  await expect(directory.getByRole('button')).toHaveCount(1)
  await expect(page.getByTestId('anchor-row-details').getByText('Det', { exact: true })).toBeVisible()
  await search.fill('unmatched')
  await expect(directory.getByText('No sections found')).toBeVisible()
  await search.clear()

  await page.getByRole('button', { name: 'Toggle controlled values' }).click()
  await search.fill('Summary')
  await expect(page.getByTestId('anchor-query-request')).toHaveText('Summary')
  await expect(search).toHaveValue('')
  await search.fill('Summary')
  await expect(search).toHaveValue('')
  await expect(directory.getByRole('button')).toHaveCount(3)
  await directory.getByRole('button', { name: 'Summary' }).click()
  await expect(page.getByTestId('anchor-selection')).toHaveText('summary')
  await expect(directory.getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-current', 'location')
  await expect(directory.getByRole('button', { name: 'Summary' })).not.toHaveAttribute('aria-current')

  await page.getByRole('button', { name: 'Toggle directory' }).click()
  await expect(search).toHaveCount(0)
})

test('expands on hover, clears search on Escape and resolves dark theme tokens', async ({ page }) => {
  await openScenario(page, 'anchor', { theme: 'light', params: { mode: 'hover' } })
  const directory = page.getByRole('navigation', { name: 'Content navigation' })
  const search = page.getByRole('searchbox', { name: 'Find a section' })
  await expect(search).toHaveCount(0)
  await directory.getByRole('button', { name: 'Overview' }).hover()
  await expect(search).toBeVisible()
  const overlay = page.getByTestId('anchor-overlay')
  await expect(overlay).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await toggleTheme(page, 'dark')
  await directory.getByRole('button', { name: 'Overview' }).focus()
  await expect(overlay).toHaveCSS('background-color', 'rgb(51, 51, 51)')

  await search.fill('Summary')
  const summary = directory.getByRole('button', { name: 'Summary' })
  await summary.focus()
  await summary.press('Escape')
  await expect(search).toHaveCount(0)
  await expect(page.getByTestId('anchor-query-request')).toBeEmpty()
  await expect(directory.getByRole('button')).toHaveCount(3)
})

test.describe('touch navigation', () => {
  test.use({ hasTouch: true })

  test('taps the inner target once without scrolling the outer pane or page', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openScenario(page, 'anchor')
    const content = page.getByTestId('anchor-content')
    const positions = await nestAnchorContainer(content, 'summary')
    expect(await positions()).toEqual([20, 90])
    const label = page.getByTestId('anchor-row-summary')
    await label.evaluate((el) => {
      el.dataset.itemId = 'overview'
    })
    await label.tap()
    const target = content.getByRole('heading', { name: 'Summary' }).locator('..')
    const top = await content.evaluate((el) => el.getBoundingClientRect().top)
    await expect.poll(() => target.evaluate((el) => el.getBoundingClientRect().top)).toBeCloseTo(top, 0)
    await expect(target).toHaveClass('anchor-sample-feedback')
    expect(await positions()).toEqual([20, 90])
    await expect(page.getByTestId('anchor-selection')).toHaveText('summary')
  })
})

test('shows the full dark tooltip in a narrow viewport', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/?visual=1&component=anchor&scenario=tooltip&theme=dark')
  const title = '2. 固定容器与字体策略：跨框架视觉回归验证和发布检查'
  await page.getByRole('button', { name: title }).hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toHaveText(title)
  await expect(tip).toHaveCSS('background-color', 'rgb(72, 72, 72)')
  await expect(tip).toBeInViewport({ ratio: 1 })
  expect(await tip.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true)
  await testInfo.attach('anchor-tooltip-dark-mobile', { body: await page.screenshot(), contentType: 'image/png' })
})

test('keeps the tooltip readable when neither side has room', async ({ page }) => {
  await page.setViewportSize({ width: 260, height: 420 })
  await page.goto('/?visual=1&component=anchor&scenario=tooltip&theme=dark')
  await page.getByRole('button', { name: /2\. 固定容器/ }).hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeInViewport({ ratio: 1 })
  expect((await tip.boundingBox())!.width).toBeGreaterThan(100)
  expect(await tip.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true)
})

for (const placement of ['left', 'right'] as const) {
  test(`keeps the entire tooltip visible for an inset ${placement} directory on resize`, async ({ page }) => {
    await page.setViewportSize({ width: 270, height: 420 })
    const scenario = placement === 'left' ? 'tooltip-left' : 'tooltip'
    await page.goto(`/?visual=1&component=anchor&scenario=${scenario}&theme=dark`)
    await page.getByTestId('visual-root').evaluate((root, side) => {
      root.style.position = 'relative'
      root.style[side] = '60px'
    }, placement)
    const title = '2. 固定容器与字体策略：跨框架视觉回归验证和发布检查'
    await page.getByRole('button', { name: title }).hover()
    const tip = page.getByRole('tooltip')
    await expect(tip).toHaveText(title)
    for (const width of [270, 250]) {
      await page.setViewportSize({ width, height: 420 })
      await expect(tip).toBeInViewport({ ratio: 1 })
      await expect
        .poll(() =>
          tip.evaluate((el) => {
            const range = document.createRange()
            range.selectNodeContents(el)
            const box = el.getBoundingClientRect()
            return (
              box.left >= 8 &&
              box.right <= window.innerWidth - 8 &&
              el.scrollWidth <= el.clientWidth &&
              el.scrollHeight <= el.clientHeight &&
              Array.from(range.getClientRects()).every(
                (r) => r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom,
              )
            )
          }),
        )
        .toBe(true)
    }
  })
}

test('selects the original row when custom content moves during click', async ({ page }) => {
  await openScenario(page, 'anchor')
  await page.getByTestId('anchor-row-summary').evaluate((content) => {
    const other = document.querySelector('[data-testid="anchor-row-details"]')!
    const child = document.createElement('span')
    content.append(child)
    child.addEventListener('click', () => other.append(child))
    child.click()
  })
  await expect(page.getByTestId('anchor-selection')).toHaveText('summary')
})
