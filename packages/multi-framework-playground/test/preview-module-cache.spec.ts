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
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Expose-Headers': '*',
        'Cache-Control': 'public, max-age=120',
      },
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

test('刷新重新获取 no-store 模块，同时复用其缓存的映射依赖', async ({ page, baseURL }) => {
  let stableOnline = true
  let current = '第一次'
  await page.route(cdn + '**', (route) => {
    const stable = route.request().url().endsWith('/stable.js')
    if (stable && !stableOnline) return route.abort('internetdisconnected')
    return route.fulfill({
      contentType: 'text/javascript',
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Expose-Headers': '*',
        'Cache-Control': stable ? 'public, max-age=120' : 'no-store, max-age=120',
      },
      body: stable
        ? 'export const suffix = "加载"'
        : `import { suffix } from 'stable'; export const text = ${JSON.stringify(current)} + suffix`,
    })
  })
  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'vue',
      entry: 'start.js',
      files: {
        'start.js': "import { text } from 'changing'; document.querySelector('#app').textContent = text",
        'import-map.json': fixtureImports('vue', { changing: cdn + 'changing.js', stable: cdn + 'stable.js' }),
      },
    }),
  )
  const frame = page.getByTitle('Playground 预览').contentFrame()
  await expect(frame.getByText('第一次加载')).toBeVisible()
  await expect.poll(() => page.evaluate(async (stable) => !!(await caches.match(stable)), cdn + 'stable.js')).toBe(true)
  stableOnline = false
  current = '第二次'
  await page.reload()
  await expect(frame.getByText('第二次加载')).toBeVisible()
})

test('已缓存的图表模块和主题样式在刷新时从同一个缓存恢复', async ({ page, baseURL }) => {
  const module = 'https://esm.sh/echarts@5.6.0?bundle&target=es2022'
  const stylesheet = 'https://styles.example/theme.css'
  let online = true
  for (const { url, contentType, body } of [
    { url: module, contentType: 'text/javascript', body: 'export const label = "图表已加载"' },
    { url: stylesheet, contentType: 'text/css', body: '#app { color: teal }' },
  ]) {
    await page.context().route(
      (candidate) => candidate.href === url,
      (route) =>
        online
          ? route.fulfill({
              contentType,
              headers: {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Expose-Headers': '*',
                'Cache-Control': 'public, max-age=120',
              },
              body,
            })
          : route.abort('internetdisconnected'),
    )
  }
  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'vue',
      entry: 'App.vue',
      componentExport: 'default',
      stylesheet: 'style.css',
      files: {
        'App.vue': "<script setup>import { label } from 'echarts'</script><template><p>{{ label }}</p></template>",
        'style.css': '@import "' + stylesheet + '";',
        'import-map.json': fixtureImports('vue', { echarts: module }),
      },
    }),
  )

  const label = page.getByTitle('Playground 预览').contentFrame().getByText('图表已加载')
  await expect(label).toHaveCSS('color', 'rgb(0, 128, 128)')
  await expect
    .poll(() =>
      page.evaluate(
        async ([module, stylesheet]) => {
          for (const name of await caches.keys()) {
            const keys = (await (await caches.open(name)).keys()).map(({ url }) => decodeURIComponent(url))
            if ([module, stylesheet].every((resource) => keys.some((key) => key.includes(resource)))) return true
          }
          return false
        },
        [module, stylesheet],
      ),
    )
    .toBe(true)
  online = false
  await page.reload()
  await expect(label).toHaveCSS('color', 'rgb(0, 128, 128)')
})
