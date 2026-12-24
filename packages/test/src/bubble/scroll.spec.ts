import { test, expect, type Locator } from '@playwright/test'

const metrics = (list: Locator) =>
  list.evaluate((el) => ({
    top: el.scrollTop,
    height: el.scrollHeight,
    gap: el.scrollHeight - el.clientHeight - el.scrollTop,
  }))
// Allow the ResizeObserver notification and the subsequent scroll frame to run before checking a paused reader.
const settledTop = (list: Locator) =>
  list.evaluate(
    (el) =>
      new Promise<number>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(el.scrollTop)))
      }),
  )
const expectFollowing = async (list: Locator) => {
  await expect.poll(async () => (await metrics(list)).gap).toBeLessThanOrEqual(1)
}

test('preserves the reading position through a delayed image and resumes following streamed content at the bottom', async ({
  page,
}) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  let release!: () => void
  const ready = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/timeline.svg', async (route) => {
    await ready
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="300"><rect width="240" height="300" fill="teal"/></svg>',
    })
  })
  await page.goto('/')
  const enter = page.getByRole('link', { name: 'Bubble 组件' })
  const list = page.getByTestId('conversation')
  const stream = page.getByRole('button', { name: '继续生成' })
  await enter.click()
  await expect.poll(async () => (await metrics(list)).top).toBeGreaterThan(0)
  await expectFollowing(list)
  const initial = await metrics(list)
  await stream.click()
  await expect.poll(async () => (await metrics(list)).height).toBeGreaterThan(initial.height)
  await expectFollowing(list)

  await list.hover()
  await page.mouse.wheel(0, -200)
  await expect.poll(async () => (await metrics(list)).gap).toBeGreaterThan(100)
  const reading = await metrics(list)
  const request = page.waitForRequest('**/timeline.svg')
  await page.getByRole('button', { name: '显示时间线' }).click()
  await request
  const image = list.getByRole('img', { name: '项目时间线' })
  await expect(image).toHaveJSProperty('complete', false)
  const placeholder = await metrics(list)
  release()
  await expect(image).toHaveJSProperty('naturalHeight', 300)
  await expect.poll(async () => (await metrics(list)).height).toBeGreaterThan(placeholder.height)
  const loaded = await metrics(list)
  expect(await settledTop(list)).toBeCloseTo(reading.top, 0)
  await stream.click()
  await expect.poll(async () => (await metrics(list)).height).toBeGreaterThan(loaded.height)
  expect(await settledTop(list)).toBeCloseTo(reading.top, 0)

  await list.hover()
  await page.mouse.wheel(0, 5000)
  await expectFollowing(list)
  const resumed = await metrics(list)
  await stream.click()
  await expect.poll(async () => (await metrics(list)).height).toBeGreaterThan(resumed.height)
  await expectFollowing(list)
  await page.getByRole('link', { name: '首页' }).click()
  await expect(list).toHaveCount(0)
  await enter.click()
  await expect.poll(async () => (await metrics(list)).top).toBeGreaterThan(0)
  await expectFollowing(list)
  expect(errors).toEqual([])
})
