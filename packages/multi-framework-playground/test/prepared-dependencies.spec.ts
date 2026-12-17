import { expect, test } from '@playwright/test'
import { createPlaygroundUrl } from '../scripts/project-url.mjs'
import { makeProjectLink } from '../src/project-link.mjs'
import { fixtureImports } from './fixture-project'

test('固定版本 ECharts 由主页面缓存，沙箱可在 CDN 不可用时刷新', async ({ page, baseURL }) => {
  await page.route('https://esm.sh/**', (route) => route.abort('internetdisconnected'))
  const artifacts: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/vendor/dependencies/')) artifacts.push(request.url())
  })
  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'vue',
      entry: 'start.js',
      files: {
        'start.js': [
          "import { init, version } from 'echarts'",
          "const app = document.querySelector('#app')",
          "app.style.cssText = 'width: 300px; height: 170px'",
          "init(app, undefined, { renderer: 'svg' }).setOption({ xAxis: { data: ['A'] }, yAxis: {}, series: [{ type: 'bar', data: [2] }] })",
          'app.setAttribute("aria-label", version)',
        ].join('\n'),
        'import-map.json': fixtureImports('vue', { echarts: 'https://esm.sh/echarts@5.6.0?bundle&target=es2022' }),
      },
    }),
  )

  const preview = page.getByTitle('Playground 预览').contentFrame().locator('#app')
  await expect(preview).toHaveAttribute('aria-label', '5.6.0')
  await expect(preview.locator('svg')).toBeVisible()
  expect(artifacts.length).toBeGreaterThan(0)
  const coldRequests = [...artifacts]
  await expect(page.getByTitle('Playground 预览')).toHaveAttribute('sandbox', 'allow-scripts')
  await page.reload()
  await expect(preview).toHaveAttribute('aria-label', '5.6.0')
  await expect(preview.locator('svg')).toBeVisible()
  expect(artifacts).toEqual(coldRequests)
})

const layoutProject = {
  framework: 'vue',
  tinyRobotVersion: 'latest',
  entry: 'App.vue',
  componentExport: 'default',
  files: {
    'App.vue': `<script setup>
import { TrLayout as Layout } from '@opentiny/tiny-robot'
</script>
<template><Layout><template #main>预构建布局</template></Layout></template>`,
  },
} as const

test('TinyRobot 的 latest 匹配发布版本时，只加载当前导入的组件', async ({ page, baseURL }) => {
  const latest = /^https:\/\/esm\.sh\/@opentiny\/tiny-robot@latest\?/
  await page.route('https://esm.sh/**', (route) => route.abort('internetdisconnected'))
  await page.route(latest, (route) => {
    if (route.request().method() !== 'HEAD') return route.abort('internetdisconnected')
    return route.fulfill({
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Expose-Headers': 'X-ESM-Path',
        'X-ESM-Path': '/@opentiny/tiny-robot@1.1.0/es2022/tiny-robot.bundle.mjs',
      },
    })
  })
  const artifacts: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/vendor/dependencies/')) artifacts.push(request.url())
  })
  await page.goto(await createPlaygroundUrl(baseURL!, layoutProject))
  const frame = page.getByTitle('Playground 预览').contentFrame()
  await expect(frame.getByText('预构建布局')).toBeVisible()
  expect(artifacts.length).toBeGreaterThan(0)
  const coldRequests = [...artifacts]
  await page.reload()
  await expect(frame.getByText('预构建布局')).toBeVisible()
  expect(artifacts).toEqual(coldRequests)
})

test('TinyRobot 的 latest 指向其他版本时，使用项目声明的 CDN 模块', async ({ page, baseURL }) => {
  await page.route(/^https:\/\/esm\.sh\/@opentiny\/tiny-robot@latest\?/, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Expose-Headers': 'X-ESM-Path',
        'X-ESM-Path': '/@opentiny/tiny-robot@2.0.0/es2022/tiny-robot.bundle.mjs',
      },
      body: "import { h } from 'vue'; export const TrLayout = (_, { slots }) => h('main', { 'data-release': '2.0.0' }, slots.main());",
    }),
  )
  await page.goto(await createPlaygroundUrl(baseURL!, layoutProject))
  const frame = page.getByTitle('Playground 预览').contentFrame()
  await expect(frame.locator('main[data-release="2.0.0"]')).toHaveText('预构建布局')
})
