import { expect, test, type Page } from '@playwright/test'
import { buildWorkspaceModules, routeWorkspaceModules } from './workspace-modules'

let modules: Awaited<ReturnType<typeof buildWorkspaceModules>>

test.describe('隔离预览中的 Chat 示例', () => {
  test.beforeAll(async () => {
    modules = await buildWorkspaceModules({
      '@opentiny/tiny-robot-chat': 'TrChat, useChatRuntime',
      '@opentiny/tiny-robot-kit': 'localStorageStrategyFactory, useConversation, toolPlugin, sseStreamToGenerator',
      '@opentiny/tiny-robot': [
        'TrBubbleList',
        'createWebMcpAdapter',
        'TrDragOverlay',
        'TrDropdownMenu',
        'TrHistory',
        'TrIconButton',
        'TrPrompts',
        'TrSender',
        'TrSuggestionPillButton',
        'TrSuggestionPills',
        'TrSuggestionPopover',
        'TrWelcome',
        'vDropzone',
      ].join(', '),
      '@opentiny/tiny-robot-svgs':
        'IconAi, IconBailian, IconClose, IconDeepseek, IconDislike, IconEdit, IconHistory, IconLike, IconNewSession, IconSparkles, IconUser',
    })
  })

  test.beforeEach(async ({ context, baseURL }) => routeWorkspaceModules(context, baseURL!, modules))

  async function openPreview(page: Page, doc: string, entry: string) {
    await page.goto(doc)
    const popup = page.waitForEvent('popup')
    await page.locator(`[data-demo="${entry}"]`).getByRole('button', { name: '在新标签页打开 Playground' }).click()
    return (await popup).getByTitle('Playground 预览').contentFrame()
  }

  test('从快速开始打开 Chat 并收到模拟回复', async ({ page }) => {
    const preview = await openPreview(page, 'suites/quick-start.html', 'chat/basic.vue')
    const composer = preview.locator('.tr-sender [contenteditable="true"]')
    await expect(composer).toBeVisible()
    await composer.fill('Alpha 项目')
    await preview.locator('.tr-sender-submit-button').click()
    await expect(preview.getByText('Playground 模拟回复：Alpha 项目')).toBeVisible()
  })

  for (const [name, entry] of [
    ['Chat 插槽', 'chat/slots-basic.vue'],
    ['Chat 右侧区', 'chat/right-aside-panel.vue'],
  ] as const) {
    test(`${name}示例可在 Playground 中发送消息`, { tag: '@full-example' }, async ({ page }) => {
      const preview = await openPreview(page, 'suites/chat.html', entry)
      if (entry === 'chat/right-aside-panel.vue') {
        await preview.getByRole('button', { name: '关闭详情' }).click()
        await expect(preview.getByTitle('发布方案网页预览')).toBeHidden()
      }
      const composer = preview.locator('.tr-sender [contenteditable="true"]')
      await expect(composer).toBeVisible()
      await composer.fill('你好')
      await preview.locator('.tr-sender-submit-button').click()
      await expect(preview.getByText('Playground 模拟回复：你好', { exact: true })).toBeVisible()
    })
  }

  test('运行时操作示例可发送并完成请求', { tag: '@full-example' }, async ({ page }) => {
    const preview = await openPreview(page, 'suites/chat-runtime.html', 'chat/runtime-actions.vue')
    await preview.getByRole('button', { name: '发送预设问题' }).click()
    await expect(preview.locator('.runtime-demo__status[role="status"]')).toHaveText('已完成')
    await expect(preview.getByText('Playground 模拟回复：介绍一下这个项目')).toBeVisible()
  })

  test('综合助手示例在预览中创建会话并回复', { tag: '@full-example' }, async ({ page }) => {
    const preview = await openPreview(page, 'examples/assistant.html', 'examples/AssistantPageExample.vue')
    const composer = preview.locator('.tr-sender [contenteditable="true"]')
    await expect(composer).toBeVisible()
    await composer.fill('你好')
    await preview.locator('.tr-sender-submit-button').click()
    await expect(preview.getByText('Playground 模拟回复：你好')).toBeVisible()
  })

  test('运行时会话示例能在内存中切换预置消息', { tag: '@full-example' }, async ({ page }) => {
    const preview = await openPreview(page, 'suites/chat-runtime.html', 'chat/runtime-conversations.vue')
    await expect(preview.getByText('这里展示项目问答。切换到“使用帮助”，可查看另一组历史消息。')).toBeVisible()
    await preview.getByText('使用帮助', { exact: true }).click()
    await expect(preview.getByText('点击左侧会话名称切换，通过会话菜单重命名或删除。')).toBeVisible()
  })
})

test('持久化示例在文档预览中演示', async ({ page }) => {
  for (const [doc, entries] of [
    ['components/theme.html', ['theme-provider/Storage.vue']],
    ['tools/conversation.html', ['tools/conversation/LocalStorage.vue', 'tools/conversation/IndexedDB.vue']],
  ] as const) {
    await page.goto(doc)
    for (const entry of entries) {
      const demo = page.locator(`[data-demo="${entry}"]`)
      await expect(demo.getByRole('button', { name: '查看代码' })).toBeVisible()
      await expect(demo.getByRole('button', { name: '在新标签页打开 Playground' })).toHaveCount(0)
    }
  }
})
