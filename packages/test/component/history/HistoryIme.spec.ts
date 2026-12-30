import { expect, test } from '@playwright/experimental-ct-vue'
import HistoryIme from './HistoryIme.fixture.vue'

for (const key of ['Enter', 'Escape']) {
  for (const signal of ['all', 'isComposing', 'keyCode', 'composition events']) {
    test(`rename preserves draft during IME ${key} with ${signal}`, async ({ mount }) => {
      const component = await mount(HistoryIme)
      await component.getByRole('button', { name: 'Target 更多操作' }).press('ArrowDown')
      await component.getByRole('menuitem', { name: '重命名' }).click()
      const editor = component.getByRole('textbox')
      await editor.fill('draft')
      if (signal === 'all' || signal === 'composition events') {
        await editor.dispatchEvent('compositionstart')
      }
      await editor.dispatchEvent('keydown', {
        key,
        isComposing: signal === 'all' || signal === 'isComposing',
        keyCode: signal === 'all' || signal === 'keyCode' ? 229 : 0,
      })
      await expect(editor).toHaveValue('draft')
      await expect(component.getByTestId('renames')).toHaveText('[]')
      await editor.dispatchEvent('compositionend')
      await editor.press(key)
      await expect(editor).toHaveCount(0)
      await expect(component.getByTestId('renames')).toHaveText(key === 'Enter' ? '["target:draft"]' : '[]')
    })
  }
}

test('mouse confirmation after composition and outside confirmation remain available', async ({ mount }) => {
  const component = await mount(HistoryIme)
  for (const confirm of ['确认重命名', 'Outside']) {
    await component.getByRole('button', { name: 'Target 更多操作' }).press('ArrowDown')
    await component.getByRole('menuitem', { name: '重命名' }).click()
    const editor = component.getByRole('textbox')
    await editor.fill('draft')
    await editor.dispatchEvent('compositionstart')
    await editor.dispatchEvent('compositionend')
    await component.getByRole('button', { name: confirm, exact: true }).click()
    await expect(editor).toHaveCount(0)
  }
  await expect(component.getByTestId('renames')).toHaveText('["target:draft","target:draft"]')
})

for (const key of ['Enter', 'Escape'] as const) {
  test(`replaced editor handles ${key} after moving across groups during composition`, async ({ mount }) => {
    const component = await mount(HistoryIme, { props: { targetGroup: 'Today' } })
    await component.getByRole('button', { name: 'Target 更多操作' }).press('ArrowDown')
    await component.getByRole('menuitem', { name: '重命名' }).click()

    const editor = component.getByRole('textbox')
    await editor.fill('draft')
    const originalEditorHandle = await editor.elementHandle()
    expect(originalEditorHandle).not.toBeNull()

    try {
      await editor.dispatchEvent('compositionstart')
      for (const composingKey of ['Enter', 'Escape']) {
        await editor.dispatchEvent('keydown', { key: composingKey, isComposing: false, keyCode: 0 })
      }
      await expect(editor).toHaveValue('draft')
      await expect(component.getByTestId('renames')).toHaveText('[]')

      await component.update({ props: { targetGroup: 'Earlier' } })

      const earlierGroup = component.locator('.tr-history__group', { hasText: 'Earlier' })
      const replacedEditor = earlierGroup.getByRole('textbox')
      await expect(replacedEditor).toBeVisible()
      await expect(replacedEditor).toHaveValue('draft')

      const isReplaced = await replacedEditor.evaluate((el, prev) => el !== prev, originalEditorHandle)
      expect(isReplaced).toBe(true)

      await replacedEditor.focus()
      await replacedEditor.fill('moved title')
      await replacedEditor.press(key)

      await expect(component.getByRole('textbox')).toHaveCount(0)
      await expect(component.getByTestId('renames')).toHaveText(key === 'Enter' ? '["target:moved title"]' : '[]')
    } finally {
      await originalEditorHandle?.dispose()
    }
  })

  test(`replaced editor handles ${key} after Chromium IME composition moves across groups`, async ({ mount, page }) => {
    const component = await mount(HistoryIme, { props: { targetGroup: 'Today' } })
    await component.getByRole('button', { name: 'Target 更多操作' }).press('ArrowDown')
    await component.getByRole('menuitem', { name: '重命名' }).click()

    const editor = component.getByRole('textbox')
    await editor.focus()
    const originalEditorHandle = await editor.elementHandle()
    expect(originalEditorHandle).not.toBeNull()

    const cdp = await page.context().newCDPSession(page)
    try {
      await cdp.send('Input.imeSetComposition', { text: 'nihao', selectionStart: 5, selectionEnd: 5 })
      await editor.dispatchEvent('keydown', { key: 'Enter', isComposing: false, keyCode: 0 })
      await editor.dispatchEvent('keydown', { key: 'Escape', isComposing: false, keyCode: 0 })
      await expect(editor).toBeVisible()
      await expect(component.getByTestId('renames')).toHaveText('[]')

      await component.update({ props: { targetGroup: 'Earlier' } })

      const earlierGroup = component.locator('.tr-history__group', { hasText: 'Earlier' })
      const replacedEditor = earlierGroup.getByRole('textbox')
      await expect(replacedEditor).toBeVisible()

      const isReplaced = await replacedEditor.evaluate((el, prev) => el !== prev, originalEditorHandle)
      expect(isReplaced).toBe(true)

      await replacedEditor.focus()
      await replacedEditor.fill('moved title')
      await replacedEditor.press(key)

      await expect(component.getByRole('textbox')).toHaveCount(0)
      await expect(component.getByTestId('renames')).toHaveText(key === 'Enter' ? '["target:moved title"]' : '[]')
    } finally {
      await cdp.detach()
      await originalEditorHandle?.dispose()
    }
  })
}
