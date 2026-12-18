import { expect, test } from '@playwright/test'
import { makeProjectLink, readProjectSnapshot } from '../src/project-link.mjs'
import { fixtureImports } from './fixture-project'

test('预览和保存先于源码映射发现，下一次重建只放行实际模块声明的映射', async ({ page, baseURL }) => {
  const cdn = 'https://modules.example'
  const modules = {
    '/package': 'export { label } from "./v2/bundle.mjs"',
    '/v2/bundle.mjs': [
      'import { label } from "/dep/entry.mjs"',
      'void import("extras/lazy.mjs")',
      'export { label }',
      '//# sourceMappingURL=./maps/bundle.mjs.map',
    ].join('\n'),
    '/remapped.mjs': "export const label = '依赖图已启动'\n//# sourceMappingURL=./ignored.mjs.map",
    '/extras/lazy.mjs': 'export {}\n//# sourceMappingURL=./lazy.mjs.map',
    '/unused.mjs': 'export {}\n//# sourceMappingURL=./unused.mjs.map',
  }
  const inspectionStarted = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  await page.route(cdn + '/**', async (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/package' && route.request().resourceType() === 'fetch') {
      inspectionStarted.resolve()
      await release.promise
    }
    const headers =
      pathname === '/remapped.mjs'
        ? { SourceMap: '/maps/remapped.mjs.map?revision=2', 'access-control-expose-headers': 'SourceMap' }
        : {}
    const source = modules[pathname as keyof typeof modules]
    if (source) {
      return route.fulfill({
        contentType: 'text/javascript',
        headers: { 'access-control-allow-origin': '*', ...headers },
        body: source,
      })
    }
    return route.fulfill({ json: { version: 3 }, headers: { 'access-control-allow-origin': '*' } })
  })
  const source = (suffix: string) =>
    "import { label } from 'demo-pkg'\n" +
    [
      "const app = document.querySelector('#app')",
      `app.textContent = label + '${suffix}'`,
      "app.addEventListener('click', () => { app.textContent += '，已操作' })",
    ].join('\n')
  const editor = page.getByRole('textbox', { name: '源码' })
  const marker = page.getByTitle('Playground 预览').contentFrame().locator('#app')
  const inspected = Promise.all(
    ['/v2/bundle.mjs', '/remapped.mjs', '/extras/lazy.mjs'].map(async (path) => {
      const response = await page.waitForResponse(
        (candidate) => candidate.url() === cdn + path && candidate.request().resourceType() === 'fetch',
      )
      await response.finished()
    }),
  )
  void inspected.catch(() => {})

  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'vue',
      entry: 'start.js',
      files: {
        'start.js': source(''),
        'import-map.json': fixtureImports('vue', {
          'demo-pkg': cdn + '/package',
          [cdn + '/dep/entry.mjs']: cdn + '/remapped.mjs',
          'extras/': cdn + '/extras/',
          unused: cdn + '/unused.mjs',
        }),
      },
    }),
  )

  try {
    await inspectionStarted.promise
    await expect(marker).toHaveText('依赖图已启动')
    await editor.fill(source('，编辑后'))
    await expect(marker).toHaveText('依赖图已启动，编辑后')
    await expect
      .poll(async () => (await readProjectSnapshot(new URL(page.url()).hash)).files['start.js'])
      .toBe(source('，编辑后'))
    await marker.click()
  } finally {
    release.resolve()
  }
  await inspected
  await expect(marker).toHaveText('依赖图已启动，编辑后，已操作')
  const initialMapStatus = await marker.evaluate(
    (_, url) =>
      fetch(url).then(
        () => 'allowed',
        () => 'blocked',
      ),
    cdn + '/v2/maps/bundle.mjs.map',
  )
  expect(initialMapStatus).toBe('blocked')

  await editor.fill(source('，重新编译'))
  await expect(marker).toHaveText('依赖图已启动，重新编译')
  const results = await marker.evaluate(
    (_, urls) =>
      Promise.all(
        urls.map((url) =>
          fetch(url).then(
            ({ status }) => status,
            () => 'blocked',
          ),
        ),
      ),
    [
      cdn + '/v2/maps/bundle.mjs.map',
      cdn + '/maps/remapped.mjs.map?revision=2',
      cdn + '/extras/lazy.mjs.map',
      cdn + '/ignored.mjs.map',
      cdn + '/unused.mjs.map',
      cdn + '/remapped.mjs',
    ],
  )
  expect(results).toEqual([200, 200, 200, 'blocked', 'blocked', 'blocked'])
})

test('缓存中的未使用映射不会扩大当前预览的源码映射权限', async ({ page, baseURL }) => {
  const origin = 'https://modules.example'
  const used = origin + '/used.js'
  const unused = origin + '/unused.js'
  await page.route(origin + '/**', (route) => {
    const path = new URL(route.request().url()).pathname
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': '*',
      'Cache-Control': 'public, max-age=120',
    }
    if (path.endsWith('.map')) return route.fulfill({ headers, json: {} })
    const label = path.startsWith('/used') ? '当前依赖' : '之前的依赖'
    return route.fulfill({
      headers,
      contentType: 'text/javascript',
      body: 'export const label = ' + JSON.stringify(label) + '\n//# sourceMappingURL=' + path + '.map',
    })
  })

  const link = (source: string) =>
    makeProjectLink(new URL(baseURL!), {
      framework: 'vue',
      entry: 'start.js',
      files: {
        'start.js': source,
        'import-map.json': fixtureImports('vue', { used, unused }),
      },
    })
  const marker = page.getByTitle('Playground 预览').contentFrame().locator('#app')
  await page.goto(
    await link(
      "import { label } from 'used'; import { label as previous } from 'unused'; document.querySelector('#app').textContent = label + previous",
    ),
  )
  await expect(marker).toHaveText('当前依赖之前的依赖')
  await expect
    .poll(() =>
      page.evaluate(
        async (urls) => {
          const entries = await Promise.all(urls.map((url) => caches.match(url)))
          return entries.filter(Boolean).length
        },
        [used, unused],
      ),
    )
    .toBe(2)

  await page.goto(await link("import { label } from 'used'; document.querySelector('#app').textContent = label"))
  await expect(marker).toHaveText('当前依赖')
  const maps = await marker.evaluate(
    (_, urls) =>
      Promise.all(
        urls.map((url) =>
          fetch(url + '.map').then(
            ({ status }) => status,
            () => 'blocked',
          ),
        ),
      ),
    [used, unused],
  )
  expect(maps).toEqual([200, 'blocked'])
})
