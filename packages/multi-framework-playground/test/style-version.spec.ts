import { expect, test } from '@playwright/test'
import { createVueDemoUrl } from '../scripts/vue-demo.mjs'
import { readProjectSnapshot } from '../src/project-link.mjs'

test('刷新复用外部样式及同源子样式，保留 CSS layer', async ({ page, baseURL }) => {
  const origin = 'https://styles.example'
  const root = origin + '/theme/base.css'
  const child = origin + '/theme/parts/text.css'
  let online = true
  const offlineRequests: string[] = []
  await page.context().route(origin + '/**', (route) => {
    const url = route.request().url()
    if (!online) {
      offlineRequests.push(url)
      return route.abort('internetdisconnected')
    }
    return route.fulfill({
      contentType: 'text/css',
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Expose-Headers': '*',
        'Cache-Control': 'public, max-age=120',
      },
      body: url === root ? '@import "./parts/text.css";' : '.label { color: navy } .accent { color: teal }',
    })
  })
  await page.goto(
    await createVueDemoUrl(baseURL!, {
      entry: 'App.vue',
      stylesheet: 'style.css',
      files: {
        'App.vue': '<template><p class="label">复用样式</p><p class="accent">覆盖图层</p></template>',
        'style.css': `@import "${root}" layer(base); .accent { color: tomato }`,
      },
    }),
  )
  const frame = page.getByTitle('Playground 预览')
  const preview = frame.contentFrame()
  await expect(preview.getByText('复用样式')).toHaveCSS('color', 'rgb(0, 0, 128)')
  await expect(preview.getByText('覆盖图层')).toHaveCSS('color', 'rgb(255, 99, 71)')
  await expect
    .poll(() =>
      page.evaluate(
        async (urls) => {
          const keys = await Promise.all(
            (await caches.keys()).map(async (name) =>
              (await (await caches.open(name)).keys()).map((request) => decodeURIComponent(request.url)),
            ),
          )
          return urls.every((url) => keys.flat().some((key) => key.includes(url)))
        },
        [root, child],
      ),
    )
    .toBe(true)
  online = false
  await page.reload()
  await expect(preview.getByText('复用样式')).toHaveCSS('color', 'rgb(0, 0, 128)')
  await expect(preview.getByText('覆盖图层')).toHaveCSS('color', 'rgb(255, 99, 71)')
  await expect(frame).toHaveAttribute('sandbox', 'allow-scripts')
  expect(offlineRequests).toEqual([])
})

test('TinyRobot 显示 latest 的实际版本，切换版本时同步更新子包与样式', async ({ page, baseURL }) => {
  const version = '1.1.1-rc.3'
  const latest = '1.1.0'
  const latestLabel = 'latest (' + latest + ')'
  const directImport = 'https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@latest/dist/index.js'
  const releaseUrl = directImport.replace('@latest/', '@' + version + '/')
  const packages = ['tiny-robot', 'tiny-robot-chat', 'tiny-robot-kit', 'tiny-robot-svgs']
  await page.route('https://data.jsdelivr.com/v1/package/npm/@opentiny/tiny-robot**', (route) =>
    route.fulfill({
      json: {
        tags: { latest },
        versions: [version, latest, ...(route.request().url().endsWith('/tiny-robot') ? ['1.2.0'] : [])],
      },
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  )
  await page.route('https://esm.sh/@opentiny/tiny-robot**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: `export const label = "${route.request().url().includes(version) ? version : '1.1.0'}"`,
    }),
  )
  await page.context().route('https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot**', (route) => {
    const url = route.request().url()
    return route.fulfill({
      contentType: url.endsWith('.css') ? 'text/css' : 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: url.endsWith('.css') ? '' : `export const label = "${url === releaseUrl ? version : latest}"`,
    })
  })
  await page.goto(
    await createVueDemoUrl(baseURL!, {
      entry: 'App.vue',
      tinyRobotVersion: 'latest',
      stylesheet: 'style.css',
      files: {
        'App.vue': `<script setup>import { label } from '${directImport}'</script><template><p>{{ label }}</p></template>`,
        'style.css': '@import "https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@latest/dist/style.css" layer(base);',
      },
      imports: {
        custom: 'https://custom.example/index.js',
        [directImport]: directImport,
        '@opentiny/tiny-robot-kit': 'https://custom.example/kit.js',
      },
    }),
  )
  const picker = page.getByRole('button', { name: 'TinyRobot 版本', exact: true })
  await expect(picker).toHaveText(latestLabel)
  await picker.click()
  const dialog = page.getByRole('group', { name: 'TinyRobot 版本', exact: true })
  await expect(dialog.getByRole('button', { name: latestLabel, exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: version, exact: true }).click()
  const frame = page.getByTitle('Playground 预览').contentFrame()
  await expect(frame.getByText(version, { exact: true })).toBeVisible()
  await expect
    .poll(async () => {
      const project = await readProjectSnapshot(new URL(page.url()).hash)
      const { imports } = JSON.parse(project.files['import-map.json'])
      return {
        matching: packages.filter((name) => imports['@opentiny/' + name].includes('@' + version)),
        custom: imports.custom,
        direct: imports[directImport],
        css: project.files['style.css'],
      }
    })
    .toMatchObject({
      matching: packages,
      custom: 'https://custom.example/index.js',
      direct: releaseUrl,
      css: expect.stringContaining('tiny-robot@' + version),
    })
  await page.reload()
  await expect(picker).toHaveText(version)
  await expect(frame.getByText(version, { exact: true })).toBeVisible()
  await picker.click()
  await dialog.getByRole('button', { name: latestLabel, exact: true }).click()
  await expect(picker).toHaveText(latestLabel)
  await expect(frame.getByText(latest, { exact: true })).toBeVisible()
  await expect
    .poll(async () => {
      const project = await readProjectSnapshot(new URL(page.url()).hash)
      return JSON.parse(project.files['import-map.json']).imports['@opentiny/tiny-robot']
    })
    .toContain('@latest?')
})

test('禁止存储的 HTTPS 样式刷新后读取新内容', async ({ page, baseURL }) => {
  const stylesheet = 'https://styles.example/live.css'
  let color = 'navy'
  await page.context().route(stylesheet, (route) =>
    route.fulfill({
      contentType: 'text/css',
      headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' },
      body: `p { color: ${color} }`,
    }),
  )
  await page.goto(
    await createVueDemoUrl(baseURL!, {
      entry: 'App.vue',
      stylesheet: 'style.css',
      files: {
        'App.vue': '<template><p>实时样式</p></template>',
        'style.css': `@import "${stylesheet}";`,
      },
    }),
  )
  const label = page.getByTitle('Playground 预览').contentFrame().getByText('实时样式')
  await expect(label).toHaveCSS('color', 'rgb(0, 0, 128)')
  color = 'teal'
  await page.reload()
  await expect(label).toHaveCSS('color', 'rgb(0, 128, 128)')
})

for (const { name, type, body } of [
  {
    name: 'HTTP 指定的 Latin-1',
    type: 'text/css; charset=iso-8859-1',
    body: Buffer.from('p::before { content: "café"; }', 'latin1'),
  },
  {
    name: '@charset 声明的 UTF-16',
    type: 'text/css',
    body: Buffer.from('@charset "UTF-16LE"; p::before { content: "café"; }'),
  },
]) {
  test(`刷新复用 ${name} 样式时保留实际显示的字符`, async ({ page, baseURL }) => {
    const url = 'https://styles.example/encoded.css'
    let online = true
    await page.context().route(url, (route) =>
      online
        ? route.fulfill({
            contentType: type,
            headers: {
              'Access-Control-Allow-Origin': '*',
              'Access-Control-Expose-Headers': '*',
              'Cache-Control': 'public, max-age=120',
            },
            body,
          })
        : route.abort('internetdisconnected'),
    )
    await page.goto(
      await createVueDemoUrl(baseURL!, {
        entry: 'App.vue',
        stylesheet: 'style.css',
        files: {
          'App.vue': '<template><p>样式编码</p></template>',
          'style.css': '@import "' + url + '";',
        },
      }),
    )
    const text = page.getByTitle('Playground 预览').contentFrame().getByText('样式编码')
    const beforeContent = () => text.evaluate((el) => getComputedStyle(el, '::before').content)
    await expect.poll(beforeContent).toBe('"café"')
    const cacheKey = 'https://playground.invalid/stylesheet-cache/' + encodeURIComponent(url)
    await expect.poll(() => page.evaluate(async (key) => !!(await caches.match(key)), cacheKey)).toBe(true)
    online = false
    await page.reload()
    await expect.poll(beforeContent).toBe('"café"')
  })
}

for (const childCanCache of [true, false]) {
  test(childCanCache ? '缓存子样式继承父样式编码' : '子样式须联网时保留父样式的编码', async ({ page, baseURL }) => {
    const origin = 'https://styles.example'
    const parent = origin + '/parent.css'
    const child = origin + '/child.css'
    let online = true
    await page.context().route(origin + '/**', (route) => {
      const isParent = route.request().url() === parent
      if (!online) return route.abort('internetdisconnected')
      return route.fulfill({
        contentType: isParent ? 'text/css; charset=windows-1252' : 'text/css',
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Expose-Headers': '*',
          'Cache-Control': isParent || childCanCache ? 'public, max-age=120' : 'no-store',
        },
        body: isParent ? '@import "./child.css";' : Buffer.from('p::before { content: "café"; }', 'latin1'),
      })
    })
    await page.goto(
      await createVueDemoUrl(baseURL!, {
        entry: 'App.vue',
        stylesheet: 'style.css',
        files: {
          'App.vue': '<template><p>嵌套样式</p></template>',
          'style.css': '@import "' + parent + '";',
        },
      }),
    )
    const text = page.getByTitle('Playground 预览').contentFrame().getByText('嵌套样式')
    const beforeContent = () => text.evaluate((el) => getComputedStyle(el, '::before').content)
    await expect.poll(beforeContent).toBe('"café"')
    const lastCachedUrl = childCanCache ? child : parent
    const key = 'https://playground.invalid/stylesheet-cache/' + encodeURIComponent(lastCachedUrl)
    await expect.poll(() => page.evaluate(async (key) => !!(await caches.match(key)), key)).toBe(true)
    if (childCanCache) online = false
    await page.reload()
    await expect.poll(beforeContent).toBe('"café"')
  })
}
