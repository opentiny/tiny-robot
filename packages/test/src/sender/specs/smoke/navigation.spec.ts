import { expect, test } from '@playwright/test'
import { createSenderTestHelper } from '../../helpers'

test('SE-04 navigating away removes the Sender popup and remounts an editable Sender', async ({ page }) => {
  await page.goto('/')
  const senderLink = page.getByRole('link', { name: 'Sender 组件' })
  const helper = createSenderTestHelper(page)
  await senderLink.click()
  await helper.toggleMention()
  await helper.typeContent('@')
  const popup = page.locator(helper.selectors.mentionList)
  await expect(popup).toBeVisible()
  await page.getByRole('link', { name: 'Attachments 组件' }).click()
  await expect(popup).toHaveCount(0)
  await page.getByTestId('url-only-clear').click()
  await page.keyboard.press('Escape')
  await senderLink.click()
  await expect(helper.getEditor()).toBeEmpty()
  await helper.typeContent('返回后提交')
  await helper.clickSubmit()
  expect(await helper.getSubmitDetail()).toEqual({
    argsLength: 2,
    textContent: '返回后提交',
    structuredData: null,
    extra: null,
  })
})
