import { expect, test } from '@playwright/test'
import { buildWorkspaceModules, routeWorkspaceModules } from './workspace-modules'

test.use({ serviceWorkers: 'block' })

let modules: Awaited<ReturnType<typeof buildWorkspaceModules>>

test.beforeAll(async () => {
  modules = await buildWorkspaceModules({
    '@opentiny/tiny-robot': 'TrBubble, TrSender',
    '@opentiny/tiny-robot-kit': 'AIClient, BaseModelProvider',
  })
})

for (const [file, stream] of [
  ['Basic.vue', false],
  ['Stream.vue', true],
] as const) {
  const title = `AIClient ${file} 在文档与 Playground 中都能发送消息`
  test(title, { tag: '@full-example' }, async ({ page, context, baseURL }) => {
    await routeWorkspaceModules(context, baseURL!, modules)

    const endpoint = new URL('api/chat/completions', baseURL!)
    const message = 'AIClient 模拟响应'
    const responseHeaders = { 'Access-Control-Allow-Origin': '*' }
    await context.route(endpoint.href, async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({
          status: 204,
          headers: {
            ...responseHeaders,
            'Access-Control-Allow-Headers': 'content-type, authorization',
            'Access-Control-Allow-Methods': 'POST',
          },
        })
        return
      }

      expect(route.request().method()).toBe('POST')
      expect(route.request().postDataJSON()).toMatchObject({ messages: [{ role: 'user', content: 'hello' }], stream })
      if (stream) {
        const chunk = JSON.stringify({ choices: [{ delta: { content: message } }] })
        await route.fulfill({
          headers: responseHeaders,
          contentType: 'text/event-stream',
          body: `data: ${chunk}\n\ndata: [DONE]\n\n`,
        })
      } else {
        await route.fulfill({ headers: responseHeaders, json: { choices: [{ message: { content: message } }] } })
      }
    })

    await page.goto('tools/ai-client.html')
    const demo = page.locator(`[data-demo="tools/client/${file}"]`)
    const popup = page.waitForEvent('popup')
    await demo.getByRole('button', { name: '在新标签页打开 Playground' }).click()
    const playground = await popup
    const sandbox = playground.getByTitle('Playground 预览').contentFrame()
    await sandbox.locator('.tr-sender-submit-button').click()
    await expect(sandbox.getByText('Playground 模拟回复：hello', { exact: true })).toBeVisible()

    const documentPreview = demo.locator('iframe').contentFrame()
    await documentPreview.locator('.tr-sender-submit-button').click()
    await expect(documentPreview.getByText(message, { exact: true })).toBeVisible()
  })
}
