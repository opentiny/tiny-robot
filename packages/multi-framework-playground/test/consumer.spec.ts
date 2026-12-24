import { expect, test, type BrowserContext, type Page } from '@playwright/test'

import { bundledRuntimes, createDemoUrl } from '../scripts/demo-project.mjs'
import { makeProjectLink, readProjectSnapshot } from '../src/project-link.mjs'
import { fixtureImports, fixtureLink } from './fixture-project'

const localLabel = '消费项目的辅助文件'
const moduleLabel = '映射模块提供的数据'
const dependencyRoot = 'https://playground-deps.example/demo-package/'
const sourceEditor = (page: Page) => page.getByRole('textbox', { name: '源码' })
const preview = (page: Page) => page.getByTitle('Playground 预览').contentFrame()
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true })

async function serveDependency(context: BrowserContext) {
  await context.route(dependencyRoot + 'format.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
      body: 'export const label = ' + JSON.stringify(moduleLabel),
    }),
  )
}

for (const framework of ['vue', 'react', 'angular'] as const) {
  test(`${framework} 直链加载多文件项目，并编译编辑后的第三方导入`, async ({ page, context }) => {
    await serveDependency(context)
    await page.goto(await fixtureLink(framework))
    await expect(
      page.getByText({ vue: 'Vue', react: 'React', angular: 'Angular' }[framework], { exact: true }),
    ).toBeVisible()
    await expect(preview(page).getByText(localLabel)).toBeVisible()

    const usePrefix = framework === 'react'
    const imports = usePrefix ? { 'demo-package/': dependencyRoot } : { 'demo-package': dependencyRoot + 'format.js' }
    await tab(page, 'import-map.json').click()
    const source = sourceEditor(page)
    await expect(source).toContainText('vendor/' + framework)
    await source.press('ControlOrMeta+a')
    await page.keyboard.insertText(fixtureImports(framework, imports as Record<string, string>))

    await tab(page, 'shared/label.ts').click()
    await expect(source).toContainText(localLabel)
    const specifier = usePrefix ? 'demo-package/format.js' : 'demo-package'
    await source.press('ControlOrMeta+a')
    await page.keyboard.insertText(`export { label } from '${specifier}'`)
    await expect(preview(page).getByText(moduleLabel)).toBeVisible()
  })
}

test('从框架入口在新标签页打开其他 Playground 并保留当前草稿', async ({ page }) => {
  await page.goto(await fixtureLink())
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  const initial = page.url()
  const brokenDraft = '<script setup>const draft = ;</script><template>原标签页的草稿</template>'
  await sourceEditor(page).fill(brokenDraft)
  await expect(page.getByRole('region', { name: '预览问题' })).toBeVisible()

  const switcher = page.getByRole('button', { name: '打开其他框架的 Playground' })
  await expect(switcher).toBeVisible()
  await switcher.focus()
  await switcher.press('Enter')
  const react = page.getByRole('link', { name: '在新标签页打开 React Playground' })
  await expect(react).toBeVisible()
  await react.focus()
  await react.press('Escape')
  await expect(switcher).toBeFocused()
  await expect(react).toBeHidden()

  for (const [name, entry] of [
    ['React', 'Counter.tsx'],
    ['Angular', 'counter.component.ts'],
  ] as const) {
    await switcher.click()
    const link = page.getByRole('link', { name: `在新标签页打开 ${name} Playground` })
    const [popup] = await Promise.all([page.waitForEvent('popup'), link.click()])
    try {
      await expect(popup.getByRole('heading', { name: `TinyRobot Playground · ${name}` })).toBeVisible()
      await expect(tab(popup, entry)).toBeVisible()
      const counter = preview(popup).getByRole('button', { name: '点击次数：0' })
      await counter.click()
      await expect(preview(popup).getByRole('button', { name: '点击次数：1' })).toBeVisible()
    } finally {
      await popup.close()
    }
  }
  await expect(page).toHaveURL(initial)
  await expect(sourceEditor(page)).toContainText('原标签页的草稿')
})

test('React 组件入口挂载链接指定的具名导出', async ({ page, baseURL }) => {
  await page.goto(
    await createDemoUrl(baseURL!, {
      framework: 'react',
      entry: 'App.tsx',
      componentExport: 'Compact',
      files: {
        'App.tsx': `export default function App() { return <p>默认视图</p> }
export function Compact() { return <p>紧凑视图</p> }`,
      },
    }),
  )
  await expect(preview(page).getByText('紧凑视图')).toBeVisible()
  await expect(tab(page, 'App.tsx')).toHaveAttribute('aria-selected', 'true')
})

test('Angular 组件入口要求 standalone 组件', async ({ page, baseURL }) => {
  await page.goto(
    await createDemoUrl(baseURL!, {
      framework: 'angular',
      entry: 'app.component.ts',
      componentExport: 'App',
      files: {
        'app.component.ts':
          "import { Component } from '@angular/core'; @Component({standalone: false, template: '<p>根组件</p>'}) export class App {}",
      },
    }),
  )
  await expect(page.getByRole('region', { name: '预览问题' })).toContainText('Angular 入口必须是 standalone 组件')
})

test('独立部署在子目录时，目录地址和 index.html 读取同一项目链接', async ({ page }) => {
  await page.route(/\/playground\//, async (route) => {
    const url = new URL(route.request().url())
    url.pathname = url.pathname.replace(/^\/playground\//, '/')
    await route.fulfill({ response: await route.fetch({ url: url.href }) })
  })

  await page.goto(await fixtureLink('vue', '/playground/'))
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  const initial = page.url()
  await sourceEditor(page).fill('<template><p>来自独立子目录</p></template>')
  await expect(preview(page).getByText('来自独立子目录')).toBeVisible()
  await expect.poll(() => page.url()).not.toBe(initial)

  const saved = new URL(page.url())
  saved.pathname += 'index.html'
  await page.goto(saved.href)
  await expect(sourceEditor(page)).toContainText('来自独立子目录')
  await expect(preview(page).getByText('来自独立子目录')).toBeVisible()
})

test('可选 openFile 只选择初始标签，自动保存保留 URL 里的 title 和 openFile', async ({ page }) => {
  const metadata = { title: '可选项目标题', openFile: 'shared/label.ts' }
  await page.goto(await fixtureLink('vue', '/', metadata))
  await expect(tab(page, metadata.openFile)).toHaveAttribute('aria-selected', 'true')
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  await tab(page, 'Counter.vue').click()
  await sourceEditor(page).fill('<template><p>更新入口</p></template>')
  await expect(preview(page).getByText('更新入口')).toBeVisible()
  await expect
    .poll(async () => {
      const snapshot = await readProjectSnapshot(new URL(page.url()).hash)
      return snapshot.files['Counter.vue']
    })
    .toContain('更新入口')
  const saved = await readProjectSnapshot(new URL(page.url()).hash)
  expect(saved).toMatchObject(metadata)
  await page.reload()
  await expect(tab(page, metadata.openFile)).toHaveAttribute('aria-selected', 'true')
  await expect(preview(page).getByText('更新入口')).toBeVisible()
})

test('有效编辑未写入 URL 时，立即刷新重新加载链接里的源码', async ({ page }) => {
  await page.clock.install()
  await page.goto(await fixtureLink())
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  const url = page.url()
  await page.clock.pauseAt(new Date(Date.now() + 1_000))
  await sourceEditor(page).fill('<template><p>尚未写入链接</p></template>')
  await expect(page).toHaveURL(url)
  await page.reload()
  await page.clock.resume()
  await expect(sourceEditor(page)).toContainText("import { label } from './shared/label'")
  await expect(preview(page).getByText(localLabel)).toBeVisible()
})

test('独立应用可从 URL 直接运行自定义启动脚本', async ({ page, baseURL }) => {
  const project = {
    framework: 'vue',
    entry: 'start.ts',
    files: {
      'start.ts': "import { label } from './label'; document.querySelector('#app')!.textContent = label",
      'label.ts': "export const label = '由 URL 中的启动脚本渲染'",
      'import-map.json': '{"imports": {}}',
    },
  } as const
  await page.goto(await makeProjectLink(new URL(baseURL!), project))
  await expect(tab(page, 'start.ts')).toHaveAttribute('aria-selected', 'true')
  await expect(preview(page).getByText('由 URL 中的启动脚本渲染')).toBeVisible()
  await expect(preview(page).locator('body')).toHaveCSS('margin', '0px')
})

test('错误的 URL 显示加载错误，切换到有效链接后可正常运行', async ({ page }) => {
  await page.goto('/#code=v2.incomplete')
  await expect(page.getByRole('alert')).toContainText('无法打开 Playground 项目')
  await page.goto(await fixtureLink())
  await expect(preview(page).getByText(localLabel)).toBeVisible()
})

test('React 默认导入可以在 JSX 预览中驱动状态更新', async ({ page }) => {
  await page.goto(await fixtureLink('react'))
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  const source = sourceEditor(page)
  await source.press('ControlOrMeta+a')
  await page.keyboard.insertText(
    [
      "import React from 'react'",
      'export default function Counter() {',
      '  const [count, setCount] = React.useState(0)',
      '  return <button onClick={() => setCount(count + 1)}>计数 {count}</button>',
      '}',
    ].join('\n'),
  )

  await preview(page).getByRole('button', { name: '计数 0' }).click({ timeout: 5000 })
  await expect(preview(page).getByRole('button', { name: '计数 1' })).toBeVisible()
})

test('手机上切换源码与预览后保留已编辑文件', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(await fixtureLink())
  const panels = page.getByRole('group', { name: '工作区视图' })
  const source = panels.getByRole('button', { name: '源码' })
  const output = panels.getByRole('button', { name: '预览' })
  await expect(output).toHaveAttribute('aria-pressed', 'true')
  await expect(preview(page).getByText(localLabel)).toBeVisible()

  await source.click()
  await sourceEditor(page).fill('<template><p>来自手机编辑</p></template>')
  await output.click()
  await expect(preview(page).getByText('来自手机编辑')).toBeVisible()
  await source.click()
  await expect(tab(page, 'Counter.vue')).toHaveAttribute('aria-selected', 'true')
  await expect(sourceEditor(page)).toContainText('来自手机编辑')
  expect(await page.locator('html').evaluate((html) => html.scrollWidth)).toBe(390)
})

test('桌面可以拖动分隔线，再用方向键调整源码区宽度', async ({ page }) => {
  await page.goto(await fixtureLink())
  const source = page.getByRole('region', { name: '源码' })
  const divider = page.getByRole('separator', { name: '调整源码和预览宽度' })
  await divider.hover()
  await expect(divider).toBeVisible()
  const initial = (await source.boundingBox())!.width
  const { x, y, width, height } = (await divider.boundingBox())!
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + width / 2 + 90, y + height / 2, { steps: 8 })
  await page.mouse.up()
  await expect.poll(async () => (await source.boundingBox())!.width).toBeGreaterThan(initial + 60)

  const dragged = (await source.boundingBox())!.width
  await divider.press('ArrowLeft')
  await expect.poll(async () => (await source.boundingBox())!.width).toBeLessThan(dragged)
})

test('剪贴板不可用时可手动分享已保存的第三方映射和新增文件', async ({ page, context, browser }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw new DOMException('Clipboard access denied', 'NotAllowedError')
        },
      },
    })
  })
  await serveDependency(context)
  await page.goto(await fixtureLink())
  const source = sourceEditor(page)
  await tab(page, 'import-map.json').click()
  await expect(source).toContainText('vendor/vue')
  const moduleUrl = dependencyRoot + 'format.js'
  await source.fill(fixtureImports('vue', { 'demo-package': moduleUrl }))
  await page.getByRole('button', { name: '添加文件', exact: true }).click()
  const path = page.getByRole('textbox', { name: '文件路径' })
  await path.fill('shared/remote.ts')
  await path.press('Enter')
  await expect(tab(page, 'shared/remote.ts')).toHaveAttribute('aria-selected', 'true')
  await source.fill("export { label } from 'demo-package'")

  await tab(page, 'Counter.vue').click()
  await expect(source).toContainText('./shared/label')
  await source.press('ControlOrMeta+a')
  await page.keyboard.insertText(
    "<script setup>import { label } from './shared/remote'</script>\n<template><p>{{ label }}</p></template>",
  )
  await expect(preview(page).getByText(moduleLabel)).toBeVisible()
  await page.getByRole('button', { name: '复制分享链接' }).click()
  const link = page.getByRole('textbox', { name: '手动复制分享链接' })
  await expect(link).toBeFocused()

  const recipient = await browser.newContext()
  try {
    await serveDependency(recipient)
    const opened = await recipient.newPage()
    await opened.goto(await link.inputValue())
    await expect(preview(opened).getByText(moduleLabel)).toBeVisible()
    await tab(opened, 'import-map.json').click()
    await expect(sourceEditor(opened)).toContainText(moduleUrl)

    await tab(opened, 'shared/remote.ts').click()
    await expect(sourceEditor(opened)).toContainText("from 'demo-package'")
    expect(await link.inputValue()).toBe(page.url())
  } finally {
    await recipient.close()
  }
})

test('连续编辑后自动保存最新源码到链接', async ({ page, browser }) => {
  await page.goto(await fixtureLink())
  const source = sourceEditor(page)
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  await source.fill('<template><p>中间内容</p></template>')
  await source.fill('<template><p>保存后的源码</p></template>')
  await expect(preview(page).getByText('保存后的源码')).toBeVisible()
  await expect
    .poll(async () => {
      const snapshot = await readProjectSnapshot(new URL(page.url()).hash)
      return snapshot.files['Counter.vue']
    })
    .toContain('保存后的源码')
  const saved = page.url()
  const receiver = await browser.newPage()
  try {
    await receiver.goto(saved)
    await expect(sourceEditor(receiver)).toContainText('保存后的源码')
    await expect(preview(receiver).getByText('保存后的源码')).toBeVisible()
    await receiver.reload()
    await expect(preview(receiver).getByText('保存后的源码')).toBeVisible()
  } finally {
    await receiver.close()
  }
})

test('缺少框架映射时保留源码供修复', async ({ page }) => {
  await page.goto(await fixtureLink('react'))
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  await tab(page, 'import-map.json').click()
  await sourceEditor(page).fill('{"imports":{}}')
  await expect(page.getByRole('alert')).toContainText('react')
  await expect(page.getByTitle('Playground 预览')).toBeHidden()
  await sourceEditor(page).fill(fixtureImports('react'))
  await expect(page.getByRole('region', { name: '预览问题' })).toBeHidden()
})

test('Angular 依赖版本冲突可定位并修复', async ({ page }) => {
  await page.goto(await fixtureLink('angular'))
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  await tab(page, 'import-map.json').click()
  await sourceEditor(page).fill(
    fixtureImports('angular', {
      '@angular/compiler': 'https://cdn.jsdelivr.net/npm/@angular/compiler@21.0.0/fesm2022/compiler.mjs',
    }),
  )
  await expect(page.getByRole('alert')).toContainText('@angular/compiler 21.0.0')
  await expect(page.getByRole('alert')).toContainText('@angular/core 20.3.35')
  await page.getByRole('button', { name: 'import-map.json:1:1' }).click()
  await expect(sourceEditor(page)).toBeFocused()
  await expect(page.getByTitle('Playground 预览')).toBeHidden()

  await sourceEditor(page).fill(fixtureImports('angular'))
  await expect(page.getByRole('region', { name: '预览问题' })).toBeHidden()
  await expect(preview(page).getByText(localLabel)).toBeVisible()
})

test('切换 Angular 版本时一并更新已有的框架包映射', async ({ page, baseURL }) => {
  const bundled = '20.3.35'
  const online = '21.2.27'
  const forms = (version: string) => `https://cdn.jsdelivr.net/npm/@angular/forms@${version}/fesm2022/forms.mjs`
  const thirdParty = 'https://example.com/format.js'
  const marker = 'Angular 映射校验通过'
  const cors = { 'access-control-allow-origin': '*' }
  await page.route('https://data.jsdelivr.com/v1/package/npm/@angular/core', (route) =>
    route.fulfill({ json: { versions: [online] }, headers: cors }),
  )
  await page.route('https://data.jsdelivr.com/v1/package/npm/**/flat', (route) =>
    route.fulfill({ json: { files: [] }, headers: cors }),
  )
  await page.route('https://esm.sh/**', (route) => route.abort())
  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'angular',
      entry: 'start.js',
      files: {
        'start.js': `document.querySelector('#app').textContent = '${marker}'`,
        'import-map.json': fixtureImports('angular', { '@angular/forms': forms(bundled), formatter: thirdParty }),
      },
    }),
  )
  await expect(preview(page).getByText(marker)).toBeVisible()

  const picker = page.getByRole('button', { name: 'Angular 版本', exact: true })
  await picker.click()
  await page.getByRole('button', { name: online, exact: true }).click()
  const savedImports = async () =>
    JSON.parse((await readProjectSnapshot(new URL(page.url()).hash)).files['import-map.json']).imports
  await expect.poll(savedImports).toMatchObject({ '@angular/forms': forms(online), formatter: thirdParty })

  await picker.click()
  await page.getByRole('button', { name: `${bundled} · 默认`, exact: true }).click()
  await expect.poll(savedImports).toMatchObject({
    '@angular/forms': forms(bundled),
    '@angular/core': `https://cdn.jsdelivr.net/npm/@angular/core@${bundled}/fesm2022/core.mjs`,
    formatter: thirdParty,
  })
})

for (const [framework, label, pkg, version, mapped] of [
  ['vue', 'Vue', 'vue', '3.5.32', 'https://cdn.jsdelivr.net/npm/vue@3.5.32/dist/vue.esm-browser.prod.js'],
  ['react', 'React', 'react', '19.1.0', 'https://esm.sh/react-dom@19.1.0/client?external=react&target=es2022'],
  [
    'angular',
    'Angular',
    '@angular/core',
    '21.0.0',
    'https://cdn.jsdelivr.net/npm/@angular/compiler@21.0.0/fesm2022/compiler.mjs',
  ],
] as const) {
  test(`展开 ${label} 版本列表后在线加载，预览失败时刷新恢复默认版本`, async ({ page }) => {
    const registry = 'https://data.jsdelivr.com/v1/package/npm/' + pkg
    let requests = 0
    await page.route(registry, (route) => {
      requests++
      return route.fulfill({ json: { versions: [version] }, headers: { 'access-control-allow-origin': '*' } })
    })
    await page.route('https://data.jsdelivr.com/v1/package/npm/**/flat', (route) => route.abort())
    await page.route(/^https:\/\/(cdn\.jsdelivr\.net|esm\.sh)\//, (route) => route.abort())
    await page.goto(await fixtureLink(framework))
    await expect(preview(page).getByText(localLabel)).toBeVisible()
    await tab(page, 'import-map.json').click()
    await sourceEditor(page).fill(fixtureImports(framework, { lodash: 'https://example.com/lodash.js' }))
    const picker = page.getByRole('button', { name: `${label} 版本`, exact: true })
    await expect(picker).toHaveText(`${bundledRuntimes[framework].version} · 默认`)
    expect(requests).toBe(0)
    await picker.press('Enter')
    await page.getByRole('button', { name: version, exact: true }).click()
    await expect(picker).toHaveText(version)
    await expect(sourceEditor(page)).toContainText(mapped)
    await expect(sourceEditor(page)).toContainText('"lodash": "https://example.com/lodash.js"')
    await expect(page.getByRole('region', { name: '预览问题' })).toBeVisible()
    await page.reload()
    await expect(picker).toHaveText(`${bundledRuntimes[framework].version} · 默认`)
    await expect(preview(page).getByText(localLabel)).toBeVisible()
    await tab(page, 'import-map.json').click()
    await expect(sourceEditor(page)).toContainText('vendor/' + framework)
  })
}

test('线上版本列表加载失败时仍可使用默认版本，并重新获取', async ({ page }) => {
  const registry = 'https://data.jsdelivr.com/v1/package/npm/vue'
  let available = false
  await page.route(registry, (route) =>
    route.fulfill({
      status: available ? 200 : 503,
      json: { versions: ['3.5.47', '2.7.16'] },
      headers: { 'access-control-allow-origin': '*' },
    }),
  )
  await page.goto(await fixtureLink())
  const picker = page.getByRole('button', { name: 'Vue 版本', exact: true })
  const options = page.getByRole('group', { name: 'Vue 版本', exact: true })
  const defaultLabel = `${bundledRuntimes.vue.version} · 默认`
  const defaultOption = options.getByRole('button', { name: defaultLabel, exact: true })
  await picker.click()
  await expect(options.getByRole('status')).toHaveText('无法加载版本')
  await expect(defaultOption).toBeVisible()
  await expect(preview(page).getByText(localLabel)).toBeVisible()

  available = true
  await page.getByRole('button', { name: '重试', exact: true }).click()
  await expect(page.getByRole('button', { name: '3.5.47', exact: true })).toBeVisible()
  await defaultOption.click()
  await expect(picker).toBeFocused()
  await expect(picker).toHaveText(defaultLabel)
  await expect(preview(page).getByText(localLabel)).toBeVisible()
})

test('展开版本列表后可按版本号片段搜索', async ({ page }) => {
  await page.route('https://data.jsdelivr.com/v1/package/npm/vue', (route) =>
    route.fulfill({
      json: { versions: ['3.6.0-rc.19', '3.5.47', '3.5.46'] },
      headers: { 'access-control-allow-origin': '*' },
    }),
  )
  await page.goto(await fixtureLink())
  const picker = page.getByRole('button', { name: 'Vue 版本', exact: true })
  const options = page.getByRole('group', { name: 'Vue 版本', exact: true })
  await picker.press('Enter')
  const search = options.getByRole('searchbox', { name: '搜索版本' })
  await expect(search).toBeFocused()
  await search.fill(' RC. ')
  await expect(options.getByRole('button')).toHaveText(['3.6.0-rc.19'])
  await search.fill('默认')
  await expect(options.getByRole('button')).toHaveText([`${bundledRuntimes.vue.version} · 默认`])
  await search.fill('9.9.9')
  await expect(options.getByRole('status')).toHaveText('无匹配版本')
  await search.press('Escape')
  await expect(picker).toBeFocused()
  await picker.click()
  await expect(search).toHaveValue('')
  await expect(options.getByRole('button', { name: '3.5.47', exact: true })).toBeVisible()
})

test('选中的在线版本随 URL 恢复，并可切回默认版本', async ({ page, baseURL }) => {
  const { version, imports } = bundledRuntimes.vue
  const registry = 'https://data.jsdelivr.com/v1/package/npm/vue'
  const runtime = `https://cdn.jsdelivr.net/npm/vue@${version}/dist/vue.esm-browser.prod.js`
  await page.route(registry, (route) =>
    route.fulfill({ json: { versions: [version] }, headers: { 'access-control-allow-origin': '*' } }),
  )
  await page.route(runtime, async (route) => {
    const bundled = await page.request.get(new URL(imports.vue, baseURL!).href)
    await route.fulfill({
      body: await bundled.body(),
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
    })
  })

  await page.goto(await fixtureLink())
  const picker = page.getByRole('button', { name: 'Vue 版本', exact: true })
  const options = page.getByRole('group', { name: 'Vue 版本', exact: true })
  await picker.press('ArrowDown')
  await expect(options.getByRole('button', { name: `${version} · 默认` })).toBeFocused()
  await options.getByRole('button', { name: version, exact: true }).click()
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  await expect
    .poll(async () => (await readProjectSnapshot(new URL(page.url()).hash)).files['import-map.json'])
    .toContain(runtime)

  await page.reload()
  await expect(picker).toHaveText(version)
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  await picker.click()
  await options.getByRole('button', { name: `${version} · 默认` }).click()
  await expect(picker).toHaveText(`${version} · 默认`)
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  await expect
    .poll(async () => (await readProjectSnapshot(new URL(page.url()).hash)).files['import-map.json'])
    .toContain(imports.vue)
})

test('删除被引用的文件时保留 URL，刷新恢复上一个可运行版本', async ({ page }) => {
  await page.clock.install()
  await page.goto(await fixtureLink())
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  const previous = page.url()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: '删除 shared/label.ts', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('./shared/label')
  await expect(page.getByTitle('Playground 预览')).toBeHidden()
  await page.clock.runFor(850)
  await expect(page).toHaveURL(previous)
  await page.getByRole('button', { name: '复制分享链接' }).click()
  await expect(page.getByRole('alert').filter({ hasText: '修复预览问题后再分享' })).toBeVisible()

  await page.reload()
  await expect(page).toHaveURL(previous)
  await expect(tab(page, 'shared/label.ts')).toBeVisible()
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  await expect(page.getByRole('region', { name: '预览问题' })).toBeHidden()
  await sourceEditor(page).fill('<template><p>已修复依赖</p></template>')
  await expect(preview(page).getByText('已修复依赖')).toBeVisible()
  await expect
    .poll(async () => {
      const snapshot = await readProjectSnapshot(new URL(page.url()).hash)
      return snapshot.files['Counter.vue']
    })
    .toContain('已修复依赖')
})

test('预览启动时报运行错误时保留上一个可运行的链接', async ({ page }) => {
  await page.clock.install()
  await page.goto(await fixtureLink())
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  const previous = page.url()
  await sourceEditor(page).fill("<script setup>throw new Error('组件启动失败')</script>\n<template><div /></template>")
  await expect(page.getByRole('alert')).toContainText('组件启动失败')
  await expect(page.getByTitle('Playground 预览')).toBeHidden()
  await page.clock.runFor(850)
  await expect(page).toHaveURL(previous)
})

test('依赖加载超过防抖时间时，预览成功后才保存', async ({ page }) => {
  await page.clock.install()
  await page.goto(await fixtureLink())
  await expect(preview(page).getByText(localLabel)).toBeVisible()
  const previous = page.url()
  const requested = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  const moduleUrl = dependencyRoot + 'slow.js'
  await page.route(moduleUrl, async (route) => {
    requested.resolve()
    await release.promise
    await route.fulfill({
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
      body: "export const label = '依赖加载成功'",
    })
  })

  try {
    await tab(page, 'import-map.json').click()
    await sourceEditor(page).fill(fixtureImports('vue', { 'slow-module': moduleUrl }))
    await tab(page, 'shared/label.ts').click()
    await sourceEditor(page).fill("export { label } from 'slow-module'")
    await requested.promise
    await page.clock.runFor(850)
    await expect(page).toHaveURL(previous)
  } finally {
    release.resolve()
  }
  await expect(preview(page).getByText('依赖加载成功')).toBeVisible()
  await expect
    .poll(async () => {
      const snapshot = await readProjectSnapshot(new URL(page.url()).hash)
      return snapshot.files['shared/label.ts']
    })
    .toBe("export { label } from 'slow-module'")
})

async function waitForSourceMapModules(page: Page, urls: string[]) {
  await Promise.all(
    urls.map(async (url) => {
      const response = await page.waitForResponse(
        (candidate) => candidate.url() === url && candidate.request().resourceType() === 'fetch',
      )
      await response.finished()
    }),
  )
}

for (const angular of ['21.2.27', '22.3.3']) {
  test(`Angular ${angular} 预览可加载框架及依赖的源码映射`, async ({ page, baseURL }) => {
    const metadata = 'https://data.jsdelivr.com/v1/package/npm/'
    const cdn = 'https://cdn.jsdelivr.net/npm/'
    const esm = 'https://esm.sh/'
    const cors = { 'access-control-allow-origin': '*' }
    await page.route(metadata + '@angular/core', (route) =>
      route.fulfill({ json: { versions: [angular] }, headers: cors }),
    )
    const core = cdn + `@angular/core@${angular}/fesm2022/`
    const common = cdn + `@angular/common@${angular}/fesm2022/`
    const rxjs = esm + 'rxjs@7.8.2'
    const tslibAlias = esm + 'tslib@%5E2.1.0?target=es2022'
    const tslib = esm + 'tslib@2.9.1/es2022/tslib.mjs'
    const modules = {
      [core + 'core.mjs']: ['./_effect-chunk.mjs', 'rxjs'],
      [core + '_effect-chunk.mjs']: [],
      [common + 'common.mjs']: ['@angular/core'],
      [common + 'http.mjs']: ['@angular/common'],
      [cdn + `@angular/compiler@${angular}/fesm2022/compiler.mjs`]: [],
      [cdn + `@angular/platform-browser@${angular}/fesm2022/platform-browser.mjs`]: ['@angular/common/http'],
      [rxjs + '/es2022/rxjs.mjs']: [tslibAlias],
      [rxjs + '/es2022/operators.mjs']: ['./dist/esm/internal/operators/map.mjs'],
      [rxjs + '/es2022/dist/esm/internal/operators/map.mjs']: [rxjs + '?target=es2022'],
      [tslib]: [],
    }
    const aliases = {
      [rxjs + '?target=es2022']: [rxjs + '/es2022/rxjs.mjs'],
      [rxjs + '/operators?target=es2022']: [rxjs + '/es2022/operators.mjs'],
      [tslibAlias]: [tslib],
    }
    await page.route(/^https:\/\/(cdn\.jsdelivr\.net|esm\.sh)\//, (route) => {
      const url = route.request().url()
      if (url.endsWith('.map')) return route.fulfill({ json: { version: 3 }, headers: cors })
      const imports = (modules[url] ?? aliases[url] ?? []).map((name) => `import "${name}";\n`).join('')
      const sourceMap = Object.hasOwn(modules, url) ? `//# sourceMappingURL=${url.split('/').at(-1)}.map` : ''
      return route.fulfill({ contentType: 'text/javascript', body: imports + sourceMap, headers: cors })
    })
    await page.goto(
      await makeProjectLink(new URL(baseURL!), {
        framework: 'angular',
        entry: 'start.js',
        files: {
          'start.js': "document.querySelector('#app').textContent = 'Angular 调试预览'",
          'import-map.json': fixtureImports('angular'),
        },
      }),
    )
    const marker = preview(page).getByText('Angular 调试预览', { exact: true })
    await expect(marker).toBeVisible()
    const picker = page.getByRole('button', { name: 'Angular 版本', exact: true })
    await picker.click()
    await page.getByRole('button', { name: angular, exact: true }).click()
    await expect(picker).toHaveText(angular)
    const source = (label: string) =>
      [
        "import '@angular/compiler'",
        "import '@angular/platform-browser'",
        "import 'rxjs/operators'",
        `document.querySelector('#app').textContent = '${label}'`,
      ].join('\n')
    await Promise.all([
      waitForSourceMapModules(page, Object.keys(modules)),
      sourceEditor(page).fill(source('Angular 调试预览')),
    ])
    await expect
      .poll(async () => (await readProjectSnapshot(new URL(page.url()).hash)).files['import-map.json'])
      .toContain(`@angular/core@${angular}`)
    await sourceEditor(page).fill(source('Angular 调试预览已重建'))
    const rebuilt = preview(page).getByText('Angular 调试预览已重建', { exact: true })
    await expect(rebuilt).toBeVisible()
    const sourceMaps = Object.keys(modules).map((url) => url + '.map')
    const responses = await rebuilt.evaluate(async (_, urls) => {
      return Promise.all(urls.map(async (url) => ({ url, status: (await fetch(url).catch(() => undefined))?.status })))
    }, sourceMaps)
    expect(responses).toEqual(sourceMaps.map((url) => ({ url, status: 200 })))
    const moduleFetchAllowed = await rebuilt.evaluate(
      async (_, url) =>
        fetch(url).then(
          () => true,
          () => false,
        ),
      cdn + `@angular/core@${angular}/fesm2022/core.mjs`,
    )
    expect(moduleFetchAllowed).toBe(false)
  })
}

for (const [react, schedulerRange, scheduler, schedulerEntry] of [
  ['18.3.1', '0.23.0', '0.23.2', 'main'],
  ['19.1.0', '0.26.0', '0.26.0', 'client'],
  ['19.3.1', '0.28.0', '0.28.0', 'client'],
] as const) {
  test(`React ${react} 允许加载对应的源码映射，包括 Scheduler`, async ({ page, baseURL }) => {
    const cdn = 'https://esm.sh'
    const options = '?external=react&target=es2022'
    const dom = `${cdn}/react-dom@${react}`
    const schedulerAlias = `/scheduler@^${schedulerRange}?target=es2022`
    const schedulerModule = `/scheduler@${scheduler}/es2022/scheduler.mjs`
    const cors = { 'access-control-allow-origin': '*' }
    const sourceMaps = [
      `${cdn}/react@${react}/es2022/react.mjs.map`,
      `${cdn}/react@${react}/X-ZXJlYWN0/es2022/jsx-runtime.mjs.map`,
      `${dom}/X-ZXJlYWN0/es2022/react-dom.mjs.map`,
      `${dom}/X-ZXJlYWN0/es2022/client.mjs.map`,
      cdn + schedulerModule + '.map',
    ]
    const aliases = new Map([
      [`${cdn}/react@${react}?target=es2022`, [sourceMaps[0].slice(0, -4)]],
      [`${cdn}/react@${react}/jsx-runtime${options}`, [sourceMaps[1].slice(0, -4)]],
      [dom + options, [sourceMaps[2].slice(0, -4), ...(schedulerEntry === 'main' ? [schedulerAlias] : [])]],
      [
        dom + '/client' + options,
        [sourceMaps[3].slice(0, -4), dom + options, ...(schedulerEntry === 'client' ? [schedulerAlias] : [])],
      ],
      [cdn + schedulerAlias, [schedulerModule]],
    ])
    await page.route(/^https:\/\/(esm\.sh|example\.com)\//, (route) => {
      const url = route.request().url()
      if (url.endsWith('.map')) return route.fulfill({ json: { version: 3 }, headers: cors })
      const normalized = new URL(url)
      const alias = normalized.origin + decodeURIComponent(normalized.pathname) + normalized.search
      const imports = (aliases.get(alias) ?? []).map((name) => `import "${name}";\n`).join('')
      const sourceMap = sourceMaps.includes(url + '.map')
        ? `//# sourceMappingURL=${normalized.pathname.split('/').at(-1)}.map`
        : ''
      return route.fulfill({ contentType: 'text/javascript', headers: cors, body: imports + sourceMap })
    })
    const source = (label: string) =>
      [
        "import 'react'",
        "import 'react-dom/client'",
        "import 'react/jsx-runtime'",
        `document.querySelector('#app').textContent = '${label}'`,
      ].join('\n')
    const link = await makeProjectLink(new URL(baseURL!), {
      framework: 'react',
      entry: 'start.js',
      files: {
        'start.js': source('源码映射测试'),
        'import-map.json': JSON.stringify({
          imports: {
            react: `${cdn}/react@${react}?target=es2022`,
            'react-dom/client': dom + '/client' + options,
            'react/jsx-runtime': `${cdn}/react@${react}/jsx-runtime${options}`,
          },
        }),
      },
    })
    await Promise.all([
      waitForSourceMapModules(
        page,
        sourceMaps.map((url) => url.slice(0, -4)),
      ),
      page.goto(link),
    ])
    await sourceEditor(page).fill(source('源码映射测试已重建'))
    const marker = preview(page).getByText('源码映射测试已重建', { exact: true })
    await expect(marker).toBeVisible()
    const loaded = await marker.evaluate(async (_, urls) => {
      return Promise.all(
        urls.map(async (url) => {
          const response = await fetch(url).catch(() => undefined)
          return { url, version: response?.ok ? (await response.json()).version : null }
        }),
      )
    }, sourceMaps)
    expect(loaded).toEqual(sourceMaps.map((url) => ({ url, version: 3 })))

    const blocked = await marker.evaluate(
      async (_, urls) => {
        const results = await Promise.allSettled(urls.map((url) => fetch(url)))
        return results.map(({ status }) => status)
      },
      [cdn + schedulerModule, cdn + '/scheduler@0.0.0/es2022/scheduler.mjs.map', 'https://example.com/'],
    )
    expect(blocked).toEqual(['rejected', 'rejected', 'rejected'])
  })
}

test('React 浮层的 react-dom 映射跟随框架版本切换并可恢复默认版本', async ({ page, baseURL }) => {
  const bundled = bundledRuntimes.react.imports.react
  await page.route('https://data.jsdelivr.com/v1/package/npm/react', (route) =>
    route.fulfill({ json: { versions: ['19.1.0'] }, headers: { 'access-control-allow-origin': '*' } }),
  )
  await page.route('https://esm.sh/**', (route) => route.abort())
  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'react',
      entry: 'start.js',
      files: {
        'start.js':
          "import { createPortal } from 'react-dom'; document.querySelector('#app').textContent = typeof createPortal",
        'import-map.json': fixtureImports('react', { 'react-dom': bundled }),
      },
    }),
  )
  await expect(preview(page).getByText('function')).toBeVisible()
  const picker = page.getByRole('button', { name: 'React 版本' })
  await tab(page, 'import-map.json').click()
  await picker.click()
  await page.getByRole('button', { name: '19.1.0', exact: true }).click()
  await expect(sourceEditor(page)).toContainText('https://esm.sh/react-dom@19.1.0?external=react&target=es2022')
  await picker.click()
  await page.getByRole('button', { name: /默认/ }).click()
  await expect(preview(page).getByText('function')).toBeVisible()
})

test('相对模块地址仅接受构建清单中的文件', async ({ page }) => {
  await page.goto(await fixtureLink('vue'))
  await tab(page, 'import-map.json').click()
  await sourceEditor(page).fill(fixtureImports('vue', { vue: './vendor/unknown.js' }))
  await expect(page.getByRole('alert')).toContainText('「vue」需要一个不含账号信息的 HTTPS 模块地址')
})
