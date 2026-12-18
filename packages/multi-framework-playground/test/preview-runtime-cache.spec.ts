import { expect, test } from '@playwright/test'
import { makeProjectLink } from '../src/project-link.mjs'
import { fixtureImports } from './fixture-project'

test('刷新时复用已缓存的 TinyVue 运行时，CDN 暂时不可用也能重新启动预览', async ({ page, baseURL }) => {
  const runtime = 'https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/tiny-vue-pc.mjs'
  let available = true
  await page.route(runtime, (route) =>
    available
      ? route.fulfill({
          contentType: 'text/javascript',
          headers: {
            'access-control-allow-origin': '*',
            'access-control-expose-headers': '*',
            'cache-control': 'public, max-age=600',
          },
          body: "export const label = '来自缓存的组件运行时'",
        })
      : route.abort('internetdisconnected'),
  )
  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'vue',
      entry: 'start.js',
      files: {
        'start.js': [
          "import { label } from '@opentiny/vue'",
          "document.querySelector('#app').textContent = label",
        ].join('\n'),
        'import-map.json': fixtureImports('vue', { '@opentiny/vue': runtime }),
      },
    }),
  )

  const marker = page.getByTitle('Playground 预览').contentFrame().getByText('来自缓存的组件运行时')
  await expect(marker).toBeVisible()
  await expect
    .poll(() => page.evaluate(async (url) => (await (await caches.match(url))?.text()) ?? '', runtime))
    .toContain('来自缓存的组件运行时')

  available = false
  await page.reload()
  await expect(marker).toBeVisible()
})
