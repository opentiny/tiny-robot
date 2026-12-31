import type { Page } from '@playwright/test'
import { expect, openScenario, test } from './helpers/harness'

function editor(page: Page, instance: 'A' | 'B') {
  return page
    .getByRole('region', { name: 'Sender ' + instance })
    .locator('[contenteditable="true"]')
    .first()
}

async function submissions(page: Page) {
  const events: { instance: string; event: string; args: unknown[] }[] = JSON.parse(
    await page.getByTestId('sender-events').innerText(),
  )
  return events.filter(({ event }) => event === 'submit')
}

test('structured nodes submit selected values and mentions in document order', async ({ page }) => {
  await openScenario(page, 'sender', { params: { structured: 'mixed' } })
  await page.getByRole('button', { name: 'Apply template' }).click()
  const first = editor(page, 'A')
  await page.getByRole('button', { name: 'Focus template A' }).click()
  await expect(first).toBeFocused()
  for (let index = 0; index < 5; index++) await first.press('Backspace')
  await page.keyboard.insertText('brief')
  await page.getByText('Choose model', { exact: true }).click()
  await expect(page.getByText('Fast model', { exact: true })).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await first.focus()
  await first.press('Control+End')
  await page.keyboard.type('—@')
  await expect(page.getByText('Ada', { exact: true })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect.poll(() => submissions(page)).toEqual([])
  await page.keyboard.press('Enter')
  await expect
    .poll(() => submissions(page))
    .toEqual([
      {
        instance: 'A',
        event: 'submit',
        args: [
          'Use brief with fast—@Ada ',
          [
            { type: 'text', content: 'Use ' },
            { type: 'block', content: 'brief' },
            { type: 'text', content: ' with ' },
            { type: 'select', content: 'fast' },
            { type: 'text', content: '—' },
            { type: 'mention', content: 'Ada', value: 'engineer' },
            { type: 'text', content: ' ' },
          ],
        ],
      },
    ])
})

test('unmounting an open mention popup leaves another editor usable', async ({ page }) => {
  await openScenario(page, 'sender', { params: { structured: 'mention' } })
  const first = editor(page, 'A')
  const second = editor(page, 'B')
  await second.fill('独立草稿')
  await first.fill('@')
  await expect(page.getByText('Ada', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Unmount A' }).click()
  await expect(page.getByText('Ada', { exact: true })).toHaveCount(0)
  await second.press('Enter')
  await expect
    .poll(async () => (await submissions(page)).map(({ instance, args }) => [instance, args[0]]))
    .toEqual([['B', '独立草稿']])
})

test('suggestion selection takes precedence over submission', async ({ page }) => {
  await openScenario(page, 'sender', { params: { structured: 'suggestion' } })
  const first = editor(page, 'A')
  await first.pressSequentially('J')
  await expect(page.getByText('Java', { exact: true })).toBeVisible()
  await first.press('Enter')
  await expect(first).toHaveText('Java')
  await expect.poll(() => submissions(page)).toEqual([])
  await first.press('Enter')
  await expect
    .poll(async () => (await submissions(page)).map(({ instance, args }) => [instance, args[0]]))
    .toEqual([['A', 'Java']])
})

for (const theme of ['light', 'dark'] as const) {
  test('mention popup stays visible in a narrow ' + theme + ' viewport', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 640 })
    await openScenario(page, 'sender', { theme, params: { structured: 'mention' } })
    await editor(page, 'A').fill('@')
    const popup = page.getByTestId('sender-mention-popup')
    await expect(popup.getByText('Ada', { exact: true })).toBeVisible()
    await expect
      .poll(async () => {
        const box = await popup.boundingBox()
        return !!box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 640
      })
      .toBe(true)
    await page.screenshot({ path: testInfo.outputPath('sender-mention-' + theme + '.png') })
    await page.keyboard.press('Escape')
    await expect(popup).toBeHidden()
    await expect.poll(() => submissions(page)).toEqual([])
  })
}
