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

test('separates a hidden fallback role on either side of a visible reply', async ({ page }) => {
  await openScenario(page, 'bubble')
  const list = page.getByTestId('guarded')
  await expect(list.getByText(/Private/).filter({ visible: true })).toHaveCount(0)
  for (const [name, index] of [
    ['Early', '1'],
    ['Late', '3'],
  ]) {
    await list.getByRole('button', { name: 'Confirm ' + name }).click()
    await expect(page.getByTestId('bubble-list-event')).toHaveText(index)
  }
})

test('selects and copies built-in text in a custom Box by dragging', async ({ page }) => {
  await openScenario(page, 'bubble')
  const text = page.getByText('Custom', { exact: true })
  await text.scrollIntoViewIfNeeded()
  const rect = await text.evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const { x, y, width, height } = range.getBoundingClientRect()
    return { x, y: y + height / 2, width }
  })
  await page.mouse.move(rect.x + 1, rect.y)
  await page.mouse.down()
  await page.mouse.move(rect.x + rect.width - 1, rect.y, { steps: 10 })
  await page.mouse.up()
  expect(
    await text.evaluate((el) => {
      const data = new DataTransfer()
      el.dispatchEvent(new ClipboardEvent('copy', { clipboardData: data, cancelable: true, bubbles: true }))
      return [window.getSelection()?.toString(), data.getData('text/plain')]
    }),
  ).toEqual(['Custom', 'Custom'])
})

test('aligns an inner start bubble independently of the outer end bubble', async ({ page }) => {
  await openScenario(page, 'bubble')
  const text = page.getByText('Custom', { exact: true })
  const avatar = page.getByText('AI', { exact: true })
  const inner = page.locator('[data-placement="start"]').filter({ has: avatar }).filter({ has: text })
  await expect(avatar).toBeVisible()
  const [root, icon, body] = await Promise.all([inner.boundingBox(), avatar.boundingBox(), text.boundingBox()])
  const gap = await inner.evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--tr-bubble-gap')))
  expect(icon!.x).toBeCloseTo(root!.x)
  expect(body!.x - icon!.x - icon!.width).toBeCloseTo(gap)
})

test('collapses standalone tool results without dropping mixed replies', async ({ page }) => {
  await openScenario(page, 'bubble')
  await expect(page.getByText('Lookup failed')).toBeVisible()
  await expect(page.getByText('Lookup complete')).toBeVisible()
  const separate = page.getByTestId('tool-results')
  const [before, after] = await separate
    .locator('[data-box-type]')
    .filter({ visible: true })
    .evaluateAll((boxes) => boxes.map((box) => box.getBoundingClientRect().toJSON()))
  const gap = await separate.evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--tr-bubble-list-gap')))
  expect(after.top - before.bottom).toBeCloseTo(gap)
  for (const id of ['tool-results', 'mixed-results']) {
    const list = page.getByTestId(id)
    await expect(list.locator('[data-type="text"]')).toHaveText(['Before lookup', 'After lookup'])
    await expect(list.getByText('Private result')).toHaveCount(0)
    await expect(list.locator('[data-box-type]').filter({ visible: true })).toHaveCount(id === 'tool-results' ? 2 : 1)
    await expect(list.locator('[data-role="tool"]').filter({ visible: true })).toHaveCount(0)
  }
})

test('keeps standalone image styling inside the footer of a mixed Box', async ({ page }) => {
  await openScenario(page, 'bubble')
  const styles = (image: Locator) =>
    image.evaluate((el) => {
      const { borderTopWidth, borderRadius, marginBlock } = getComputedStyle(el)
      return { borderTopWidth, borderRadius, marginBlock }
    })
  const cover = (id: string) => page.getByTestId(id).getByRole('img', { name: 'Cover' })
  const standalone = await styles(cover('photo'))
  expect(standalone).toEqual({ borderTopWidth: '0px', borderRadius: '2px', marginBlock: '0px' })
  expect(await styles(cover('nested-photo'))).toEqual(standalone)
  expect(await styles(cover('illustrated').first())).toEqual({
    borderTopWidth: '1px',
    borderRadius: '4px',
    marginBlock: '4px',
  })
})
