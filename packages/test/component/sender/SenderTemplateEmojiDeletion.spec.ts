import { expect, test } from '@playwright/experimental-ct-vue'
import SenderExtensionsFixture from './fixtures/SenderExtensions.fixture.vue'

/**
 * 回归测试：启用 Template 扩展后，普通文本中的 emoji 应一次 Backspace/Delete
 * 删除整个字形簇，不能留下孤立代理项（乱码）或误删周围文本。
 *
 * 原因：ProseMirror 文档位置按 UTF-16 code unit 计数，而 emoji 可能由多个
 * code unit 组成（代理对 / 变体选择符 / ZWJ 序列 / 国旗）。
 */
test.describe('Sender Template emoji deletion', () => {
  const emojis = ['😀', '👍🏽', '🇨🇳', '👨‍👩‍👧‍👦']
  const stripZwsp = (value: string | null) => (value ?? '').replace(/\u200b/g, '')

  for (const emoji of emojis) {
    test(`BS deletes the whole emoji at paragraph end: ${emoji}`, async ({ mount }) => {
      const component = await mount(SenderExtensionsFixture, {
        props: { kind: 'template', templateScenario: 'mixed' },
      })
      const editor = component.getByTestId('sender-root').locator('.ProseMirror')
      const rawText = component.getByTestId('raw-editor-text')
      const readRaw = async () => stripZwsp(await rawText.textContent())
      const readDom = async () => stripZwsp(await editor.evaluate((element) => element.textContent))

      const initialRaw = await readRaw()
      const initialDom = await readDom()

      await component.getByTestId('select-doc-end').click()
      await editor.pressSequentially(emoji)
      await expect.poll(async () => (await readRaw()).endsWith(emoji)).toBe(true)

      await editor.press('Backspace')

      // 一次按键应完整恢复插入前的文本，既不残留半个代理对也不误删周围内容
      await expect.poll(readRaw).toBe(initialRaw)
      await expect.poll(readDom).toBe(initialDom)
    })
  }

  test('DEL deletes the whole emoji at paragraph start', async ({ mount }) => {
    const component = await mount(SenderExtensionsFixture, {
      props: { kind: 'template', templateScenario: 'mixed' },
    })
    const editor = component.getByTestId('sender-root').locator('.ProseMirror')
    const rawText = component.getByTestId('raw-editor-text')
    const readRaw = async () => stripZwsp(await rawText.textContent())
    const readDom = async () => stripZwsp(await editor.evaluate((element) => element.textContent))

    const initialRaw = await readRaw()
    const initialDom = await readDom()

    await component.getByTestId('select-doc-start').click()
    await editor.pressSequentially('😀')
    await expect.poll(async () => (await readRaw()).startsWith('😀')).toBe(true)

    // 直接把光标设回段首（emoji 之前），避免依赖 macOS Chromium 上不可靠的 Home 快捷键
    await component.getByTestId('select-doc-start').click()
    await expect(component.getByTestId('selection')).toHaveText(/^\d+:1:1$/)

    await editor.press('Delete')

    await expect.poll(readRaw).toBe(initialRaw)
    await expect.poll(readDom).toBe(initialDom)
  })
})
