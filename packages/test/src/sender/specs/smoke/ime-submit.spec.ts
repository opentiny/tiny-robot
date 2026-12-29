import { expect, test } from '@playwright/test'
import { dispatchCompositionEvent, pressComposingKey } from '../../../../helpers/ime'
import { createSenderTestHelper } from '../../helpers'

test('SE-01 composing Enter keeps the draft and ordinary Enter submits it once', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Sender 组件' }).click()
  const helper = createSenderTestHelper(page)
  await helper.setSubmitType('enter')

  const editor = helper.getEditor()
  const receipt = page.getByTestId('submit-detail-display')
  await editor.focus()
  await dispatchCompositionEvent(editor, 'compositionstart', '你好')
  await page.keyboard.insertText('你好')
  await pressComposingKey(editor, 'Enter')
  await expect(editor).toHaveText('你好')
  await expect(receipt).toHaveAttribute('data-submit-count', '0')

  await dispatchCompositionEvent(editor, 'compositionend', '你好')
  await expect(receipt).toHaveAttribute('data-submit-count', '0')
  await expect(editor).toHaveText('你好')
  await editor.press('Enter')
  await expect(receipt).toHaveAttribute('data-submit-count', '1')
  expect(await helper.getSubmitDetail()).toEqual({
    argsLength: 2,
    textContent: '你好',
    structuredData: null,
    extra: null,
  })
})
