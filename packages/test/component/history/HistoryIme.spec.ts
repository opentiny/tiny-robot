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
