import type { Page } from '@playwright/test'
import { dispatchCompositionEvent, pressComposingKey } from '../helpers/ime'
import { expect, openScenario, test } from './helpers/harness'

function sender(page: Page, instance: 'A' | 'B') {
  const region = page.getByRole('region', { name: 'Sender ' + instance })
  return { region, editor: region.locator('[contenteditable="true"]') }
}

async function receipts(page: Page, includeInput = false) {
  const events: { instance: string; event: string; args: unknown[] }[] = JSON.parse(
    (await page.getByTestId('sender-events').textContent()) ?? '[]',
  )
  return includeInput ? events : events.filter(({ event }) => event !== 'input')
}

const submit = (instance: string, text: string, data: unknown = null) => ({
  instance,
  event: 'submit',
  args: [text, data],
})

test('SE-01 submits Chinese only after composition ends', async ({ page }) => {
  await openScenario(page, 'sender')
  const { editor } = sender(page, 'A')
  await editor.focus()
  await dispatchCompositionEvent(editor, 'compositionstart', '你好')
  await page.keyboard.insertText('你好')
  await pressComposingKey(editor, 'Enter')
  await expect(editor).toHaveText('你好')
  await expect.poll(() => receipts(page)).toEqual([])
  await dispatchCompositionEvent(editor, 'compositionend', '你好')
  await expect.poll(() => receipts(page)).toEqual([])
  await expect(editor).toHaveText('你好')
  await editor.press('Enter')
  await expect.poll(() => receipts(page)).toEqual([submit('A', '你好')])
})

test('SE-02 preserves draft until the host ends loading', async ({ page }) => {
  await openScenario(page, 'sender')
  const { region, editor } = sender(page, 'A')
  await editor.fill('草稿')
  await page.getByRole('button', { name: 'Load A' }).click()
  await region.getByRole('button', { name: 'Cancel request A' }).click()
  await expect(region.getByTestId('inline-state')).toHaveText('true|true')
  await expect(editor).toHaveText('草稿')
  await page.getByRole('button', { name: 'Finish loading A' }).click()
  await region.getByRole('button', { name: 'Submit A' }).click()
  await expect.poll(() => receipts(page)).toEqual([{ instance: 'A', event: 'cancel', args: [] }, submit('A', '草稿')])
})

test('SE-03 submits and removes attachment payloads independently', async ({ page }) => {
  await openScenario(page, 'sender')
  const a = sender(page, 'A')
  const b = sender(page, 'B')
  await page.getByRole('button', { name: 'Attach to A' }).click()
  await expect(a.region.getByTestId('inline-state')).toHaveText('true|false')
  await expect(b.editor).toBeEmpty()
  await a.region.getByRole('button', { name: 'Submit A' }).click()
  const attachment = {
    instance: 'A',
    event: 'submit',
    args: [
      '',
      null,
      { externalPayloads: [{ source: 'attachments', payload: [expect.objectContaining({ id: 'sender-note' })] }] },
    ],
  }
  await expect.poll(() => receipts(page)).toEqual([attachment])
  await b.editor.fill('正文')
  await b.editor.press('Enter')
  await a.region.getByRole('button', { name: '移除文件' }).click()
  await expect(page.getByTestId('attachments')).toHaveText('[]')
  await expect(a.region.getByTestId('inline-state')).toHaveText('false|false')
  await a.editor.press('Enter')
  await a.editor.fill('附件已移除')
  await a.editor.press('Enter')
  await expect.poll(() => receipts(page)).toEqual([attachment, submit('B', '正文'), submit('A', '附件已移除')])
})

test('SE-04 removes an open popup and reads the latest draft on remount', async ({ page }) => {
  await openScenario(page, 'sender', { params: { structured: 'mention' } })
  const a = sender(page, 'A')
  const b = sender(page, 'B')
  const log = page.getByTestId('sender-events')
  await b.editor.fill('B 草稿')
  await a.editor.fill('A 草稿')
  await a.editor.press('End')
  await page.keyboard.type(' @')
  await expect(page.getByText('Ada', { exact: true })).toBeVisible()
  const history = await log.innerText()
  await page.getByRole('button', { name: 'Unmount A' }).click()
  await expect(page.getByText('Ada', { exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await b.editor.press('ArrowDown')
  await b.editor.press('Enter')
  await expect.poll(() => receipts(page)).toEqual([submit('B', 'B 草稿')])
  expect(JSON.parse(await log.innerText()).slice(0, -1)).toEqual(JSON.parse(history))
  await page.getByRole('button', { name: 'Set A draft' }).click()
  await page.getByRole('button', { name: 'Mount A' }).click()
  await expect(a.editor).toHaveText('最新草稿')
  await a.editor.press('Enter')
  await expect
    .poll(() => receipts(page))
    .toEqual([submit('B', 'B 草稿'), submit('A', '最新草稿', [{ type: 'text', content: '最新草稿' }])])
})

test('SE-05 runs slot commands and submits a selected mention', async ({ page }) => {
  await openScenario(page, 'sender', { params: { structured: 'mention' } })
  const { region, editor } = sender(page, 'A')
  const b = sender(page, 'B').editor
  await b.fill('独立草稿')
  await expect(region.getByTestId('inline-state')).toHaveText('false|false')
  await region.getByRole('button', { name: 'Insert A' }).click()
  await expect(editor).toHaveText('插入')
  await page.getByRole('button', { name: 'Use multiple' }).click()
  await expect(region.getByTestId('footer-state')).toHaveText('true')
  await region.getByRole('button', { name: 'Replace A' }).click()
  await expect(editor).toHaveText('替换')
  await region.getByRole('button', { name: 'Focus A' }).click()
  await expect(editor).toBeFocused()
  await editor.press('End')
  await page.keyboard.type(' @')
  await page.getByText('Ada', { exact: true }).click()
  await region.getByRole('button', { name: 'Submit A' }).click()
  await expect
    .poll(() => receipts(page))
    .toEqual([
      submit('A', '替换 @Ada', [
        { type: 'text', content: '替换 ' },
        { type: 'mention', content: 'Ada', value: 'engineer' },
        { type: 'text', content: ' ' },
      ]),
    ])
  await expect(b).toHaveText('独立草稿')
})

test('SE-05 submits the selected template value in node order', async ({ page }) => {
  await openScenario(page, 'sender', { params: { structured: 'template' } })
  await page.getByRole('button', { name: 'Apply template' }).click()
  await page.getByText('Choose model', { exact: true }).click()
  await page.getByText('Fast model', { exact: true }).click()
  await page.getByRole('button', { name: 'Submit A' }).click()
  await expect
    .poll(() => receipts(page))
    .toEqual([
      submit('A', 'Use notes with fast', [
        { type: 'text', content: 'Use ' },
        { type: 'block', content: 'notes' },
        { type: 'text', content: ' with ' },
        { type: 'select', content: 'fast' },
      ]),
    ])
})

test('SE-06 applies an external draft silently after composition and submits it once', async ({ page }) => {
  await openScenario(page, 'sender')
  const { editor } = sender(page, 'A')
  const second = sender(page, 'B').editor
  await second.fill('独立草稿')
  await editor.focus()
  await dispatchCompositionEvent(editor, 'compositionstart', '')
  await page.getByRole('button', { name: 'Set A draft' }).dispatchEvent('click')
  await pressComposingKey(editor, 'Enter')
  await expect(editor).toBeEmpty()
  await expect.poll(() => receipts(page, true)).toEqual([])
  await dispatchCompositionEvent(editor, 'compositionend', '')
  await expect(editor).toHaveText('最新草稿')
  await editor.press('Enter')
  await expect.poll(() => receipts(page, true)).toEqual([submit('A', '最新草稿')])
  await expect(second).toHaveText('独立草稿')
})

test('SE-07 preserves plain text and blank paragraphs across a mode switch', async ({ page }) => {
  await openScenario(page, 'sender')
  const { editor } = sender(page, 'A')
  const paste = () =>
    editor.evaluate((element) => {
      const clipboardData = new DataTransfer()
      clipboardData.setData('text/plain', '\r\nfirst\r\n\rsecond\n')
      clipboardData.setData('text/html', '<p>ignored HTML</p>')
      element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
    })

  await page.getByRole('button', { name: 'Use multiple' }).click()
  await editor.focus()
  await paste()
  await expect(editor.locator(':scope > p')).toHaveText(['', 'first', '', 'second', ''])
  await page.getByRole('button', { name: 'Use single' }).click()
  await editor.press('Enter')
  const multiline = '\nfirst\n\nsecond\n'
  const single = ' first  second '
  await editor.press('ControlOrMeta+A')
  await paste()
  await editor.press('Enter')
  await expect
    .poll(() => receipts(page, true))
    .toEqual([
      { instance: 'A', event: 'input', args: [multiline] },
      submit('A', multiline),
      { instance: 'A', event: 'input', args: [single] },
      submit('A', single),
    ])
})
