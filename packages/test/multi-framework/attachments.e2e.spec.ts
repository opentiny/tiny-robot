import { expect, openScenario, test } from './helpers/harness'
import { readFile } from 'node:fs/promises'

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

test('AT-04 previews successful images, switches thumbnails, and honors cancellation', async ({ page }) => {
  const host = page.getByTestId('attachment-host')
  const cards = host.locator('[data-file-type]')
  const first = cards.filter({ has: page.getByText('first.png', { exact: true }) })
  const second = cards.filter({ has: page.getByText('second.png', { exact: true }) })
  await page.getByRole('button', { name: 'Show preview files' }).click()
  await second.hover()
  await second.getByRole('button', { name: '预览', exact: true }).click()
  const images = host.getByRole('img', { name: /\.png$/ })
  await expect(images).toHaveCount(3)
  await expect(images.first()).toHaveAttribute('alt', 'second.png')
  await expect(images.first()).toHaveJSProperty('naturalWidth', 2)
  await host.getByRole('img', { name: 'first.png' }).locator('..').click()
  await expect(images.first()).toHaveAttribute('alt', 'first.png')
  await page.mouse.click(2, 2)
  await expect(images).toHaveCount(0)

  await page.getByRole('button', { name: 'Cancel previews' }).click()
  await first.hover()
  await first.getByRole('button', { name: '预览', exact: true }).click()
  await expect(page.getByTestId('attachment-calls')).toHaveText(
    JSON.stringify([
      ['preview', 'second'],
      ['preview', 'first'],
    ]),
  )
  await expect(images).toHaveCount(0)
})

test('AT-05 downloads original local bytes and releases the temporary URL', async ({ page }) => {
  const urls = await page.evaluateHandle(() => {
    const create = URL.createObjectURL
    const revoke = URL.revokeObjectURL
    const created: string[] = []
    const revoked: string[] = []
    URL.createObjectURL = (blob) => {
      const url = create.call(URL, blob)
      created.push(url)
      return url
    }
    URL.revokeObjectURL = (url) => {
      revoked.push(url)
      revoke.call(URL, url)
    }
    return { created, revoked }
  })
  const host = page.getByTestId('attachment-host')
  await page.getByRole('button', { name: 'Show local file' }).click()
  await host.getByText('local.txt').hover()
  const downloaded = page.waitForEvent('download')
  await host.getByRole('link', { name: '下载' }).click()
  const download = await downloaded
  expect(download.suggestedFilename()).toBe('local.txt')
  expect(await readFile((await download.path())!, 'utf8')).toBe('local attachment contents')
  await expect(page.getByTestId('attachment-calls')).toHaveText(JSON.stringify([['download', 'local']]))
  const created = await urls.evaluate((observer) => observer.created)
  expect(created).toHaveLength(1)
  await expect.poll(() => urls.evaluate((observer) => observer.revoked)).toEqual(created)
  await expect(page.locator('a[download="local.txt"]')).toHaveCount(0)
  await urls.dispose()
})

test('AT-06 keeps keyboard focus in the preview and restores the trigger on close', async ({ page }) => {
  const host = page.getByTestId('attachment-host')
  const calls = page.getByTestId('attachment-calls')
  const first = host.locator('[data-file-type]').filter({ has: page.getByText('first.png', { exact: true }) })
  await page.getByRole('button', { name: 'Show preview files' }).click()
  await first.hover()
  const trigger = first.getByRole('button', { name: '预览', exact: true })
  await trigger.click()

  const dialog = host.getByRole('dialog', { name: '图片预览' })
  const close = dialog.getByRole('button', { name: '关闭预览' })
  const next = dialog.getByRole('button', { name: '下一张' })
  const previous = dialog.getByRole('button', { name: '上一张' })
  const previewImages = dialog.getByRole('img', { name: /\.png$/ })
  await expect(close).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(next).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(close).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(next).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(previewImages.first()).toHaveAccessibleName('second.png')
  await expect(close).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(previous).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(previewImages.first()).toHaveAccessibleName('first.png')
  await expect(close).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(host.getByText('second.png', { exact: true })).toBeVisible()
  await expect(calls).toHaveText(JSON.stringify([['preview', 'first']]))
})
