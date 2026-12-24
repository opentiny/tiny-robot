import { expect, openScenario, test } from './helpers/harness'

test.beforeEach(async ({ page }) => openScenario(page, 'sender-actions'))

test('SA-07 recovers from denied microphone and preserves draft', async ({ page }) => {
  const region = page.getByRole('region', { name: 'Voice action' })
  const record = region.getByRole('group', { name: 'Record voice' }).getByRole('button')
  const overlay = region.getByText('Recording voice', { exact: true })
  const editor = region.locator('[contenteditable="true"]')
  await editor.press('End')
  await record.click()
  await expect(overlay).toBeVisible()
  await region.getByRole('button', { name: 'Deny microphone' }).click()
  await expect(overlay).toHaveCount(0)
  await expect(editor).toHaveText('保留稿')
  await record.click()
  await expect(overlay).toBeVisible()
  await region.getByRole('button', { name: 'Send speech fragment' }).click()
  await region.getByRole('button', { name: 'End speech', exact: true }).click()
  await expect(overlay).toHaveCount(0)
  await expect(editor).toHaveText('保留稿语音')
  await expect(page.getByTestId('voice-events')).toHaveText('["start","error:not-allowed","start","final:语音","end"]')
  await editor.press('Enter')
  await expect
    .poll(() => page.getByTestId('voice-events').textContent())
    .toBe('["start","error:not-allowed","start","final:语音","end","submit:保留稿语音 "]')
})

test('SA-07 replaces draft with accumulated final fragments', async ({ page }) => {
  const region = page.getByRole('region', { name: 'Voice action' })
  const editor = region.locator('[contenteditable="true"]')
  await region.getByRole('button', { name: 'Enable voice replacement' }).click()
  await region.getByRole('group', { name: 'Record voice' }).getByRole('button').click()
  const fragment = region.getByRole('button', { name: 'Send speech fragment' })
  await fragment.click()
  await expect(editor).toHaveText('语音')
  await fragment.click()
  await region.getByRole('button', { name: 'End speech', exact: true }).click()
  await editor.press('Enter')
  await expect
    .poll(() => page.getByTestId('voice-events').textContent())
    .toBe('["start","final:语音","final:转写","end","submit:语音转写"]')
})
