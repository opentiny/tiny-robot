import type { Locator, Page } from '@playwright/test'
import { expect, openScenario, test } from './helpers/harness'

const started = (owner = 1) => [owner, 'dragging', true, 'dropzone']
const ended = (owner = 1) => [owner, 'dragging', false, null]
const accepted = (owner = 1) => [owner, 'drop', ['ok.txt']]

function transferFiles(page: Page, files: { name: string; content: string; type: string }[]) {
  return page.evaluateHandle((fixtures) => {
    const transfer = new DataTransfer()
    for (const { name, content, type } of fixtures) {
      transfer.items.add(new File([content], name, { type }))
    }
    return transfer
  }, files)
}

const ok = { name: 'ok.txt', content: '1234', type: 'text/plain' }
const bad = { name: 'bad.png', content: '1234', type: 'image/png' }

function expectCalls(page: Page, calls: unknown[][]) {
  return expect(page.getByTestId('drop-calls')).toHaveText(JSON.stringify(calls))
}

async function expectTargetGeometry(overlay: Locator, target: Locator) {
  if (!(await target.boundingBox())) throw new Error('Expected a measurable drop target')
  await expect(overlay).toBeVisible()
  // The legacy overlay uses the target size for its content box and adds 40px of padding on each side.
  await expect
    .poll(async () => {
      const rect = await target.boundingBox()
      const box = await overlay.boundingBox()
      if (!rect || !box) return null
      return {
        x: box.x - rect.x,
        y: box.y - rect.y,
        width: box.width - rect.width,
        height: box.height - rect.height,
      }
    })
    .toEqual({ x: 0, y: 0, width: 80, height: 80 })
}

test('DO-01 follows a nested target on scroll, switches targets, and removes the old overlay', async ({ page }) => {
  await openScenario(page, 'drag-overlay', { theme: 'light' })
  const zone = page.getByTestId('dropzone')
  const alternate = page.getByTestId('alternate-target')
  const overlay = page.getByTestId('drop-overlay')
  const scroll = page.getByTestId('drop-scroll-host')
  const dataTransfer = await transferFiles(page, [ok])

  await zone.dispatchEvent('dragenter', { dataTransfer })
  await expectTargetGeometry(overlay, zone)
  const host = await scroll.boundingBox()
  if (!host) throw new Error('Expected a measurable scroll host')
  await scroll.hover()
  await page.mouse.wheel(0, 72)
  await expect.poll(async () => (await zone.boundingBox())?.y ?? Infinity).toBeLessThan(host.y)
  await expectTargetGeometry(overlay, zone)

  await page.getByRole('button', { name: 'Switch overlay target' }).click()
  await expectTargetGeometry(overlay, alternate)
  await page.getByRole('button', { name: 'Remove alternate target' }).click()
  await expect(alternate).toHaveCount(0)
  await expect(overlay).toBeHidden()
  await expectCalls(page, [started()])

  await page.getByRole('button', { name: 'Unmount dropzone' }).click()
  await expect(zone).toHaveCount(0)
  await expect(overlay).toHaveCount(0)
  await page.getByRole('button', { name: 'Mount next dropzone' }).click()
  await zone.dispatchEvent('dragenter', { dataTransfer })
  await expect(overlay).toHaveCount(1)
  await expect(overlay).toHaveText('Drop files in zone 2')
  await expectTargetGeometry(overlay, zone)
  await expectCalls(page, [started(), ended(), started(2)])
})

test('DO-03 follows target data-state changes without resize or scroll', async ({ page }) => {
  await openScenario(page, 'drag-overlay', { theme: 'light' })
  await page.addStyleTag({
    content: '[data-testid="dropzone"][data-state="expanded"] { transform: translateX(70px); }',
  })
  const zone = page.getByTestId('dropzone')
  const overlay = page.getByTestId('drop-overlay')
  await zone.dispatchEvent('dragenter', { dataTransfer: await transferFiles(page, [ok]) })
  await expectTargetGeometry(overlay, zone)
  const original = await zone.boundingBox()
  if (!original) throw new Error('Expected a measurable drop target')

  await zone.evaluate((element) => element.setAttribute('data-state', 'expanded'))
  await expect.poll(() => zone.boundingBox()).toEqual({ ...original, x: original.x + 70 })
  await expectTargetGeometry(overlay, zone)

  await zone.evaluate((element) => element.removeAttribute('data-state'))
  await expect.poll(() => zone.boundingBox()).toEqual(original)
  await expectTargetGeometry(overlay, zone)
})

test('DZ-01 reports one nested drag start and ends before rejecting and accepting files', async ({ page }) => {
  await openScenario(page, 'drag-overlay', { theme: 'light' })
  const zone = page.getByTestId('dropzone')
  const child = zone.getByTestId('drop-child')
  const overlay = page.getByTestId('drop-overlay')
  const dataTransfer = await transferFiles(page, [ok, bad])

  await zone.dispatchEvent('dragenter', { dataTransfer })
  await child.dispatchEvent('dragenter', { dataTransfer })
  await child.dispatchEvent('dragleave', { dataTransfer })
  await expect(overlay).toBeVisible()
  await expectCalls(page, [started()])

  await zone.dispatchEvent('drop', { dataTransfer })
  await expectCalls(page, [started(), ended(), [1, 'error', 'file-type-not-allowed', ['bad.png']], accepted()])
  await expect(overlay).toBeHidden()
})

test('DO-02 inherits global overlay tokens through nested theme scopes', async ({ page }) => {
  await openScenario(page, 'drag-overlay', { theme: 'light' })
  await page.addStyleTag({
    content: `:root {
      --tr-drag-overlay-bg-color: rgb(120, 30, 60);
      --tr-drag-overlay-content-padding: 56px;
      --tr-drag-overlay-content-padding-fullscreen: 70px 90px;
    }`,
  })
  const zone = page.getByTestId('dropzone')
  const overlay = page.getByTestId('drop-overlay')
  const scope = page.getByRole('region', { name: 'File drag and drop' })
  await zone.dispatchEvent('dragenter', { dataTransfer: await transferFiles(page, [ok]) })
  for (const mode of ['dark', 'light']) {
    await scope.evaluate((element, value) => {
      element.setAttribute('data-tr-theme', 'custom')
      element.setAttribute('data-tr-color-mode', value)
    }, mode)
    await expect(overlay).toHaveCSS('background-color', 'rgb(120, 30, 60)')
    await expect(overlay).toHaveCSS('padding', '56px')
    await expect(overlay).toHaveCSS('--tr-drag-overlay-content-padding-fullscreen', '70px 90px')
  }
  await scope.evaluate((element) => element.style.setProperty('--tr-drag-overlay-bg-color', 'rgb(30, 60, 120)'))
  await expect(overlay).toHaveCSS('background-color', 'rgb(30, 60, 120)')
})

test('DZ-02 rejects the entire over-limit batch', async ({ page }) => {
  await openScenario(page, 'drag-overlay', { theme: 'light' })
  const zone = page.getByTestId('dropzone')
  const overlay = page.getByTestId('drop-overlay')
  const files = [ok, ...['two.txt', 'three.txt', 'four.txt'].map((name) => ({ ...ok, name }))]
  const dataTransfer = await transferFiles(page, files)

  await zone.dispatchEvent('dragenter', { dataTransfer })
  await expect(overlay).toBeVisible()
  await zone.dispatchEvent('drop', { dataTransfer })
  await expectCalls(page, [started(), ended(), [1, 'error', 'file-count-exceeded', files.map(({ name }) => name)]])
  await expect(overlay).toBeHidden()
})

test('DZ-02 an initially disabled target ignores drag and drop', async ({ page }) => {
  await openScenario(page, 'drag-overlay', { theme: 'light', params: { disabled: 'true' } })
  const zone = page.getByTestId('dropzone')
  const dataTransfer = await transferFiles(page, [ok])

  await expect(page.getByRole('button', { name: 'Disable dropzone' })).toHaveAttribute('aria-pressed', 'true')
  await zone.dispatchEvent('dragenter', { dataTransfer })
  await zone.dispatchEvent('dragover', { dataTransfer })
  await zone.dispatchEvent('drop', { dataTransfer })
  await expectCalls(page, [])
  await expect(page.getByTestId('drop-overlay')).toBeHidden()
})

test('DZ-03 finishes an active drag on disable, resumes once, and detaches the old target', async ({ page }) => {
  await openScenario(page, 'drag-overlay', { theme: 'light' })
  const zone = page.getByTestId('dropzone')
  const original = await zone.elementHandle()
  const overlay = page.getByTestId('drop-overlay')
  const disable = page.getByRole('button', { name: 'Disable dropzone' })
  const dataTransfer = await transferFiles(page, [ok])

  await zone.dispatchEvent('dragenter', { dataTransfer })
  await expect(overlay).toBeVisible()
  await disable.click()
  await expect(disable).toHaveAttribute('aria-pressed', 'true')
  await expect(overlay).toBeHidden()
  await zone.dispatchEvent('dragenter', { dataTransfer })
  await zone.dispatchEvent('drop', { dataTransfer })
  await expectCalls(page, [started(), ended()])

  await disable.click()
  await expect(disable).toHaveAttribute('aria-pressed', 'false')
  await zone.dispatchEvent('dragenter', { dataTransfer })
  await expect(overlay).toBeVisible()
  await zone.dispatchEvent('drop', { dataTransfer })
  const calls = [started(), ended(), started(), ended(), accepted()]
  await expectCalls(page, calls)
  await expect(overlay).toBeHidden()

  await zone.dispatchEvent('dragenter', { dataTransfer })
  await expect(overlay).toBeVisible()
  await page.getByRole('button', { name: 'Unmount dropzone' }).click()
  await expect(zone).toHaveCount(0)
  await expect(overlay).toHaveCount(0)
  await original.dispatchEvent('dragenter', { dataTransfer })
  await original.dispatchEvent('drop', { dataTransfer })
  await expectCalls(page, [...calls, started(), ended()])
})
