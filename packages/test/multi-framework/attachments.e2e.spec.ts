import { expect, openScenario, test } from './helpers/harness'

test.beforeEach(async ({ page }) => {
  await openScenario(page, 'attachments', { theme: 'light' })
})

test('AT-01 retries report with host writeback and downloads notes', async ({ page }) => {
  const host = page.getByTestId('attachment-host')
  const calls = page.getByTestId('attachment-calls')

  await expect(host.getByText('上传失败')).toBeVisible()
  await host.getByRole('button', { name: '重试' }).click()
  await expect(calls).toHaveText(JSON.stringify([['retry', 'report']]))
  await expect(host.getByText('上传失败')).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear attachments' }).hover()
  await expect(host.getByText('PDF', { exact: true })).toBeVisible()

  const notes = host.locator('[data-file-type]').filter({ has: page.getByText('notes.txt', { exact: true }) })
  await notes.hover()
  await notes.getByRole('link', { name: '下载' }).click()
  await expect(calls).toHaveText(
    JSON.stringify([
      ['retry', 'report'],
      ['download', 'notes'],
    ]),
  )
})

test('AT-02 removes the first file, syncs external clear, and hides disabled removal', async ({ page }) => {
  const host = page.getByTestId('attachment-host')
  const report = host.getByText('report.pdf', { exact: true })
  const notes = host.getByText('notes.txt', { exact: true })
  const remove = host.getByRole('button', { name: '移除文件' })
  const calls = page.getByTestId('attachment-calls')
  const expected = JSON.stringify([
    ['remove', 'report'],
    ['update:items', ['notes']],
  ])

  await expect(report).toBeVisible()
  await expect(notes).toBeVisible()
  await expect(remove).toHaveCount(2)
  await report.hover()
  await remove.first().click()
  await expect(calls).toHaveText(expected)
  await expect(report).toHaveCount(0)
  await expect(notes).toBeVisible()

  await page.getByRole('button', { name: 'Clear attachments' }).click()
  await expect(notes).toHaveCount(0)
  await page.getByRole('button', { name: 'Restore disabled attachments' }).click()
  await report.hover()
  await expect(notes).toBeVisible()
  await expect(remove).toHaveCount(0)
  await expect(calls).toHaveText(expected)
})

test('AT-03 the last file and retry are reachable inside a narrow horizontal list', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.getByRole('button', { name: 'Show narrow list' }).click()
  const host = page.getByTestId('attachment-host')
  const last = host.getByText('report.pdf', { exact: true })
  const retry = host.getByRole('button', { name: '重试' })
  const bodyOverflow = () =>
    page.evaluate(
      () =>
        Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) -
        document.documentElement.clientWidth,
    )

  await expect(host.getByText('quarterly-accounting-archive-with-a-long-filename.txt')).toBeAttached()
  expect((await host.boundingBox())?.width).toBe(320)
  expect(await bodyOverflow()).toBe(0)
  await expect(last).not.toBeInViewport()
  await host.hover()
  await page.mouse.wheel(1000, 0)
  await expect(last).toBeInViewport({ ratio: 1 })
  await expect(retry).toBeInViewport({ ratio: 1 })
  await retry.click()
  await expect(page.getByTestId('attachment-calls')).toHaveText(JSON.stringify([['retry', 'report']]))
  expect((await host.boundingBox())?.width).toBe(320)
  expect(await bodyOverflow()).toBe(0)
})
