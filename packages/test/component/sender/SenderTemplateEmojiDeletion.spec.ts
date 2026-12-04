import { expect, test } from '@playwright/experimental-ct-vue'
import SenderExtensionsFixture from './fixtures/SenderExtensions.fixture.vue'

/**
 * 回归测试：启用 Template 扩展后，普通文本中的 emoji 应一次 Backspace/Delete
 * 删除整个字形簇，不能留下孤立代理项（乱码）。
 *
 * 原因：ProseMirror 文档位置按 UTF-16 code unit 计数，而 emoji 可能由多个
 * code unit 组成（代理对 / 变体选择符 / ZWJ 序列 / 国旗）。
 */
test.describe('Sender Template emoji deletion', () => {
  const emojis = ['😀', '👍🏽', '🇨🇳', '👨‍👩‍👧‍👦']

  for (const emoji of emojis) {
    test(`BS deletes the whole emoji at paragraph end: ${emoji}`, async ({ mount }) => {
      const component = await mount(SenderExtensionsFixture, {
        props: { kind: 'template', templateScenario: 'mixed' },
      })
      const editor = component.getByTestId('sender-root').locator('.ProseMirror')

      await editor.click()
      await editor.press('ControlOrMeta+End')
      await editor.pressSequentially(emoji)
      await expect(component.getByTestId('editor-text')).toContainText(emoji)

      await editor.press('Backspace')

      // 删除一次后 emoji 应消失，且不能残留孤立代理项
      const text = await component.getByTestId('raw-editor-text').textContent()
      expect(text).not.toContain(emoji)
      expect(text).not.toMatch(/[\uD800-\uDFFF]/)
      expect(await editor.evaluate((element) => element.textContent)).not.toContain(emoji)
    })
  }

  test('DEL deletes the whole emoji at paragraph start', async ({ mount }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'mixed' },
    })
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')

    await editor.click()
    await editor.press('ControlOrMeta+Home')
    await editor.pressSequentially('😀')
    await editor.press('Home')
    await editor.press('Delete')

    const text = await component.getByTestId('raw-editor-text').textContent()
    expect(text).not.toMatch(/[\uD800-\uDFFF]/)
    expect(await editor.evaluate((element) => element.textContent)).not.toContain('😀')
  })
})
