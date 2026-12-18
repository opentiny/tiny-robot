import { deflateSync } from 'node:zlib'
import { expect, test } from '@playwright/test'
import { readProjectSnapshot } from '../src/project-link.mjs'

test('旧文档 Playground 地址仍能恢复旧 Vue 项目', async ({ page }) => {
  const vue = '<template><p>旧 Vue 分享链接</p></template>'
  const hash = deflateSync(JSON.stringify({ 'App.vue': vue, 'index.css': 'p { color: navy; }', _version: 'latest' }), {
    level: 9,
  }).toString('base64')

  await page.goto('playground/#' + hash)
  await expect(page.getByTitle('Playground 预览').contentFrame().getByText('旧 Vue 分享链接')).toHaveCSS(
    'color',
    'rgb(0, 0, 128)',
  )
  await expect(page).toHaveURL(/\/demo-playground\/index\.html#code=v2\./)
  const project = await readProjectSnapshot(new URL(page.url()).hash)
  expect(project.entry).toBe('App.vue')
  expect(project.componentExport).toBe('default')
  expect(project.stylesheet).toBe('index.css')
  expect(project.files['App.vue']).toBe(vue)

  await page.getByRole('tab', { name: 'index.css', exact: true }).dblclick()
  const path = page.getByRole('textbox', { name: '文件路径' })
  await path.fill('theme.css')
  await path.press('Enter')
  await expect.poll(async () => (await readProjectSnapshot(new URL(page.url()).hash)).stylesheet).toBe('theme.css')
  await page.reload()
  await expect(page.getByTitle('Playground 预览').contentFrame().getByText('旧 Vue 分享链接')).toHaveCSS(
    'color',
    'rgb(0, 0, 128)',
  )
})

test('原 Vue 文档按钮生成新版完整的 TinyRobot 项目链接', async ({ page }) => {
  await page.goto('components/bubble.html')
  const demo = page.locator('[data-demo="bubble/basic.vue"]')
  const popup = page.waitForEvent('popup')
  await demo.getByRole('button', { name: '在新标签页打开 Playground' }).click()
  const playground = await popup
  await expect(playground).toHaveURL(/\/demo-playground\/index\.html#code=v2\./)
  const project = await readProjectSnapshot(new URL(playground.url()).hash)
  expect(project.entry).toBe('bubble/basic.vue')
  expect(project.componentExport).toBe('default')
  expect(project.stylesheet).toBe('style.css')
  expect(project.files['bubble/basic.vue']).toContain("import { TrBubble } from '@opentiny/tiny-robot'")
})

test('旧嵌入页能收到转换后的新版分享链接', async ({ page, baseURL }) => {
  const hash = deflateSync(
    JSON.stringify({ 'App.vue': '<template><p>旧嵌入项目</p></template>', _version: 'latest' }),
    { level: 9 },
  ).toString('base64')
  const host = new URL('fixture-playground-host.html', baseURL!)
  await page.route(host.href, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<script>
        window.addEventListener('message', (event) => {
          if (event.data?.type === 'playground-hash-change') {
            document.body.dataset.projectHash = event.data.hash
          }
        })
      </script><iframe title="旧 Playground 宿主" src="demo-playground/index.html#${hash}"></iframe>`,
    }),
  )
  await page.goto(host.href)
  const hostBody = page.locator('body')
  await expect(hostBody).toHaveAttribute('data-project-hash', /^#code=v2\./)
  const project = await readProjectSnapshot((await hostBody.getAttribute('data-project-hash'))!)
  expect(project.files['App.vue']).toBe('<template><p>旧嵌入项目</p></template>')
})
