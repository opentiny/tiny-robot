import { expect, test } from '@playwright/experimental-ct-vue'
import AttachmentsFixture from './Attachments.fixture.vue'

const failed = ['retry', 'report', 'error', 'Upload interrupted']

test('AT-01 retries the failed file, waits for host writeback, and downloads notes', async ({ mount }) => {
  const component = await mount(AttachmentsFixture)
  const cards = component.locator('[data-file-type]')
  const report = cards.filter({ hasText: 'report.pdf' })
  const notes = cards.filter({ hasText: 'notes.txt' })
  const calls = component.getByTestId('calls')

  await expect(report.getByText('上传失败')).toBeVisible()
  await report.getByRole('button', { name: '重试' }).click()
  await expect(calls).toHaveText(JSON.stringify([failed]))
  await expect(report.getByText('上传失败')).toBeVisible()

  await component.getByRole('button', { name: 'Mark report uploaded' }).click()
  await expect(report.getByText('上传失败')).toHaveCount(0)
  await expect(report.getByText('PDF', { exact: true })).toBeVisible()
  await report.hover()
  await expect(report.getByRole('link', { name: '下载' })).toBeVisible()

  await notes.hover()
  await notes.getByRole('link', { name: '下载' }).click()
  await expect(calls).toHaveText(JSON.stringify([failed, ['download', true, 'click', 'notes', 'success']]))
})

test('AT-02 emits remove before update, syncs external clear, and disables removal', async ({ mount }) => {
  const component = await mount(AttachmentsFixture)
  const cards = component.locator('[data-file-type]')
  const report = cards.filter({ hasText: 'report.pdf' })
  const notes = cards.filter({ hasText: 'notes.txt' })
  const calls = component.getByTestId('calls')
  const expected = JSON.stringify([
    ['remove', 'report'],
    ['update:items', ['notes']],
  ])

  await expect(cards).toHaveCount(2)
  await report.hover()
  await report.getByRole('button', { name: '移除文件' }).click()
  await expect(calls).toHaveText(expected)
  await expect(cards).toHaveCount(1)
  await expect(notes).toBeVisible()

  await component.getByRole('button', { name: 'Clear attachments' }).click()
  await expect(cards).toHaveCount(0)
  await component.getByRole('button', { name: 'Restore disabled attachments' }).click()
  await expect(cards).toHaveCount(2)
  await expect(report).toBeVisible()
  await expect(notes).toBeVisible()
  await report.hover()
  await expect(component.getByRole('button', { name: '移除文件', includeHidden: true })).toHaveCount(0)
  await expect(calls).toHaveText(expected)
})

test('AT-03 keeps a 320px host stable while the last card and its retry scroll into reach', async ({ mount, page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const component = await mount(AttachmentsFixture, { props: { narrow: true } })
  const host = component.getByTestId('attachment-host')
  const list = host.locator('.tr-attachments__file-list')
  const cards = list.locator('[data-file-type]')

  await expect(cards).toHaveCount(3)
  await expect(cards.nth(1)).toContainText('quarterly-accounting-archive-with-a-long-filename.txt')
  const last = cards.last()
  await expect(last).toContainText('report.pdf')
  const retry = last.getByRole('button', { name: '重试' })
  const bodyOverflow = () =>
    page.evaluate(
      () =>
        Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) -
        document.documentElement.clientWidth,
    )

  expect((await host.boundingBox())?.width).toBe(320)
  expect(await bodyOverflow()).toBe(0)
  expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(0)
  await expect(last).not.toBeInViewport()
  await list.evaluate((el) => {
    el.scrollLeft = el.scrollWidth
  })
  await expect.poll(() => list.evaluate((el) => el.scrollWidth - el.clientWidth - el.scrollLeft)).toBe(0)
  await expect(last).toBeInViewport({ ratio: 1 })
  await expect(retry).toBeInViewport({ ratio: 1 })
  await retry.click()
  await expect(component.getByTestId('calls')).toHaveText(JSON.stringify([failed]))
  expect((await host.boundingBox())?.width).toBe(320)
  expect(await bodyOverflow()).toBe(0)
})
