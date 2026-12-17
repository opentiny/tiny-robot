import { expect, test } from '@playwright/experimental-ct-vue'
import { readFile } from 'node:fs/promises'
import AttachmentsFixture from './Attachments.fixture.vue'
import AttachmentsBehaviorFixture from './AttachmentsBehavior.fixture.vue'
import AttachmentsFilesFixture from './AttachmentsFiles.fixture.vue'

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

test('calls a custom action handler before emitting the original action and file', async ({ mount }) => {
  const component = await mount(AttachmentsBehaviorFixture, { props: { variant: 'card', customActions: true } })
  const first = component.locator('[data-file-type]').filter({ hasText: 'first.png' })

  await first.hover()
  await first.getByRole('button', { name: 'Copy file' }).click()
  await expect(component.getByTestId('calls')).toHaveText(
    JSON.stringify([
      ['handler', 'first', 'success'],
      ['action', 'copy', 'Copy file', 'first', 'success', true],
    ]),
  )
  await expect(component.getByTestId('attachment-host').locator('[data-file-type]')).toHaveCount(4)
})

test('previews the selected image and excludes uploading and failed images', async ({ mount }) => {
  const component = await mount(AttachmentsBehaviorFixture, { props: { variant: 'card', customActions: true } })
  const second = component.locator('[data-file-type]').filter({ hasText: 'second.png' })

  await second.hover()
  await second.getByRole('button', { name: 'Preview file' }).click()
  await expect(component.getByTestId('calls')).toHaveText(
    JSON.stringify([['preview', true, 'click', 'second', 'success']]),
  )
  const preview = component.locator('.tr-image-preview')
  await expect(preview).toBeVisible()
  await expect(preview.locator('.tr-image-preview__content').getByRole('img')).toHaveAttribute('alt', 'second.png')
  await expect(preview.locator('.tr-image-preview__thumbnails').getByRole('img')).toHaveCount(2)
  await expect(preview.locator('.tr-image-preview__thumbnails').getByRole('img').first()).toHaveAttribute(
    'alt',
    'first.png',
  )
  await expect(preview.locator('.tr-image-preview__thumbnails').getByRole('img').last()).toHaveAttribute(
    'alt',
    'second.png',
  )
  await expect(preview.getByRole('img', { name: 'uploading.png', exact: true })).toHaveCount(0)
  await expect(preview.getByRole('img', { name: 'failed.png', exact: true })).toHaveCount(0)
  const image = preview.locator('.tr-image-preview__content').getByRole('img')
  const thumbnails = preview.locator('.tr-image-preview__thumbnails').getByRole('img')
  const thumbnailCards = preview.locator('.tr-image-preview__thumbnail')
  const firstSource = await thumbnails.first().getAttribute('src')
  const secondSource = await thumbnails.last().getAttribute('src')
  if (!firstSource || !secondSource) throw new Error('Expected distinct image sources')
  expect(firstSource).not.toBe(secondSource)
  const previous = preview.locator('.tr-image-preview__nav--left')
  const next = preview.locator('.tr-image-preview__nav--right')
  await expect(image).toHaveAttribute('src', secondSource)
  await expect(image).toHaveJSProperty('naturalWidth', 2)
  await expect(next).toBeDisabled()
  await expect(previous).toBeEnabled()
  await previous.click()
  await expect(image).toHaveAttribute('alt', 'first.png')
  await expect(image).toHaveAttribute('src', firstSource)
  await expect(image).toHaveJSProperty('naturalWidth', 1)
  await expect(previous).toBeDisabled()
  await expect(next).toBeEnabled()
  await next.click()
  await expect(image).toHaveAttribute('alt', 'second.png')
  await expect(image).toHaveAttribute('src', secondSource)
  await expect(next).toBeDisabled()
  await thumbnailCards.first().click()
  await expect(image).toHaveAttribute('alt', 'first.png')
  await expect(image).toHaveAttribute('src', firstSource)
  await expect(previous).toBeDisabled()
  await thumbnailCards.last().click()
  await expect(image).toHaveAttribute('alt', 'second.png')
  await expect(image).toHaveAttribute('src', secondSource)
  await expect(next).toBeDisabled()
  await expect(component.getByTestId('calls')).toHaveText(
    JSON.stringify([['preview', true, 'click', 'second', 'success']]),
  )
  await preview.locator('.tr-image-preview__close').click()
  await expect(preview).toHaveCount(0)
})

test('lets the host prevent the default image preview after receiving the event', async ({ mount, page }) => {
  const component = await mount(AttachmentsBehaviorFixture, { props: { variant: 'picture', preventPreview: true } })

  await component
    .locator('[data-file-type]')
    .filter({ has: page.getByRole('img', { name: 'first.png', exact: true }) })
    .click()
  await expect(component.getByTestId('calls')).toHaveText(
    JSON.stringify([['preview', true, 'click', 'first', 'success']]),
  )
  await expect(component.locator('.tr-image-preview')).toHaveCount(0)
})

for (const overrideIcons of [false, true]) {
  test('applies custom matchers to native and URL files with icon override ' + overrideIcons, async ({ mount }) => {
    const component = await mount(AttachmentsFilesFixture, { props: { customTypes: true, overrideIcons } })
    const cards = component.locator('[data-file-type]')
    const local = cards.filter({ hasText: 'notes.txt' })
    const remote = cards.filter({ hasText: 'report.pdf' })

    await expect(cards).toHaveCount(2)
    for (const card of [local, remote]) {
      await expect(card).toHaveAttribute('data-file-type', 'custom')
      await expect(card.getByText('CUSTOM', { exact: true })).toBeVisible()
      await expect(card.getByText(overrideIcons ? 'Override icon' : 'Matcher icon', { exact: true })).toBeVisible()
      await expect(card.getByText(overrideIcons ? 'Matcher icon' : 'Override icon', { exact: true })).toHaveCount(0)
    }
  })
}

for (const preventDownload of [false, true]) {
  test(
    'handles native file download and Blob cleanup with cancellation ' + preventDownload,
    async ({ mount, page }) => {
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
        return {
          created,
          revoked,
          restore() {
            URL.createObjectURL = create
            URL.revokeObjectURL = revoke
          },
        }
      })
      const downloads: string[] = []
      page.on('download', (download) => downloads.push(download.suggestedFilename()))
      try {
        const component = await mount(AttachmentsFilesFixture, { props: { preventDownload } })
        const file = component.locator('[data-file-type]').filter({ hasText: 'notes.txt' })
        const receipt = JSON.stringify([['download', true, 'click', 'notes', true]])
        await file.hover()
        const downloadLink = file.getByRole('link', { name: '下载' })
        if (preventDownload) {
          await downloadLink.click()
          await expect(component.getByTestId('calls')).toHaveText(receipt)
          await page.evaluate(
            () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
          )
          expect(await urls.evaluate(({ created }) => created)).toEqual([])
          expect(downloads).toEqual([])
        } else {
          const downloaded = page.waitForEvent('download')
          await downloadLink.click()
          const download = await downloaded
          expect(download.suggestedFilename()).toBe('notes.txt')
          const path = await download.path()
          if (!path) throw new Error('Expected a downloaded attachment file')
          expect(await readFile(path, 'utf8')).toBe('local attachment contents')
          await expect(component.getByTestId('calls')).toHaveText(receipt)
          expect(await urls.evaluate(({ created }) => created)).toHaveLength(1)
          expect(downloads).toEqual(['notes.txt'])
          await expect(page.locator('a[download="notes.txt"]')).toHaveCount(0)
          await expect
            .poll(() => urls.evaluate(({ created, revoked }) => created.filter((url) => !revoked.includes(url))))
            .toEqual([])
        }
        const revocationsBeforeUnmount = await urls.evaluate(({ revoked }) => revoked.length)
        await component.unmount()
        expect(
          await urls.evaluate(
            ({ created, revoked }, previousCount) =>
              created.filter((url) => !revoked.slice(previousCount).includes(url)),
            revocationsBeforeUnmount,
          ),
        ).toEqual([])
      } finally {
        await urls.evaluate((observer) => observer.restore())
        await urls.dispose()
      }
    },
  )
}

test('opens a successful picture preview and removes it when unmounted', async ({ mount, page }) => {
  const component = await mount(AttachmentsBehaviorFixture, { props: { variant: 'picture' } })
  await component
    .locator('[data-file-type]')
    .filter({ has: page.getByRole('img', { name: 'first.png', exact: true }) })
    .click()
  await expect(component.getByTestId('calls')).toHaveText(
    JSON.stringify([['preview', true, 'click', 'first', 'success']]),
  )
  const preview = page.locator('.tr-image-preview')
  const image = preview.locator('.tr-image-preview__content').getByRole('img', { name: 'first.png', exact: true })
  await expect(preview).toBeVisible()
  await expect(image).toBeVisible()
  await expect(image).toHaveJSProperty('naturalWidth', 1)
  await component.unmount()
  await expect(preview).toHaveCount(0)
})

for (const variant of ['card', 'picture', 'auto'] as const) {
  test('renders the ' + variant + ' variant as the list changes between images and mixed files', async ({ mount }) => {
    const component = await mount(AttachmentsBehaviorFixture, { props: { variant } })
    const host = component.getByTestId('attachment-host')
    const images = host.locator('.tr-file-card__picture-img')
    const names = host.locator('.tr-file-card__name')

    await expect(images).toHaveCount(variant === 'card' ? 0 : 4)
    await expect(names).toHaveCount(variant === 'card' ? 4 : 0)
    await component.getByRole('button', { name: 'Toggle text file' }).click()
    await expect(host.locator('[data-file-type]')).toHaveCount(5)
    await expect(images).toHaveCount(variant === 'picture' ? 5 : 0)
    await expect(names).toHaveCount(variant === 'picture' ? 0 : 5)
    await component.getByRole('button', { name: 'Toggle text file' }).click()
    await expect(host.locator('[data-file-type]')).toHaveCount(4)
    await expect(images).toHaveCount(variant === 'card' ? 0 : 4)
    await expect(names).toHaveCount(variant === 'card' ? 4 : 0)
  })
}

test('shows uploading until host writeback and exposes successful actions afterwards', async ({ mount }) => {
  const component = await mount(AttachmentsBehaviorFixture, { props: { variant: 'card' } })
  const uploading = component.locator('[data-file-type]').filter({ hasText: 'uploading.png' })

  await expect(uploading.getByText('上传中...', { exact: true })).toBeVisible()
  await expect(uploading.getByRole('button', { name: '重试' })).toHaveCount(0)
  await expect(uploading.getByRole('link', { name: '下载' })).toHaveCount(0)
  await expect(component.getByTestId('calls')).toHaveText('[]')
  await component.getByRole('button', { name: 'Finish image upload' }).click()
  await expect(uploading.getByText('上传中...', { exact: true })).toHaveCount(0)
  await uploading.hover()
  await expect(uploading.getByRole('link', { name: '下载' })).toBeVisible()
  await expect(uploading.getByRole('button', { name: '预览' })).toBeVisible()
  await expect(component.getByTestId('calls')).toHaveText('[]')
})

test('picture clicks report failed and uploading files without opening their preview', async ({ mount, page }) => {
  const component = await mount(AttachmentsBehaviorFixture, { props: { variant: 'picture' } })
  const host = component.getByTestId('attachment-host')
  const cards = host.locator('[data-file-type]')

  await expect(host.getByText('Uploading image', { exact: true })).toBeVisible()
  await cards.filter({ has: page.getByRole('img', { name: 'uploading.png', exact: true }) }).click()
  await expect(component.getByTestId('calls')).toHaveText(
    JSON.stringify([['preview', true, 'click', 'uploading', 'uploading']]),
  )
  await expect(component.locator('.tr-image-preview')).toHaveCount(0)
  await cards.filter({ has: page.getByRole('img', { name: 'failed.png', exact: true }) }).click()
  await expect(component.getByTestId('calls')).toHaveText(
    JSON.stringify([
      ['preview', true, 'click', 'uploading', 'uploading'],
      ['preview', true, 'click', 'failed', 'error'],
    ]),
  )
  await expect(component.locator('.tr-image-preview')).toHaveCount(0)
})
