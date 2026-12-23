import { expect, test, type Page } from '@playwright/test'
import { workspaceImports } from '../scripts/dependency-presets.mjs'
import { createPlaygroundUrl } from '../scripts/project-url.mjs'
import { readProjectSnapshot } from '../src/project-link.mjs'

const component = '@opentiny/tiny-robot'
const asset = workspaceImports[component]
const preview = (page: Page) => page.getByTitle('Playground 预览').contentFrame().locator('#app')

async function openPreview(
  page: Page,
  baseURL: string,
  { polling = true, stalled = false, alias = component, target = asset } = {},
) {
  const server = { version: 'A', polling, offline: false, stalled }
  await page.route('**/workspace-updates', (route) =>
    server.polling ? route.fulfill({ json: { [asset.slice(2)]: server.version } }) : route.fulfill({ status: 503 }),
  )
  await page.route('**/' + asset.slice(2), (route) =>
    server.offline
      ? route.fulfill({ status: 503 })
      : route.fulfill({
          contentType: 'text/javascript',
          headers: { ETag: `"${server.version}"` },
          body: server.stalled
            ? `document.querySelector('#app').textContent = '启动中'; export const version = await new Promise(() => {})`
            : `export const version = '${server.version}'`,
        }),
  )
  await page.goto(
    await createPlaygroundUrl(baseURL, {
      framework: 'vue',
      entry: 'main.ts',
      componentExport: false,
      files: {
        'main.ts': `import { version } from '${alias}'; document.querySelector('#app').textContent = version`,
      },
      importMap: { imports: { [alias]: target } },
    }),
  )
  await expect(preview(page)).toHaveText(stalled ? '启动中' : 'A')
  return server
}

if (process.env.PLAYGROUND_USE_WORKSPACE === 'true' && process.env.PLAYGROUND_TEST_MODE !== 'production') {
  test('通过自定义别名导入的工作区模块可自动更新', async ({ page, baseURL }) => {
    const server = await openPreview(page, baseURL!, { alias: 'robot' })
    server.version = 'B'
    await expect(preview(page)).toHaveText('B')
  })

  test('同源 HTTPS 绝对地址与相对地址加载相同的工作区更新', async ({ page, baseURL }) => {
    const origin = 'https://workspace.test/'
    await page.route(origin + '**', async (route) => {
      const url = route.request().url().replace(origin, baseURL!)
      await route.fulfill({ response: await page.request.get(url) })
    })
    const server = await openPreview(page, origin, { target: new URL(asset, origin).href })
    server.version = 'B'
    await expect(preview(page)).toHaveText('B')
  })

  test('初始预览和轮询同时受阻时，首次成功轮询能加载修复版本', async ({ page, baseURL }) => {
    const server = await openPreview(page, baseURL!, { polling: false, stalled: true })
    server.version = 'B'
    server.stalled = false
    server.polling = true
    await expect(preview(page)).toHaveText('B')
  })

  test('单次版本请求挂起后仍可加载后续更新', async ({ page, baseURL }) => {
    const server = await openPreview(page, baseURL!)
    await page.route('**/workspace-updates', () => {}, { times: 1 })
    await page.waitForRequest('**/workspace-updates')
    server.version = 'B'
    await expect(preview(page)).toHaveText('B', { timeout: 10_000 })
  })

  test('下载途中短暂切换构建后，预览恢复到轮询确认的版本', async ({ page, baseURL }) => {
    const server = await openPreview(page, baseURL!)
    await page.route(
      '**/' + asset.slice(2),
      (route) =>
        route.fulfill({
          contentType: 'text/javascript',
          headers: { ETag: '"C"' },
          body: "export const version = 'C'",
        }),
      { times: 1 },
    )
    server.version = 'B'
    await expect(preview(page)).toHaveText('B', { timeout: 10_000 })
  })

  test('只改导入映射的格式仍会加载工作区更新并保留编辑', async ({ page, baseURL }) => {
    const server = await openPreview(page, baseURL!)
    const project = await readProjectSnapshot(new URL(page.url()).hash)
    const compact = JSON.stringify(JSON.parse(project.files['import-map.json']))
    await page.getByRole('tab', { name: 'import-map.json' }).click()
    const editor = page.getByRole('textbox', { name: '源码' })
    await page.waitForResponse('**/workspace-updates')
    server.version = 'B'
    await editor.fill(compact)
    await expect(preview(page)).toHaveText('B')
    await expect(editor).toHaveText(compact)
  })

  test('本地样式下载中断后，同一版本恢复时自动应用样式', async ({ page, baseURL }) => {
    const style = component + '/dist/style.css'
    const path = workspaceImports[style].slice(2)
    let offline = true
    await page.route('**/workspace-updates', (route) => route.fulfill({ json: { [path]: 'A' } }))
    await page.route('**/' + path, (route) =>
      offline
        ? route.fulfill({ status: 503 })
        : route.fulfill({ contentType: 'text/css', headers: { ETag: '"A"' }, body: '#app { color: navy }' }),
    )
    await page.goto(
      await createPlaygroundUrl(baseURL!, {
        framework: 'vue',
        entry: 'main.ts',
        componentExport: false,
        files: { 'main.ts': `import '${style}'; document.querySelector('#app').textContent = '样式恢复'` },
        importMap: { imports: { [style]: workspaceImports[style] } },
      }),
    )
    await expect(page.getByRole('region', { name: '预览问题' })).toBeVisible()
    offline = false
    await expect(preview(page)).toHaveCSS('color', 'rgb(0, 0, 128)')
  })

  test('工作区模块短暂不可用时，恢复后无需再次构建或编辑', async ({ page, baseURL }) => {
    const server = await openPreview(page, baseURL!)
    server.offline = true
    server.version = 'B'
    await expect(page.getByRole('region', { name: '预览问题' })).toContainText('503')
    server.offline = false
    await expect(preview(page)).toHaveText('B')
  })

  test('工作区预览启动卡住时仍可加载后续修复', async ({ page, baseURL }) => {
    const server = await openPreview(page, baseURL!)
    server.stalled = true
    server.version = 'B'
    await page.waitForResponse('**/' + asset.slice(2))
    server.stalled = false
    server.version = 'C'
    await expect(preview(page)).toHaveText('C')
  })

  test('首次成功轮询前发布的工作区更新也能生效', async ({ page, baseURL }) => {
    const server = await openPreview(page, baseURL!, { polling: false })
    server.version = 'B'
    server.polling = true
    await expect(preview(page)).toHaveText('B')
  })
}
