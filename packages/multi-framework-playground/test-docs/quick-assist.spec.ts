import { expect, test } from '@playwright/test'

test('Monaco 文档示例在新版 Playground 内解释 TypeScript 选区', async ({ page }) => {
  test.setTimeout(180_000)
  test.skip(process.env.QUICK_ASSIST_PLAYGROUND_CDN !== '1', '需要访问真实 npm CDN')

  await page.goto('components/quick-assist.html')
  const popup = page.waitForEvent('popup')
  await page
    .locator('[data-demo="quick-assist/monaco.vue"]')
    .getByRole('button', { name: '在新标签页打开 Playground' })
    .click()
  const playground = await popup
  const frame = playground.getByTitle('Playground 预览').contentFrame()
  const demo = frame.locator('#qa-monaco-manual')
  await expect(demo.getByRole('status')).toHaveText('编辑器已就绪', { timeout: 60_000 })
  const editor = demo.locator('.monaco-editor')
  await expect(editor).toBeVisible()
  const firstLine = editor.locator('.view-line').first()
  await expect(firstLine).toContainText('function calculatePrice')
  await expect
    .poll(() =>
      firstLine.evaluate((line) => {
        const tokens = [...line.querySelectorAll('span')].filter((token) => token.childElementCount === 0)
        const keyword = tokens.find((token) => token.textContent?.trim() === 'function')
        const identifier = tokens.find((token) => token.textContent?.includes('calculatePrice'))
        return !!keyword && !!identifier && getComputedStyle(keyword).color !== getComputedStyle(identifier).color
      }),
    )
    .toBe(true)
  await editor.locator('.view-lines').click({ position: { x: 10, y: 10 } })
  await playground.keyboard.press('Shift+ArrowRight')
  await frame.locator('.tr-quick-assist__trigger').click()
  await expect(frame.locator('.tr-quick-assist__input')).toHaveValue('')
  await frame.getByRole('button', { name: '解释这段代码', exact: true }).click()
  await expect(demo.getByText('示例助手已收到请求')).toBeVisible()
  await expect(demo.locator('.qa-monaco-demo__result small')).toContainText('语言：typescript')
})
