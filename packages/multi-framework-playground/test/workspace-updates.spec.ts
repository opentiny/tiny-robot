import { expect, test, type Page } from '@playwright/test'
import { workspaceImports } from '../scripts/dependency-presets.mjs'
import { createPlaygroundUrl } from '../scripts/project-url.mjs'
import { readProjectSnapshot } from '../src/project-link.mjs'

const component = '@opentiny/tiny-robot'
const asset = workspaceImports[component]
const preview = (page: Page) => page.getByTitle('Playground 预览').contentFrame().locator('#app')

async function openPreview(page: Page, baseURL: string, polling = true) {
  const server = { version: 'A', polling, offline: false, stalled: false }
  await page.route('**/workspace-updates', (route) =>
    server.polling ? route.fulfill({ json: { [asset.slice(2)]: server.version } }) : route.fulfill({ status: 503 }),
  )
  await page.route('**/' + asset.slice(2), (route) =>
    server.offline
      ? route.fulfill({ status: 503 })
      : route.fulfill({
          contentType: 'text/javascript',
          body: server.stalled
            ? 'export const version = await new Promise(() => {})'
            : `export const version = '${server.version}'`,
        }),
  )
  await page.goto(
    await createPlaygroundUrl(baseURL, {
      framework: 'vue',
      entry: 'main.ts',
      componentExport: false,
      files: {
        'main.ts': `import { version } from '${component}'; document.querySelector('#app').textContent = version`,
      },
      importMap: { imports: { [component]: asset } },
    }),
  )
  await expect(preview(page)).toHaveText('A')
  return server
}

if (process.env.PLAYGROUND_USE_WORKSPACE === 'true' && process.env.PLAYGROUND_TEST_MODE !== 'production') {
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
    const server = await openPreview(page, baseURL!, false)
    server.version = 'B'
    server.polling = true
    await expect(preview(page)).toHaveText('B')
  })
}
