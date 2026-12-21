import { expect, test, type Route } from '@playwright/test'
import { readProjectSnapshot } from '../src/project-link.mjs'

test('使用真实 TinyRobot latest 渲染默认示例并分享编辑后的项目', async ({ context, page, browser }) => {
  test.skip(process.env.PLAYGROUND_LIVE_CDN !== '1', '需要访问真实 npm CDN')
  test.setTimeout(90_000)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])

  const previewScripts = new Set<string>()
  page.on('request', (request) => {
    if (request.resourceType() === 'script' && request.frame().parentFrame()) previewScripts.add(request.url())
  })
  await page.goto('/')
  const preview = page.getByTitle('Playground 预览').contentFrame()
  const originalText = 'TinyRobot 可以帮助你构建聊天和 AI 对话界面。'
  await expect(preview.getByText(originalText, { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(preview.locator('.tr-bubble')).toHaveCSS('display', 'flex')
  expect([...previewScripts]).toEqual(
    expect.arrayContaining([expect.stringContaining('/@opentiny/tiny-robot@latest/dist/bubble/index.js')]),
  )
  await expect(page).toHaveURL(/#code=v2\./, { timeout: 30_000 })

  const { files } = await readProjectSnapshot(new URL(page.url()).hash)
  const { imports } = JSON.parse(files['import-map.json'])
  expect(imports['@opentiny/tiny-robot']).toContain('@latest')
  const cdn = /^https:\/\/(?:esm\.sh|cdn\.jsdelivr\.net)\//
  const requested: string[] = []
  const blockCDN = (route: Route) => {
    requested.push(route.request().url())
    return route.abort('internetdisconnected')
  }

  // Let the first page finish writing the cache while a separate page checks the full preview.
  const cacheProbe = await context.newPage()
  try {
    await cacheProbe.route(cdn, blockCDN)
    await expect(async () => {
      requested.length = 0
      await cacheProbe.goto('/', { waitUntil: 'domcontentloaded' })
      // The starter only saves its link once both the module graph and root styles are ready.
      await expect(cacheProbe).toHaveURL(/#code=v2\./, { timeout: 8_000 })
      await expect(cacheProbe.getByTitle('Playground 预览').contentFrame().locator('.tr-bubble')).toHaveCSS(
        'display',
        'flex',
      )
      expect(requested).toEqual([])
    }).toPass({ timeout: 30_000 })
  } finally {
    await cacheProbe.close()
  }

  requested.length = 0
  await context.route(cdn, blockCDN)
  await page.reload()
  await expect(preview.getByText(originalText, { exact: true })).toBeVisible()
  await expect(preview.locator('.tr-bubble')).toHaveCSS('display', 'flex')
  expect(requested).toEqual([])

  const edited = 'TinyRobot 最新气泡已编辑 ' + crypto.randomUUID()
  await page.getByRole('textbox', { name: '源码' }).fill(files['App.vue'].replace(originalText, edited))
  await expect(preview.getByText(edited)).toBeVisible({ timeout: 30_000 })
  const share = page.getByRole('button', { name: '复制分享链接' })
  await expect(share).toBeEnabled({ timeout: 30_000 })
  await share.click()
  const copiedLink = () => page.evaluate(() => navigator.clipboard.readText())
  await expect
    .poll(async () => {
      const link = await copiedLink()
      return link.startsWith('http') ? (await readProjectSnapshot(new URL(link).hash)).files['App.vue'] : ''
    })
    .toContain(edited)

  const receiver = await browser.newPage()
  try {
    await receiver.goto(await copiedLink())
    await expect(receiver.getByTitle('Playground 预览').contentFrame().getByText(edited)).toBeVisible({
      timeout: 30_000,
    })
  } finally {
    await receiver.close()
  }
})
