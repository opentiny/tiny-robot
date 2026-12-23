import { expect, test } from '@playwright/test'
import { buildWorkspaceModules, routeWorkspaceModules } from './workspace-modules'

let modules: Awaited<ReturnType<typeof buildWorkspaceModules>>

test.beforeAll(async () => {
  modules = await buildWorkspaceModules({
    '@opentiny/tiny-robot': 'BubbleRenderers, TrBubbleList, TrBubbleProvider, TrSender',
    '@opentiny/tiny-robot-kit': 'useMessage, sseStreamToGenerator',
    '@opentiny/tiny-robot-svgs': 'IconAi, IconUser',
  })
})

for (const name of ['Basic', 'NonStreaming', 'RequestState', 'ErrorHandling', 'OnBeforeRequest', 'CustomChunk']) {
  const coverage = name === 'Basic' ? {} : { tag: '@full-example' }
  test(`useMessage ${name} 从文档打开后能收到模拟回复`, coverage, async ({ page, context, baseURL }) => {
    await routeWorkspaceModules(context, baseURL!, modules)
    await page.goto('tools/message.html')
    const demo = page.locator(`[data-demo="tools/message/${name}.vue"]`)
    const [playground] = await Promise.all([
      page.waitForEvent('popup'),
      demo.getByRole('button', { name: '在新标签页打开 Playground' }).click(),
    ])
    await playground.waitForURL('**/demo-playground/index.html#*', { waitUntil: 'commit' })
    await page.close()

    const preview = playground.getByTitle('Playground 预览').contentFrame()
    const composer = preview.locator('.tr-sender [contenteditable="true"]')
    await expect(composer).toBeVisible({ timeout: 30_000 })
    await composer.fill('你好')
    await preview.locator('.tr-sender-submit-button').click()
    if (name === 'RequestState') await expect(preview.getByText('requesting', { exact: true })).toBeVisible()
    await expect(preview.getByText('Playground 模拟回复：你好', { exact: true })).toBeVisible()
    if (name === 'ErrorHandling') {
      await composer.fill('error')
      await preview.locator('.tr-sender-submit-button:not(.is-loading)').click()
      await expect(preview.getByText('抱歉，出错了：示例：模拟 API 错误')).toBeVisible()
    } else if (name === 'OnBeforeRequest') {
      await expect(preview.getByText(/已注入 system 消息；temperature = 0.7/)).toBeVisible()
    } else if (name === 'CustomChunk') {
      await expect(preview.locator('.chunk-count')).toHaveText('本回合已处理的选定 choice 分片数：2')
    }
  })
}
