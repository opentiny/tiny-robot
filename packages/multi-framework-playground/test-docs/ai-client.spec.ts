import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { build } from 'esbuild'
import { tinyRobotImports } from '../scripts/dependency-presets.mjs'

test.use({ serviceWorkers: 'block' })

const cdn = tinyRobotImports('latest')
const docsDirectory = fileURLToPath(new URL('../../../docs/', import.meta.url))
const playgroundModules = new Map<string, string>()

test.beforeAll(async () => {
  // Serve the workspace's actual implementations at the generated import-map URLs.
  const modules = [
    ['@opentiny/tiny-robot', 'TrBubble, TrSender'],
    ['@opentiny/tiny-robot-kit', 'AIClient, BaseModelProvider'],
  ] as const
  for (const [name, exports] of modules) {
    const { outputFiles } = await build({
      stdin: { contents: `export { ${exports} } from '${name}'`, resolveDir: docsDirectory },
      bundle: true,
      external: ['vue'],
      format: 'esm',
      loader: { '.css': 'empty', '.jpg': 'dataurl' },
      target: 'es2022',
      minify: true,
      write: false,
    })
    playgroundModules.set(cdn[name], outputFiles[0].text)
  }
})

for (const [file, stream] of [
  ['Basic.vue', false],
  ['Stream.vue', true],
] as const) {
  test(`AIClient ${file} 在文档与 Playground 中都能发送消息`, async ({ page, context, baseURL }) => {
    const docsOrigin = new URL(baseURL!).origin
    await context.route(
      (url) => url.origin !== docsOrigin,
      (route) => {
        const url = new URL(route.request().url())
        const module = playgroundModules.get(url.href)
        const headers = { 'Access-Control-Allow-Origin': '*' }
        if (module) return route.fulfill({ headers, contentType: 'text/javascript', body: module })
        if (url.pathname.endsWith('.css')) return route.fulfill({ headers, contentType: 'text/css', body: '' })
        return route.abort('internetdisconnected')
      },
    )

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
