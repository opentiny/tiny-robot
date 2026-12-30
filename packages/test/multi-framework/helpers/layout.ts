import type { Locator, Page } from '@playwright/test'
import { expect } from './harness'

export async function readLayoutCalls(
  page: Page,
  testId = 'layout-calls',
): Promise<Array<[string, Record<string, unknown>]>> {
  return JSON.parse((await page.getByTestId(testId).textContent()) ?? '[]')
}

export async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  expect(box, 'The real interaction target must have geometry').not.toBeNull()
  return box!
}

export async function startHandleDrag(page: Page, handle: Locator) {
  const box = await boxOf(handle)
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  return { x, y }
}

export async function cancelHandleDrag(handle: Locator) {
  // Keep the browser's real pointer capture established by mouse.down(), then cancel that pointer.
  await handle.dispatchEvent('pointercancel', { pointerId: 1, pointerType: 'mouse', isPrimary: true, bubbles: true })
}

export async function expectControlledLayout(page: Page) {
  const leftState = page.getByTestId('layout-left-state')
  const rightState = page.getByTestId('layout-right-state')
  const left = page.getByTestId('layout-left-content')
  await expect(leftState).toHaveText('Left closed')
  await expect(rightState).toHaveText('Right open')
  await expect(page.getByTestId('layout-right-content')).toBeVisible()
  expect(await readLayoutCalls(page)).toEqual([])

  // Parent-driven updates must apply directly and must not emit an interaction request.
  await page.getByRole('button', { name: 'Toggle left sidebar from host' }).click()
  await expect(leftState).toHaveText('Left open')
  await expect(left).toBeInViewport()
  expect(await readLayoutCalls(page)).toEqual([])
  await page.getByRole('button', { name: 'Toggle left sidebar from host' }).click()
  await expect(leftState).toHaveText('Left closed')
  await expect(left).not.toBeInViewport()
  expect(await readLayoutCalls(page)).toEqual([])

  await page.getByRole('button', { name: 'Left closed', exact: true }).click()
  await expect(leftState).toHaveText('Left closed')
  await expect(left).not.toBeInViewport()
  const rejectedCalls = await readLayoutCalls(page)
  expect(rejectedCalls).toEqual([
    ['aside-open-change', { side: 'left', open: true }],
    ['left-aside-open-change', { open: true }],
  ])
  await page.getByRole('button', { name: 'Accept sidebar requests' }).click()
  await page.getByRole('button', { name: 'Left closed', exact: true }).click()
  await expect(leftState).toHaveText('Left open')
  await expect(left).toBeInViewport()
  const acceptedCalls = await readLayoutCalls(page)
  expect(acceptedCalls.slice(rejectedCalls.length)).toEqual([
    ['aside-open-change', { side: 'left', open: true }],
    ['left-aside-open-change', { open: true }],
  ])
  await expect(rightState).toHaveText('Right open')
  const beforeRightRequest = await readLayoutCalls(page)
  await page.getByRole('button', { name: 'Right open', exact: true }).click()
  await expect(rightState).toHaveText('Right closed')
  await expect(page.getByTestId('layout-right-content')).not.toBeInViewport()
  await expect(leftState).toHaveText('Left open')
  const rightCalls = await readLayoutCalls(page)
  expect(rightCalls.slice(beforeRightRequest.length)).toEqual([
    ['aside-open-change', { side: 'right', open: false }],
    ['right-aside-open-change', { open: false }],
  ])
}

export async function expectTouchDragWithinViewport(page: Page) {
  const surface = page.getByTestId('layout-surface')
  const handle = surface.locator('[data-tr-layout-drag-handle]')
  const viewport = page.viewportSize()!
  const initialRect = await boxOf(surface)
  await touchDrag(page, handle, { x: viewport.width + 200, y: viewport.height + 200 })
  await expect.poll(async () => (await readLayoutCalls(page)).filter(([phase]) => phase === 'drag-end').length).toBe(1)
  const calls = await readLayoutCalls(page)
  expect(calls.filter(([phase]) => phase === 'drag-start')).toHaveLength(1)
  const progress = calls.filter(([phase]) => phase === 'drag')
  expect(progress.length).toBeGreaterThan(0)
  const start = calls.find(([phase]) => phase === 'drag-start')?.[1] as {
    placement?: string
    offsetX?: number
    offsetY?: number
  }
  const end = calls.find(([phase]) => phase === 'drag-end')?.[1] as {
    placement?: string
    offsetX?: number
    offsetY?: number
  }
  expect(end).toEqual(progress.at(-1)?.[1])
  expect(start.placement).toBe('top-left')
  expect(end.placement).toBe('top-left')
  const rect = await boxOf(surface)
  expect(rect.x).toBeGreaterThanOrEqual(0)
  expect(rect.y).toBeGreaterThanOrEqual(0)
  expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width + 1)
  expect(rect.y + rect.height).toBeLessThanOrEqual(viewport.height + 1)
  if (initialRect.width <= viewport.width) expect(rect.x + rect.width).toBeGreaterThanOrEqual(viewport.width - 1)
  if (initialRect.height <= viewport.height) expect(rect.y + rect.height).toBeGreaterThanOrEqual(viewport.height - 1)
  expect(Math.abs(end.offsetX! - start.offsetX! - (rect.x - initialRect.x))).toBeLessThanOrEqual(1)
  expect(Math.abs(end.offsetY! - start.offsetY! - (rect.y - initialRect.y))).toBeLessThanOrEqual(1)
}

export async function touchDrag(
  page: Page,
  handle: Locator,
  destination: { x: number; y: number },
  end: 'touchEnd' | 'touchCancel' = 'touchEnd',
) {
  const box = await boxOf(handle)
  const session = await page.context().newCDPSession(page)
  try {
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...start, ...destination }] })
    await session.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] })
  } finally {
    await session.detach()
  }
}

export async function expectResizeCancellation(page: Page) {
  const surface = page.getByTestId('layout-surface')
  const handle = surface.locator('[data-tr-layout-resize-handle="e"]')
  const before = await boxOf(surface)
  const originalBody = await page.locator('body').evaluate((node) => ({
    cursor: node.style.cursor,
    userSelect: node.style.userSelect,
  }))
  const handleBox = await boxOf(handle)
  const origin = { x: handleBox.x + handleBox.width / 2, y: handleBox.y + handleBox.height / 2 }
  await touchDrag(page, handle, { x: origin.x + 50, y: origin.y }, 'touchCancel')
  await expect.poll(async () => (await boxOf(surface)).width).toBeGreaterThan(before.width)
  const after = await boxOf(surface)
  await page.mouse.move(origin.x + 100, origin.y)
  expect((await boxOf(surface)).width).toBe(after.width)
  const calls = await readLayoutCalls(page)
  const progress = calls.filter(([phase]) => phase === 'resize')
  const ends = calls.filter(([phase]) => phase === 'resize-end')
  expect(ends).toHaveLength(1)
  expect(ends[0][1]).toEqual(progress.at(-1)?.[1])
  await expect
    .poll(() =>
      page.locator('body').evaluate((node) => ({ cursor: node.style.cursor, userSelect: node.style.userSelect })),
    )
    .toEqual(originalBody)
  const next = await startHandleDrag(page, handle)
  await page.mouse.move(next.x - 20, next.y, { steps: 3 })
  await page.mouse.up()
  await expect
    .poll(async () => (await readLayoutCalls(page)).filter(([phase]) => phase === 'resize-end').length)
    .toBe(2)
  expect((await boxOf(surface)).width).toBeLessThan(after.width)
}

export async function expectNestedScrollIsolation(page: Page) {
  const inner = page.getByTestId('layout-inner-scroll')
  await inner.hover()
  const documentTop = await page.evaluate(() => window.scrollY)
  await page.mouse.wheel(0, 220)
  await expect.poll(() => inner.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
  expect(await page.evaluate(() => window.scrollY)).toBe(documentTop)
  const readingTop = await inner.evaluate((node) => node.scrollTop)
  // Scroll the actual document separately; the fixed floating surface must retain its reading position.
  await page.evaluate(() => window.scrollTo(0, 100))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(documentTop)
  expect(await inner.evaluate((node) => node.scrollTop)).toBe(readingTop)
  const handle = page.locator('[data-tr-layout-resize-handle="se"]')
  const origin = await startHandleDrag(page, handle)
  await page.mouse.move(origin.x - 300, origin.y - 220, { steps: 10 })
  await page.mouse.up()
  await expect.poll(async () => (await boxOf(page.getByTestId('layout-surface'))).width).toBe(320)
  expect((await boxOf(page.getByTestId('layout-surface'))).height).toBe(240)
  expect(await inner.evaluate((node) => node.scrollTop)).toBe(readingTop)
  await inner.evaluate((node) => {
    node.scrollTop = node.scrollHeight - node.clientHeight
    node.dispatchEvent(new Event('scroll'))
  })
  const bottomScrollTop = await inner.evaluate((node) => node.scrollTop)
  const bottomWindowTop = await page.evaluate(() => window.scrollY)
  await inner.hover()
  await page.mouse.wheel(0, 220)
  await expect.poll(() => inner.evaluate((node) => node.scrollTop)).toBe(bottomScrollTop)
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(bottomWindowTop)
}

export async function expectAsideToggleKeyboard(page: Page) {
  const left = page.getByRole('button', { name: 'Expand navigation', exact: true })
  const right = page.getByRole('button', { name: 'Hide side panel', exact: true })
  await page.getByRole('button', { name: 'Before toggles' }).focus()
  await page.keyboard.press('Tab')
  await expect(left).toBeFocused()
  await expect(left).toHaveAttribute('type', 'button')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('toggle-slot-state')).toHaveText('open')
  await expect(page.getByTestId('toggle-left-content')).toBeInViewport()
  await expect(page.getByTestId('toggle-submit-count')).toHaveText('0')
  await expect(page.getByRole('button', { name: 'Collapse navigation', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('toggle-slot-state')).toHaveText('closed')
  await expect(page.getByTestId('toggle-left-content')).not.toBeInViewport()
  await expect(page.getByTestId('toggle-submit-count')).toHaveText('0')
  await page.keyboard.press('Tab')
  await expect(right).toBeFocused()
  await expect(right).toHaveAttribute('type', 'button')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Show side panel', exact: true })).toBeFocused()
  await expect(page.getByTestId('toggle-right-content')).not.toBeInViewport()
  await expect(page.getByTestId('toggle-submit-count')).toHaveText('0')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'After toggles' })).toBeFocused()
  const disabled = page.getByRole('button', { name: 'Disabled navigation toggle' })
  await expect(disabled).toBeDisabled()
  await expect(disabled).toHaveAttribute('type', 'button')
  await disabled.click({ force: true })
  await expect(page.getByTestId('toggle-submit-count')).toHaveText('0')
  expect(JSON.parse((await page.getByTestId('toggle-calls').textContent())!)).toEqual([
    { side: 'left', open: true },
    { side: 'left', open: false },
    { side: 'right', open: false },
  ])
}

export async function expectProxyScrollbarLifecycle(page: Page) {
  const a = page.getByTestId('scroll-area-a')
  const b = page.getByTestId('scroll-area-b')
  const thumb = page.locator('[data-tr-layout-scrollbar-thumb]')
  await a.hover()
  await expect(page.locator('[data-tr-layout-scrollbar]')).toHaveCSS('opacity', '1')
  const originalBody = await page
    .locator('body')
    .evaluate((node) => ({ cursor: node.style.cursor, userSelect: node.style.userSelect }))
  const origin = await startHandleDrag(page, thumb)
  await page.mouse.move(origin.x, origin.y + 30, { steps: 4 })
  await expect.poll(() => a.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
  await expect(page.locator('body')).toHaveCSS('user-select', 'none')
  // A host-driven switch during an active gesture, without mouse.up() implicitly ending it.
  await page.getByTestId('scrollbar-switch').evaluate((node) => (node as HTMLButtonElement).click())
  await expect(page.getByTestId('scrollbar-active')).toHaveText('B')
  await expect
    .poll(() =>
      page.locator('body').evaluate((node) => ({ cursor: node.style.cursor, userSelect: node.style.userSelect })),
    )
    .toEqual(originalBody)
  await page.mouse.up()
  await expect(a).toHaveCSS('scrollbar-width', 'auto')
  await expect(b).toHaveCSS('scrollbar-width', 'none')
  await b.evaluate((node) => {
    node.scrollTop = 0
    node.dispatchEvent(new Event('scroll'))
  })
  await expect.poll(() => thumb.evaluate((node) => new DOMMatrixReadOnly(getComputedStyle(node).transform).m42)).toBe(0)
  const topTransform = await thumb.evaluate((node) => getComputedStyle(node).transform)
  await b.evaluate((node) => {
    node.scrollTop = 320
    node.dispatchEvent(new Event('scroll'))
  })
  await expect
    .poll(() => thumb.evaluate((node) => new DOMMatrixReadOnly(getComputedStyle(node).transform).m42))
    .toBeGreaterThan(0)
  const offset = await thumb.evaluate((node) => getComputedStyle(node).transform)
  expect(offset).not.toBe(topTransform)
  await a.evaluate((node) => {
    node.scrollTop = 600
    node.dispatchEvent(new Event('scroll'))
  })
  await expect(thumb).toHaveCSS('transform', offset)
  await page.mouse.move(0, 0)
  await expect
    .poll(() => page.locator('[data-tr-layout-scrollbar]').evaluate((node) => getComputedStyle(node).opacity))
    .toBe('0')
  await a.hover()
  await expect(page.locator('[data-tr-layout-scrollbar]')).toHaveCSS('opacity', '0')
  await b.hover()
  await expect(page.locator('[data-tr-layout-scrollbar]')).toHaveCSS('opacity', '1')
  const next = await startHandleDrag(page, thumb)
  const before = await b.evaluate((node) => node.scrollTop)
  await page.mouse.move(next.x, next.y + 30, { steps: 4 })
  await expect.poll(() => b.evaluate((node) => node.scrollTop)).toBeGreaterThan(before)
  await cancelHandleDrag(thumb)
  try {
    await expect
      .poll(() =>
        page.locator('body').evaluate((node) => ({ cursor: node.style.cursor, userSelect: node.style.userSelect })),
      )
      .toEqual(originalBody)
    const stopped = await b.evaluate((node) => node.scrollTop)
    await page.mouse.move(next.x, next.y + 50)
    expect(await b.evaluate((node) => node.scrollTop)).toBe(stopped)
  } finally {
    await page.mouse.up()
  }
  await b.hover()
  const last = await startHandleDrag(page, thumb)
  await page.mouse.move(last.x, last.y + 10)
  await page.getByTestId('scrollbar-unmount').evaluate((node) => (node as HTMLButtonElement).click())
  await expect(thumb).toHaveCount(0)
  await expect
    .poll(() =>
      page.locator('body').evaluate((node) => ({ cursor: node.style.cursor, userSelect: node.style.userSelect })),
    )
    .toEqual(originalBody)
  await page.mouse.up()
  await expect(b).toHaveCSS('scrollbar-width', 'auto')
  await page.getByTestId('scrollbar-selectable').dblclick()
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString().length ?? 0)).toBeGreaterThan(0)
  await b.hover()
  const nativeTop = await b.evaluate((node) => node.scrollTop)
  await page.mouse.wheel(0, 120)
  await expect.poll(() => b.evaluate((node) => node.scrollTop)).toBeGreaterThan(nativeTop)
  await page.getByTestId('scrollbar-unmount').click()
  await b.hover()
  await expect(thumb).toHaveCount(1)
}

export async function expectLayoutOverlayHost(page: Page, explicit = false) {
  const trigger = page.getByTestId('layout-model-selector').getByRole('button')
  const panel = page.getByRole('listbox')
  async function ensurePanelVisible() {
    if (await panel.isVisible().catch(() => false)) return
    await expect(page.getByTestId('layout-surface')).toBeVisible()
    await trigger.click({ force: true })
    await expect(panel).toBeVisible()
  }
  const modes = ['floating', 'normal', 'floating'] as const
  const selections = ['second', 'first', 'second'] as const
  for (const [index, mode] of modes.entries()) {
    if (await panel.isVisible().catch(() => false)) {
      await trigger.click({ force: true })
      await expect(panel).toHaveCount(0)
    }
    if ((await page.getByTestId('layout-surface').getAttribute('data-tr-layout-mode')) !== mode) {
      await page
        .getByRole('button', { name: 'Toggle Layout mode' })
        .evaluate((node) => (node as HTMLButtonElement).click())
    }
    await page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
    await expect(page.getByTestId('layout-surface')).toHaveAttribute('data-tr-layout-mode', mode)
    await ensurePanelVisible()
    await expect(panel).toHaveCount(1)
    await expect(panel).toBeVisible()
    await expect
      .poll(() =>
        panel.evaluate(
          (node, target) => {
            const host = node.closest('[data-tr-floating-overlay-host], #layout-explicit-overlay')
            return target === 'explicit'
              ? host?.id === 'layout-explicit-overlay'
              : target === 'floating'
                ? host?.hasAttribute('data-tr-floating-overlay-host') === true
                : host === null
          },
          explicit ? 'explicit' : mode,
        ),
      )
      .toBe(true)
    const model = selections[index]
    await panel.getByRole('option', { name: model === 'first' ? 'First model' : 'Second model', exact: true }).click()
    await expect(page.getByTestId('layout-selected')).toHaveText(model)
  }
  await ensurePanelVisible()
  await expect(panel).toBeVisible()
  await page.getByTestId('layout-unmount').evaluate((node) => (node as HTMLButtonElement).click())
  await expect(panel).toHaveCount(0)
  await page.getByTestId('layout-unmount').click()
  await trigger.click()
  await expect(panel).toHaveCount(1)
  await expect(panel).toBeVisible()
}
