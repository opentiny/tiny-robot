import type { Locator } from '@playwright/test'
import { expect, test, openScenario, toggleTheme, expectUnmountedCleanly } from './helpers/harness'

test('preserves original message and content indexes for grouped messages and footer slots', async ({ page }) => {
  await openScenario(page, 'bubble')
  const list = page.getByTestId('bubble-list-messages')
  await expect(list.getByTestId('bubble-list-footer').filter({ visible: true })).toHaveText([
    'user:0',
    'assistant:1,2',
    'user:4',
  ])
  await expect(list.getByText('Internal note')).toBeHidden()
  await list.getByRole('button', { name: 'Remind me' }).click()
  await expect(page.getByTestId('bubble-list-event')).toHaveText('remind:follow-up:2:1')
})

test('keeps following and manual scroll commands independent across lists', async ({ page }) => {
  await openScenario(page, 'bubble')
  const live = page.getByTestId('bubble-scroll-live')
  const archive = page.getByTestId('bubble-scroll-archive')
  const gap = (list: Locator) => list.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)
  const height = () => live.evaluate((el) => el.scrollHeight)
  const append = async () => {
    const before = await height()
    await page.getByRole('button', { name: 'Append updates' }).click()
    await expect.poll(height).toBeGreaterThan(before)
    await expect.poll(() => gap(live)).toBeLessThanOrEqual(1)
  }
  await expect.poll(() => live.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(100)
  await expect.poll(() => gap(live)).toBeLessThanOrEqual(1)
  const initial = await gap(archive)
  expect(initial).toBeGreaterThan(100)
  await append()
  await expect(live).toContainText('Next update')
  await expect.poll(() => gap(archive)).toBeGreaterThan(initial)
  await page.getByRole('button', { name: 'Go to latest' }).click()
  await expect.poll(() => gap(archive)).toBeLessThanOrEqual(1)
  await append()
  await expect.poll(() => gap(archive)).toBeGreaterThan(20)
})

test('moves loading to the first matching part, retains footers and emits changes at the source index', async ({
  page,
}) => {
  await openScenario(page, 'bubble')
  const host = page.getByTestId('bubble-parts')
  const boxes = host.locator('[data-box-type]')
  const loading = host.locator('[data-type="loading"]')
  await expect(boxes).toHaveCount(3)
  await expect(loading).toHaveCount(1)
  await expect(boxes.nth(1).locator('[data-type="loading"]')).toBeVisible()
  await expect(host.getByTestId('part-footer')).toHaveText(['0', '1', '2'])
  await expect(host.getByRole('alert')).toHaveText('0')
  await boxes.first().getByRole('button', { name: 'Save override' }).press('Enter')
  await expect(page.getByTestId('part-change')).toHaveText('saved:true:2:0')
  await page.getByRole('button', { name: 'Use default rules' }).click()
  await expect(boxes.first().locator('[data-type="loading"]')).toBeVisible()
  await expect(loading).toHaveCount(1)
  await expect(boxes.nth(2)).toBeVisible()
  await page.getByRole('button', { name: 'Finish parts' }).click()
  await expect(host.locator('[data-type="text"]')).toHaveText(['Alpha', 'Beta', 'Gamma'])
  await expect(host.getByRole('alert')).toHaveText('0')
  const background = () => boxes.first().evaluate((el) => getComputedStyle(el).backgroundColor)
  const light = await background()
  await toggleTheme(page, 'dark')
  await expect.poll(background).not.toBe(light)
})

test('collapses empty duplicate frames and recovers after replacing a failed image', async ({ page }) => {
  await openScenario(page, 'bubble')
  const host = page.getByTestId('bubble-image')
  await expect(host.locator('[data-box-type]').filter({ visible: true })).toHaveCount(1)
  await page.getByRole('button', { name: 'Load preview' }).click()
  const image = host.getByRole('img', { name: 'Preview' })
  await expect(image).toBeVisible()
  await expect
    .poll(() =>
      image.evaluate(
        (el: HTMLImageElement) => el.complete && !el.naturalWidth && getComputedStyle(el).animationName === 'none',
      ),
    )
    .toBe(true)
  await page.getByRole('button', { name: 'Retry preview' }).click()
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0)
  await expect(host.locator('[data-box-type="image"]')).toHaveCount(1)
})

test('normalizes copy in the active list and releases the old scroll root on unmount', async ({
  page,
  pageErrorGuard,
}) => {
  await openScenario(page, 'bubble')
  const list = page.getByTestId('bubble-scroll-live')
  const old = await list.elementHandle()
  const copy = (el: HTMLElement | SVGElement) => {
    const detached = !el.isConnected
    if (detached) document.body.append(el)
    const selection = window.getSelection()!
    try {
      const text = el.querySelector('p') ?? el.appendChild(document.createElement('p'))
      text.textContent = 'One\n\nTwo'
      selection.selectAllChildren(text)
      const data = new DataTransfer()
      el.dispatchEvent(new ClipboardEvent('copy', { clipboardData: data, cancelable: true, bubbles: true }))
      return data.getData('text/plain')
    } finally {
      selection.removeAllRanges()
      if (detached) el.remove()
    }
  }
  expect(await old.evaluate(copy)).toBe('One\nTwo')
  await expectUnmountedCleanly(page, 'bubble-host-toggle', page.getByTestId('bubble-host-content'), pageErrorGuard)
  expect(await old.evaluate(copy)).toBe('')
  await page.getByTestId('bubble-host-toggle').click()
  await expect
    .poll(() => list.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop))
    .toBeLessThanOrEqual(1)
})

test('retains local input on reordered messages and routes only mapped events', async ({ page }) => {
  await openScenario(page, 'bubble')
  const group = page.getByTestId('bubble-drafts')
  const draft = group.getByRole('textbox', { name: 'South' })
  await expect(group.getByTestId('draft-indexes')).toHaveAttribute('data-role', 'assistant')
  await draft.fill('Oslo')
  await expect(group.getByTestId('draft-indexes')).toHaveText('2,0')
  await group.getByRole('button', { name: 'Confirm South' }).click()
  const events = page.getByTestId('draft-events')
  await expect(events).toHaveText('South:2')
  await group.getByRole('button', { name: 'Confirm Other' }).click()
  await page.getByRole('button', { name: 'Reorder drafts' }).click()
  await expect(draft).toHaveValue('Oslo')
  await expect(group.getByRole('textbox', { name: 'North' })).toHaveValue('')
  await expect(group.getByTestId('draft-indexes')).toHaveText('0,2')
  await group.getByRole('button', { name: 'Confirm North' }).click()
  await expect(events).toHaveText('South:2,North:0')
})

test('manual scroll includes content appended in the same action with auto-scroll off', async ({ page }) => {
  await openScenario(page, 'bubble')
  const list = page.getByTestId('bubble-scroll-archive')
  const previousHeight = await list.evaluate((el) => el.scrollHeight)
  await page.getByRole('button', { name: 'Append and jump' }).click()
  await expect.poll(() => list.evaluate((el) => el.scrollHeight)).toBeGreaterThan(previousHeight)
  await expect
    .poll(() => list.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop))
    .toBeLessThanOrEqual(1)
})
