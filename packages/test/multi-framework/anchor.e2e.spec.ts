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
