import { expect, test } from '@playwright/test'
import { createPlaygroundUrl } from '../scripts/project-url.mjs'
import { readProjectSnapshot } from '../src/project-link.mjs'

const layoutProject = {
  framework: 'vue',
  tinyRobotVersion: 'latest',
  entry: 'App.vue',
  componentExport: 'default',
  files: {
    'App.vue': `<script setup>
import { TrLayout as Layout } from '@opentiny/tiny-robot'
</script>
<template><Layout><template #main>共享布局</template></Layout></template>`,
  },
} as const

test('TinyRobot 的 latest 从项目 CDN 加载，并可在 CDN 暂时不可用时刷新', async ({ page, baseURL }) => {
  const link = await createPlaygroundUrl(baseURL!, layoutProject)
  const snapshot = await readProjectSnapshot(new URL(link).hash)
  const url: string = JSON.parse(snapshot.files['import-map.json']).imports['@opentiny/tiny-robot']
  let online = true
  await page.route(
    (candidate) => candidate.href === url,
    (route) =>
      online
        ? route.fulfill({
            contentType: 'text/javascript',
            headers: {
              'Access-Control-Allow-Origin': '*',
              'Access-Control-Expose-Headers': '*',
              'Cache-Control': 'public, max-age=120',
            },
            body: "import { h } from 'vue'; export const TrLayout = (_, { slots }) => h('main', { 'data-release': '2.0.0' }, slots.main());",
          })
        : route.abort('internetdisconnected'),
  )
  await page.goto(link)
  const layout = page.getByTitle('Playground 预览').contentFrame().locator('main[data-release="2.0.0"]')
  await expect(layout).toHaveText('共享布局')
  await expect.poll(() => page.evaluate(async (url) => !!(await caches.match(url)), url)).toBe(true)
  online = false
  await page.reload()
  await expect(layout).toHaveText('共享布局')
})
