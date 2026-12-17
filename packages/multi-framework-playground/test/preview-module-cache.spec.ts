import { expect, test } from '@playwright/test'
import { makeProjectLink } from '../src/project-link.mjs'
import { fixtureImports } from './fixture-project'

const cdn = 'https://modules.example/packages/custom/'
const documents = {
  'index.js': `
    import { hello } from './hello.js'
    export const message = hello + (await import('./world.js')).world + ' ' + new URL(import.meta.url).pathname
  `,
  'hello.js': "export const hello = 'Hello, '",
  'world.js': "export const world = 'world!'",
} as const

test('刷新复用任意 CDN 的模块及相对依赖', async ({ page, baseURL }) => {
  let online = true
  const requestedWhileOffline: string[] = []
  await page.route(cdn + '**', (route) => {
    const file = new URL(route.request().url()).pathname.split('/').at(-1) as keyof typeof documents
    if (!online) {
      requestedWhileOffline.push(file)
      return route.abort('internetdisconnected')
    }
    return route.fulfill({
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=120' },
      body: documents[file],
    })
  })
  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'vue',
      entry: 'start.js',
      files: {
        'start.js': "import { message } from 'custom/index.js'; document.querySelector('#app').textContent = message",
        'import-map.json': fixtureImports('vue', { 'custom/': cdn }),
      },
    }),
  )
  const preview = page.getByTitle('Playground 预览')
  const marker = preview.contentFrame().getByText('Hello, world! /packages/custom/index.js')
  await expect(marker).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(
        async (urls) => (await Promise.all(urls.map((url) => caches.match(url)))).filter(Boolean).length,
        Object.keys(documents).map((file) => cdn + file),
      ),
    )
    .toBe(Object.keys(documents).length)

  online = false
  await page.reload()
  await expect(marker).toBeVisible()
  await expect(preview).toHaveAttribute('sandbox', 'allow-scripts')
  expect(requestedWhileOffline).toEqual([])
})

test('CDN 声明 no-store 时，刷新读取最新模块', async ({ page, baseURL }) => {
  let current = '第一次'
  await page.route(cdn + '**', (route) => {
    const stable = route.request().url().endsWith('/stable.js')
    return route.fulfill({
      contentType: 'text/javascript',
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': stable ? 'public, max-age=120' : 'no-store, max-age=120',
      },
      body: stable
        ? 'export const suffix = "加载"'
        : `import { suffix } from './stable.js'; export const text = ${JSON.stringify(current)} + suffix`,
    })
  })
  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'vue',
      entry: 'start.js',
      files: {
        'start.js': "import { text } from 'changing'; document.querySelector('#app').textContent = text",
        'import-map.json': fixtureImports('vue', { changing: cdn + 'changing.js' }),
      },
    }),
  )
  const frame = page.getByTitle('Playground 预览').contentFrame()
  await expect(frame.getByText('第一次加载')).toBeVisible()
  await expect.poll(() => page.evaluate(async (stable) => !!(await caches.match(stable)), cdn + 'stable.js')).toBe(true)
  current = '第二次'
  await page.reload()
  await expect(frame.getByText('第二次加载')).toBeVisible()
})
