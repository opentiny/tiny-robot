import { expect, test } from '@playwright/test'
import { makeProjectLink } from '../src/project-link.mjs'
import { fixtureImports } from './fixture-project'

test('预览允许加载实际依赖声明的源码映射，其他连接仍受限制', async ({ page, baseURL }) => {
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
  await page.route(cdn + '/**', (route) => {
    const { pathname } = new URL(route.request().url())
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
  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'vue',
      entry: 'start.js',
      files: {
        'start.js': "import { label } from 'demo-pkg'\ndocument.querySelector('#app').textContent = label",
        'import-map.json': fixtureImports('vue', {
          'demo-pkg': cdn + '/package',
          [cdn + '/dep/entry.mjs']: cdn + '/remapped.mjs',
          'extras/': cdn + '/extras/',
          unused: cdn + '/unused.mjs',
        }),
      },
    }),
  )

  const marker = page.getByTitle('Playground 预览').contentFrame().getByText('依赖图已启动')
  await expect(marker).toBeVisible()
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
