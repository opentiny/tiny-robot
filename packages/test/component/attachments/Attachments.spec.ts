import { expect, test } from '@playwright/experimental-ct-vue'
import { readFile } from 'node:fs/promises'
import AttachmentsFixture from './Attachments.fixture.vue'
import AttachmentsBehaviorFixture from './AttachmentsBehavior.fixture.vue'
import AttachmentsFilesFixture from './AttachmentsFiles.fixture.vue'
import AttachmentsLifecycleFixture from './AttachmentsLifecycle.fixture.vue'
import AttachmentsPreviewSnapshotFixture from './AttachmentsPreviewSnapshot.fixture.vue'
import AttachmentsPreviewWritebackFixture from './AttachmentsPreviewWriteback.fixture.vue'

import AttachmentsRawImagesFixture from './AttachmentsRawImages.fixture.vue'
import AttachmentsIdentityFixture from './AttachmentsIdentity.fixture.vue'
import AttachmentsShadowFixture from './AttachmentsShadow.fixture.vue'
import AttachmentsReactiveFixture from './AttachmentsReactive.fixture.vue'
import AttachmentsDuplicateIdentityFixture from './AttachmentsDuplicateIdentity.fixture.vue'

const failed = ['retry', 'report', 'error', 'Upload interrupted']

test('restores focus to the image icon after pointer preview in card mode', async ({ mount, page }) => {
  const component = await mount(AttachmentsRawImagesFixture, { props: { variant: 'card' } })
  const card = component.locator('[data-file-type]').filter({ hasText: 'Display.png' })
  const icon = card.locator('.tr-file-card__icon')
  await icon.click()
  await expect(component.getByRole('dialog', { name: '图片预览' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(icon).toBeFocused()
})

test('renders reactive attachment sources and updates a URL ref', async ({ mount }) => {
  const component = await mount(AttachmentsReactiveFixture)
  await expect(component.locator('[data-file-type]')).toHaveCount(2)
  await expect(component.getByText('hello.txt')).toBeVisible()
  await expect(component.getByRole('link', { name: '下载' }).first()).toHaveAttribute(
    'href',
    'https://example.com/first.png',
  )
  await component.getByRole('button', { name: 'Update URL' }).click()
  await expect(component.getByRole('link', { name: '下载' }).first()).toHaveAttribute(
    'href',
    'https://example.com/second.png',
  )
})

test('contains programmatic background focus inside an open ShadowRoot', async ({ mount, page }) => {
  const component = await mount(AttachmentsShadowFixture)
  await component.getByRole('button', { name: '预览 Display.png' }).click()
  const close = component.getByRole('button', { name: '关闭预览' })
  await component
    .getByRole('button', { name: '移除文件' })
    .last()
    .evaluate((button: HTMLButtonElement) => button.focus())
  await expect(close).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(component.locator('[data-file-type]')).toHaveCount(2)
})

test('restores focus to an id-less image after an immutable refresh', async ({ mount, page }) => {
  const component = await mount(AttachmentsRawImagesFixture, { props: { omitId: true } })
  const trigger = component.getByRole('button', { name: '预览 hosted.png' })
  await trigger.click()
  await component
    .getByRole('button', { name: 'Refresh images' })
    .evaluate((button: HTMLButtonElement) => button.click())
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})

test('closes preview when a selected duplicate is removed and the remaining sources are renamed', async ({ mount }) => {
  const component = await mount(AttachmentsIdentityFixture)
  await component.getByRole('button', { name: '预览 one.png' }).click()
  await component
    .getByRole('button', { name: 'Remove and rename' })
    .evaluate((button: HTMLButtonElement) => button.click())
  await expect(component.getByRole('dialog', { name: '图片预览' })).toHaveCount(0)
})

test('does not transfer the selected key to a recreated same-source and same-name duplicate', async ({ mount }) => {
  const component = await mount(AttachmentsDuplicateIdentityFixture)
  await component.getByRole('button', { name: '预览 same.png' }).first().click()
  await expect(component.getByRole('dialog', { name: '图片预览' })).toBeVisible()
  await component
    .getByRole('button', { name: 'Remove first and recreate survivor' })
    .evaluate((button: HTMLButtonElement) => button.click())
  await expect(component.getByRole('dialog', { name: '图片预览' })).toHaveCount(0)
})

test('closes with Escape after clicking the preview image', async ({ mount, page }) => {
  const component = await mount(AttachmentsRawImagesFixture, { props: { variant: 'picture' } })
  const trigger = component.getByRole('button', { name: '预览 Display.png' })
  await trigger.click()
  await component.locator('.tr-image-preview__image').click()
  await page.keyboard.press('Escape')
  await expect(component.locator('.tr-image-preview')).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(component.getByRole('button', { name: '移除文件' }).last()).toBeFocused()
})

test('cycles and restores preview focus inside an open ShadowRoot', async ({ mount, page }) => {
  const component = await mount(AttachmentsShadowFixture)
  await component.getByRole('button', { name: '移除文件' }).first().focus()
  await page.keyboard.press('Tab')
  const trigger = component.getByRole('button', { name: '预览 Display.png' })
  await expect(trigger).toBeFocused()
  await page.keyboard.press('Space')
  const preview = component.getByRole('dialog', { name: '图片预览' })
  await expect(preview.getByRole('button', { name: '关闭预览' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(preview.getByRole('button', { name: '下一张' })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(preview.getByRole('button', { name: '关闭预览' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(preview).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

for (const action of ['Rename hosted', 'Rename with ID']) {
  test('preserves a unique image source on ' + action, async ({ mount }) => {
    const component = await mount(AttachmentsRawImagesFixture, { props: { omitId: true } })
    await component.getByRole('button', { name: '预览 hosted.png' }).click()
    await component
      .getByRole('button', { name: action, exact: true })
      .evaluate((button: HTMLButtonElement) => button.click())
    await expect(component.locator('.tr-image-preview__image')).toHaveAttribute('alt', 'renamed.png')
  })
}

test('reserves an original attachment identity before matching a prepended copy', async ({ mount }) => {
  const component = await mount(AttachmentsRawImagesFixture, { props: { omitId: true } })
  await component.getByRole('button', { name: '预览 hosted.png' }).click()
  await component.getByRole('button', { name: 'Prepend copy' }).evaluate((button: HTMLButtonElement) => button.click())
  const preview = component.locator('.tr-image-preview')
  await expect(preview.locator('.tr-image-preview__image')).toHaveAttribute('alt', 'hosted.png')
  await component.getByRole('button', { name: 'Finish copy' }).evaluate((button: HTMLButtonElement) => button.click())
  await expect(preview.locator('.tr-image-preview__thumbnail').nth(2)).toHaveClass(
    /tr-image-preview__thumbnail--active/,
  )
})

test('contains keyboard focus inside the preview and restores it after closing', async ({ mount, page }) => {
  const component = await mount(AttachmentsRawImagesFixture)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  const trigger = component.getByRole('button', { name: '预览 Display.png' })
  await expect(trigger).toBeFocused()
  await page.keyboard.press('Space')
  const preview = component.locator('.tr-image-preview')
  await expect(preview.locator('.tr-image-preview__close')).toBeFocused()
  for (const key of ['Shift+Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab']) {
    await page.keyboard.press(key)
    await expect.poll(() => preview.evaluate((element) => element.contains(document.activeElement))).toBe(true)
  }
  await component
    .getByRole('button', { name: '移除文件' })
    .last()
    .evaluate((button: HTMLButtonElement) => button.focus())
  await expect(preview.locator('.tr-image-preview__close')).toBeFocused()
  await preview.locator('.tr-image-preview__close').focus()
  await page.keyboard.press('Enter')
  await expect(preview).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(component.locator('[data-file-type]')).toHaveCount(2)
  await page.keyboard.press('Space')
  await expect(preview.locator('.tr-image-preview__close')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})

for (const name of ['one.png', 'two.png']) {
  test('retains the identity of ' + name + ' when a same-source image fails', async ({ mount }) => {
    const component = await mount(AttachmentsIdentityFixture)
    await component.getByRole('button', { name: '预览 ' + name }).click()
    await component.getByRole('button', { name: 'Fail first' }).evaluate((button: HTMLButtonElement) => button.click())
    const preview = component.locator('.tr-image-preview')
    if (name === 'one.png') {
      await expect(preview).toHaveCount(0)
    } else {
      await expect(preview.locator('.tr-image-preview__image')).toHaveAttribute('alt', name)
    }
  })
}

test('preserves selection when a host assigns an ID and avoids other same-source attachments', async ({ mount }) => {
  const component = await mount(AttachmentsIdentityFixture)
  await component.getByRole('button', { name: '预览 one.png' }).click()
  const preview = component.locator('.tr-image-preview')
  await component.getByRole('button', { name: 'Assign ID' }).evaluate((button: HTMLButtonElement) => button.click())
  await expect(preview.locator('.tr-image-preview__image')).toHaveAttribute('alt', 'one.png')
  await component
    .getByRole('button', { name: 'Refresh', exact: true })
    .evaluate((button: HTMLButtonElement) => button.click())
  await expect(preview.locator('.tr-image-preview__image')).toHaveAttribute('alt', 'one.png')
  await component.getByRole('button', { name: 'Remove first' }).evaluate((button: HTMLButtonElement) => button.click())
  await expect(preview).toHaveCount(0)
})

test('closes a removed image without selecting an existing host-ID image sharing its source', async ({ mount }) => {
  const component = await mount(AttachmentsIdentityFixture)
  await component.getByRole('button', { name: '预览 one.png' }).click()
  await component.getByRole('button', { name: 'Remove first' }).evaluate((button: HTMLButtonElement) => button.click())
  await expect(component.locator('.tr-image-preview')).toHaveCount(0)
})

test('keeps a preview without an explicit ID across unrelated updates and refreshes', async ({ mount }) => {
  const component = await mount(AttachmentsRawImagesFixture, { props: { omitId: true } })
  await component.getByRole('button', { name: '预览 hosted.png' }).click()
  const preview = component.locator('.tr-image-preview')
  await expect(preview).toBeVisible()
  await component.getByRole('button', { name: 'Update other' }).evaluate((button: HTMLButtonElement) => button.click())
  await expect(preview).toBeVisible()
  await component
    .getByRole('button', { name: 'Refresh images' })
    .evaluate((button: HTMLButtonElement) => button.click())
  await expect(preview).toBeVisible()
  await expect(preview.locator('.tr-image-preview__image')).toHaveAttribute('alt', 'hosted.png')
})

test('closes the removed image after the parent refreshes an inline matcher during preview', async ({ mount }) => {
  const component = await mount(AttachmentsRawImagesFixture)
  await component.getByRole('button', { name: '预览 hosted.png' }).click()
  await expect(component.getByTestId('previewed')).toContainText('hosted.png')
  const dialog = component.getByRole('dialog', { name: '图片预览' })
  await expect(dialog.locator('.tr-image-preview__image')).toHaveAccessibleName('hosted.png')

  await component.getByRole('button', { name: 'Remove hosted' }).evaluate((button: HTMLButtonElement) => button.click())
  await expect(component.locator('[data-file-type]')).toHaveCount(1)
  await expect(dialog).toHaveCount(0)
})

for (const target of ['local', 'hosted'] as const) {
  test('closes the preview when the selected ' + target + ' image is replaced', async ({ mount }) => {
    const component = await mount(AttachmentsRawImagesFixture)
    const name = target === 'local' ? 'Display.png' : 'hosted.png'
    await component.getByRole('button', { name: '预览 ' + name }).click()
    const preview = component.locator('.tr-image-preview')
    await expect(preview).toBeVisible()
    const action = target === 'local' ? 'Replace image' : 'Replace hosted URL'
    await component.getByRole('button', { name: action }).evaluate((button: HTMLButtonElement) => button.click())
    await expect(preview).toHaveCount(0)
  })
}

test('tracks a navigated image and closes when the host removes it', async ({ mount }) => {
  const component = await mount(AttachmentsRawImagesFixture)
  await component.getByRole('button', { name: '预览 Display.png' }).click()
  const preview = component.locator('.tr-image-preview')
  await preview.locator('.tr-image-preview__nav--right').click()
  await expect(preview.locator('.tr-image-preview__image')).toHaveAttribute('alt', 'hosted.png')
  await component
    .getByRole('button', { name: 'Refresh images' })
    .evaluate((button: HTMLButtonElement) => button.click())
  await expect(preview).toBeVisible()
  await component.getByRole('button', { name: 'Remove hosted' }).evaluate((button: HTMLButtonElement) => button.click())
  await expect(preview).toHaveCount(0)
})

for (const variant of ['card', 'picture'] as const) {
  test('previews native images in explicit ' + variant + ' mode', async ({ mount }) => {
    const component = await mount(AttachmentsRawImagesFixture, { props: { variant } })
    if (variant === 'card') {
      const card = component.locator('[data-file-type]').filter({ hasText: 'Display.png' })
      await card.hover()
      await card.getByRole('button', { name: '预览', exact: true }).click()
    } else {
      await component.getByRole('button', { name: '预览 Display.png' }).click()
    }
    const previewImage = component.getByRole('img', { name: 'Display.png' }).nth(variant === 'card' ? 0 : 1)
    await expect(previewImage).toHaveAttribute('src', /^blob:/)
    await expect(previewImage).toHaveJSProperty('naturalWidth', 1)
  })
}

test('uses the same source for a native image thumbnail and keyboard-opened preview', async ({ mount, page }) => {
  const component = await mount(AttachmentsRawImagesFixture)
  const thumbnail = component.getByRole('img', { name: 'Display.png' })
  await expect(thumbnail).toHaveJSProperty('naturalWidth', 1)
  const source = await thumbnail.getAttribute('src')
  expect(source).toMatch(/^blob:/)

  await page.keyboard.press('Tab')
  await expect(component.getByRole('button', { name: '移除文件' }).first()).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(component.getByRole('button', { name: '预览 Display.png' })).toBeFocused()
  await page.keyboard.press('Space')
  const images = component.getByRole('img', { name: 'Display.png' })
  await expect(images).toHaveCount(3)
  await expect(images.nth(1)).toHaveAttribute('src', source!)
  await expect(images.nth(1)).toHaveJSProperty('naturalWidth', 1)
  await expect(component.getByTestId('previewed')).toHaveText(
    JSON.stringify(['local', 'Display.png', 123, 'image', 'success', true, null]),
  )
})

test('retains host image URLs and releases owned sources after replacement, removal and unmount', async ({
  mount,
  page,
}) => {
  const urls = await page.evaluateHandle(() => {
    const create = URL.createObjectURL.bind(URL)
    const revoke = URL.revokeObjectURL.bind(URL)
    const created: string[] = []
    const revoked: string[] = []
    URL.createObjectURL = (blob) => {
      const url = create(blob)
      created.push(url)
      return url
    }
    URL.revokeObjectURL = (url) => {
      revoked.push(url)
      revoke(url)
    }
    return { created, revoked }
  })
  const component = await mount(AttachmentsRawImagesFixture)
  const local = component.getByRole('img', { name: 'Display.png' })
  const hosted = component.getByRole('img', { name: 'hosted.png' })
  const state = () => urls.evaluate(({ created, revoked }) => ({ created, revoked }))

  await expect(local).toHaveAttribute('src', /^blob:/)
  await expect(hosted).toHaveAttribute('src', /^blob:/)
  const localUrl = (await local.getAttribute('src'))!
  const hostedUrl = (await hosted.getAttribute('src'))!
  expect(await state()).toEqual({ created: [hostedUrl, localUrl], revoked: [] })

  await component.getByRole('button', { name: 'Refresh images' }).click()
  await expect(local).toHaveAttribute('src', localUrl)
  await expect(hosted).toHaveAttribute('src', hostedUrl)
  expect(await state()).toEqual({ created: [hostedUrl, localUrl], revoked: [] })

  await component.getByRole('button', { name: 'Replace image' }).click()
  await expect(local).not.toHaveAttribute('src', localUrl)
  const replacementUrl = (await local.getAttribute('src'))!
  expect(await state()).toEqual({ created: [hostedUrl, localUrl, replacementUrl], revoked: [localUrl] })

  await component.getByRole('button', { name: '移除文件' }).first().click()
  await expect(local).toHaveCount(0)
  await expect.poll(state).toEqual({
    created: [hostedUrl, localUrl, replacementUrl],
    revoked: [localUrl, replacementUrl],
  })
  await component.getByRole('button', { name: 'Replace image' }).click()
  await component.unmount()
  expect(await state()).toEqual({ created: [hostedUrl, localUrl, replacementUrl], revoked: [localUrl, replacementUrl] })

  const fresh = await mount(AttachmentsRawImagesFixture)
  const freshLocal = fresh.getByRole('img', { name: 'Display.png' })
  await expect(freshLocal).toHaveAttribute('src', /^blob:/)
  const freshLocalUrl = (await freshLocal.getAttribute('src'))!
  await fresh.unmount()
  expect((await state()).revoked).toEqual([localUrl, replacementUrl, freshLocalUrl])
})

test('tabs to and activates remove, retry and download without hovering', async ({ mount, page }) => {
  const component = await mount(AttachmentsFixture)
  const report = component.locator('[data-file-type]').filter({ hasText: 'report.pdf' })
  const notes = component.locator('[data-file-type]').filter({ hasText: 'notes.txt' })
  const remove = report.getByRole('button', { name: '移除文件' })
  await page.keyboard.press('Tab')
  await expect(remove).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(report.getByRole('button', { name: '重试' })).toBeFocused()
  await page.keyboard.press('Space')
  await page.keyboard.press('Tab')
  await expect(notes.getByRole('button', { name: '移除文件' })).toBeFocused()
  await page.keyboard.press('Tab')
  const download = notes.getByRole('link', { name: '下载' })
  await expect(download).toBeFocused()
  await expect(download).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await expect(component.getByTestId('calls')).toHaveText(
    JSON.stringify([
      failed,
      ['download', true, 'click', 'notes', 'success'],
      ['remove', 'notes'],
      ['update:items', ['report']],
    ]),
  )
})

test('tabs directly to custom and preview actions when removal is disabled', async ({ mount, page }) => {
  const component = await mount(AttachmentsBehaviorFixture, {
    props: { variant: 'card', customActions: true, disabled: true, preventPreview: true },
  })
  const first = component.locator('[data-file-type]').filter({ hasText: 'first.png' })
  await expect(first.getByRole('button', { name: '移除文件' })).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(first.getByRole('button', { name: 'Copy file' })).toBeFocused()
  await page.keyboard.press('Space')
  await page.keyboard.press('Tab')
  await expect(first.getByRole('button', { name: 'Preview file' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(component.getByTestId('calls')).toHaveText(
    JSON.stringify([
      ['handler', 'first', 'success'],
      ['action', 'copy', 'Copy file', 'first', 'success', true],
      ['preview', true, 'click', 'first', 'success'],
    ]),
  )
})

for (const url of [undefined, '/host-file.txt']) {
  test(`skips download after synchronous unmount and preserves the link contract (url: ${url})`, async ({
    mount,
    page,
  }) => {
    const component = await mount(AttachmentsLifecycleFixture, { props: { url } })
    const downloads: string[] = []
    page.on('download', (download) => downloads.push(download.suggestedFilename()))
    const initialUrl = page.url()
    await component.locator('[data-file-type]').filter({ hasText: 'custom.txt' }).hover()
    const result = await component
      .getByRole('link', { name: '下载' })
      .first()
      .evaluate((link) => {
        const created: (Blob | MediaSource)[] = []
        const frames: FrameRequestCallback[] = []
        const create = URL.createObjectURL
        const frame = window.requestAnimationFrame
        URL.createObjectURL = (blob) => {
          created.push(blob)
          return 'blob:unexpected'
        }
        window.requestAnimationFrame = (callback) => {
          frames.push(callback)
          return 1
        }
        try {
          const event = new MouseEvent('click', { bubbles: true, cancelable: true })
          link.dispatchEvent(event)
          return { prevented: event.defaultPrevented, created: created.length, frames: frames.length }
        } finally {
          URL.createObjectURL = create
          window.requestAnimationFrame = frame
        }
      })
    expect(result).toEqual({ prevented: !url, created: 0, frames: 0 })
    await expect(component.getByRole('link', { name: '下载' })).toHaveCount(0)
    await page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
    expect(page.url()).toBe(initialUrl)
    expect(downloads).toEqual([])
    await expect(page.locator('a[download]')).toHaveCount(0)
  })
}

test('preserves cross-realm File references and declared fields in Vue callbacks', async ({ mount }) => {
  const component = await mount(AttachmentsLifecycleFixture, {
    props: { url: '/host-file.txt', crossRealm: true },
  })
  const local = component.locator('[data-file-type]').filter({ hasText: 'custom.txt' })
  await local.hover()
  await local.getByRole('link', { name: '下载' }).click()
  const file = {
    id: 'local',
    name: 'custom.txt',
    status: 'success',
    message: 'host message',
    fileType: 'pdf',
    size: 42,
    url: '/host-file.txt',
  }
  await expect(component.getByTestId('calls')).toHaveText(JSON.stringify([['download', true, false, file]]))
  await component.locator('[data-file-type]').filter({ hasText: 'remote.txt' }).hover()
  await component
    .locator('[data-file-type]')
    .filter({ hasText: 'remote.txt' })
    .getByRole('button', { name: '移除文件' })
    .click()
  await local.hover()
  await local.getByRole('button', { name: '移除文件' }).click()
  await expect(component.getByTestId('calls')).toContainText(JSON.stringify(['remaining', true, false, file]))
  await expect(component.getByTestId('calls')).toContainText(JSON.stringify(['remove', true, false, file]))
})

for (const { writeback, cancelPreview } of [
  { writeback: 'none', cancelPreview: false },
  { writeback: 'same-id', cancelPreview: false },
  { writeback: 'different-id', cancelPreview: false },
  { writeback: 'clear', cancelPreview: false },
  { writeback: 'clear', cancelPreview: true },
] as const) {
  test(`keeps the Vue preview event after a synchronous ${writeback} replacement (cancel: ${cancelPreview})`, async ({
    mount,
  }) => {
    const component = await mount(AttachmentsPreviewSnapshotFixture, { props: { writeback, cancelPreview } })
    const cards = component.getByTestId('attachment-host').locator('[data-file-type]')
    const card = cards.filter({ hasText: 'original.png' })

    await card.hover()
    await card.getByRole('button', { name: 'Preview file' }).click()

    await expect(component.getByTestId('calls')).toHaveText(
      JSON.stringify([
        ['handler', 'Preview file', 'image', 'original.png'],
        ['preview', 'image', 'original.png', cancelPreview],
      ]),
    )
    if (writeback === 'clear') await expect(cards).toHaveCount(0)
    else if (writeback === 'none') await expect(cards).toContainText(['original.png', 'next.png'])
    else await expect(cards).toHaveText(/replacement.png/)

    const dialog = component.getByRole('dialog', { name: '图片预览' })
    if (cancelPreview) {
      await expect(dialog).toHaveCount(0)
    } else {
      await expect(dialog).toBeVisible()
      const mainImage = dialog.locator('.tr-image-preview__image')
      await expect(mainImage).toHaveAttribute('alt', 'original.png')
      await expect(dialog.getByRole('img', { name: 'replacement.png', exact: true })).toHaveCount(0)
      await dialog.getByRole('button', { name: '下一张' }).click()
      await expect(mainImage).toHaveAttribute('alt', 'next.png')
    }
  })
}

for (const clearFrom of ['handler', 'listener'] as const) {
  test('keeps the preview snapshot when a parent clears its ref from the ' + clearFrom, async ({ mount }) => {
    const component = await mount(AttachmentsPreviewWritebackFixture, { props: { clearFrom } })
    const cards = component.locator('[data-file-type]')
    const first = cards.filter({ hasText: 'first.png' })
    await first.hover()
    await first.getByRole('button', { name: 'Preview file' }).click()

    await expect(cards).toHaveCount(0)
    const dialog = component.getByRole('dialog', { name: '图片预览' })
    await expect(dialog).toBeVisible()
    const mainImage = dialog.locator('.tr-image-preview__image')
    await expect(mainImage).toHaveAccessibleName('first.png')
    await dialog.getByRole('button', { name: '下一张' }).click()
    await expect(mainImage).toHaveAccessibleName('second.png')
  })
}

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
  await expect(component.getByTestId('callback-files')).not.toContainText('hostMetadata')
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
  await expect(component.getByTestId('callback-files')).not.toContainText('hostMetadata')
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

test('AT-02 restores a removal rejected by the host without emitting another update', async ({ mount }) => {
  const component = await mount(AttachmentsFixture, { props: { rejectRemoval: true } })
  const cards = component.locator('[data-file-type]')
  const report = cards.filter({ hasText: 'report.pdf' })
  const calls = component.getByTestId('calls')

  await report.hover()
  await report.getByRole('button', { name: '移除文件' }).click()

  await expect(cards).toHaveCount(2)
  await expect(report).toBeVisible()
  await expect(calls).toHaveText(
    JSON.stringify([
      ['remove', 'report'],
      ['update:items', ['notes']],
    ]),
  )
})

test('AT-03 keeps a 320px host stable while the last card and its retry scroll into reach', async ({ mount, page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const component = await mount(AttachmentsFixture, { props: { narrow: true } })
  const host = component.getByTestId('attachment-host')
  const list = host.locator('[data-file-type]').first().locator('..')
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
  const preview = component.getByRole('img', { name: 'first.png', exact: true }).last().locator('../../../..')
  await expect(preview).toBeVisible()
  const previewImages = preview.getByRole('img', { name: /png$/ })
  const image = previewImages.first()
  await expect(previewImages.first()).toHaveAttribute('alt', 'second.png')
  await expect(previewImages).toHaveCount(3)
  await expect(previewImages.nth(1)).toHaveAttribute('alt', 'first.png')
  await expect(previewImages.nth(2)).toHaveAttribute('alt', 'second.png')
  await expect(component.getByRole('img', { name: 'uploading.png', exact: true })).toHaveCount(0)
  await expect(component.getByRole('img', { name: 'failed.png', exact: true })).toHaveCount(0)
  const firstThumbnail = previewImages.nth(1)
  const secondThumbnail = previewImages.nth(2)
  const firstSource = await firstThumbnail.getAttribute('src')
  const secondSource = await secondThumbnail.getAttribute('src')
  if (!firstSource || !secondSource) throw new Error('Expected distinct image sources')
  expect(firstSource).not.toBe(secondSource)
  const previous = preview.getByRole('button', { includeHidden: true }).nth(1)
  const next = preview.getByRole('button', { includeHidden: true }).nth(2)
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
  await firstThumbnail.locator('..').click()
  await expect(image).toHaveAttribute('alt', 'first.png')
  await expect(image).toHaveAttribute('src', firstSource)
  await expect(previous).toBeDisabled()
  await secondThumbnail.locator('..').click()
  await expect(image).toHaveAttribute('alt', 'second.png')
  await expect(image).toHaveAttribute('src', secondSource)
  await expect(next).toBeDisabled()
  await expect(component.getByTestId('calls')).toHaveText(
    JSON.stringify([['preview', true, 'click', 'second', 'success']]),
  )
  await preview.getByRole('button', { includeHidden: true }).first().click()
  await expect(previewImages).toHaveCount(0)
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
  await expect(component.getByRole('img', { name: /.png$/ })).toHaveCount(4)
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
        await component.unmount()
        expect(await urls.evaluate(({ created, revoked }) => created.filter((url) => !revoked.includes(url)))).toEqual(
          [],
        )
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
  const images = page.getByRole('img', { name: 'first.png', exact: true })
  await expect(images).toHaveCount(3)
  const image = images.nth(1)
  await expect(image).toBeVisible()
  await expect(image).toHaveJSProperty('naturalWidth', 1)
  await component.unmount()
  await expect(images).toHaveCount(0)
})

for (const variant of ['card', 'picture', 'auto'] as const) {
  test('renders the ' + variant + ' variant as the list changes between images and mixed files', async ({ mount }) => {
    const component = await mount(AttachmentsBehaviorFixture, { props: { variant } })
    const host = component.getByTestId('attachment-host')

    for (const [index, name] of ['first.png', 'second.png', 'uploading.png', 'failed.png'].entries()) {
      const card = host.locator('[data-file-type]').nth(index)
      await expect(card.getByRole('img', { name, exact: true })).toHaveCount(variant === 'card' ? 0 : 1)
      await expect(card.getByText(name, { exact: true })).toHaveCount(variant === 'card' ? 1 : 0)
    }
    await component.getByRole('button', { name: 'Toggle text file' }).click()
    await expect(host.locator('[data-file-type]')).toHaveCount(5)
    for (const [index, name] of ['first.png', 'second.png', 'uploading.png', 'failed.png'].entries()) {
      const card = host.locator('[data-file-type]').nth(index)
      await expect(card.getByRole('img', { name, exact: true })).toHaveCount(variant === 'picture' ? 1 : 0)
      await expect(card.getByText(name, { exact: true })).toHaveCount(variant === 'picture' ? 0 : 1)
    }
    const notes = host.locator('[data-file-type]').last()
    await expect(notes.getByRole('img', { name: 'notes.txt', exact: true })).toHaveCount(variant === 'picture' ? 1 : 0)
    await expect(notes.getByText('notes.txt', { exact: true })).toHaveCount(variant === 'picture' ? 0 : 1)
    await component.getByRole('button', { name: 'Toggle text file' }).click()
    await expect(host.locator('[data-file-type]')).toHaveCount(4)
    for (const [index, name] of ['first.png', 'second.png', 'uploading.png', 'failed.png'].entries()) {
      const card = host.locator('[data-file-type]').nth(index)
      await expect(card.getByRole('img', { name, exact: true })).toHaveCount(variant === 'card' ? 0 : 1)
      await expect(card.getByText(name, { exact: true })).toHaveCount(variant === 'card' ? 1 : 0)
    }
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
  await expect(uploading.getByRole('button', { name: '预览', exact: true })).toBeVisible()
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
  await expect(component.getByRole('img', { name: 'first.png', exact: true })).toHaveCount(1)
  await cards.filter({ has: page.getByRole('img', { name: 'failed.png', exact: true }) }).click()
  await expect(component.getByTestId('calls')).toHaveText(
    JSON.stringify([
      ['preview', true, 'click', 'uploading', 'uploading'],
      ['preview', true, 'click', 'failed', 'error'],
    ]),
  )
  await expect(component.getByRole('img', { name: 'first.png', exact: true })).toHaveCount(1)
})
