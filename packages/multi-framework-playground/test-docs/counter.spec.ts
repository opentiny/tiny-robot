import { expect, test } from '@playwright/test'
import { createDemoUrl } from '../scripts/demo-project.mjs'
import { readProjectSnapshot } from '../src/project-link.mjs'

for (const [framework, label, component] of [
  ['vue', 'Vue', 'Counter.vue'],
  ['react', 'React', 'Counter.tsx'],
  ['angular', 'Angular', 'counter.component.ts'],
] as const) {
  test(`从文档打开 ${label} 计数器并运行源码快照`, async ({ page: docs, browser }) => {
    await docs.goto(`examples/multi-framework.html?framework=${framework}`)
    const link = docs.getByRole('link', { name: '在新标签页打开 Playground', exact: true })
    await expect(link).toHaveAttribute('href', /\/demo-playground\/index\.html#code=v2\./)
    await expect
      .poll(async () => {
        const href = await link.getAttribute('href')
        return (await readProjectSnapshot(new URL(href!, docs.url()).hash)).framework
      })
      .toBe(framework)

    const docsUrl = docs.url()
    await expect(link).toHaveAttribute('target', '_blank')
    const codeColor = await docs.getByRole('button', { name: '查看代码', exact: true }).evaluate((button) => {
      return getComputedStyle(button).color
    })
    await expect(link).toHaveCSS('color', codeColor)
    const popup = docs.waitForEvent('popup')
    await link.click()
    const page = await popup
    await expect(page.getByRole('heading', { level: 1, name: `TinyRobot Playground · ${label}` })).toBeVisible()
    await expect(docs).toHaveURL(docsUrl)
    const original = new URL(page.url())
    expect(original.search).toBe('')
    const snapshot = await readProjectSnapshot(original.hash)
    expect(snapshot.entry).toBe(component)
    expect(snapshot.componentExport).toBe(framework === 'angular' ? 'Counter' : 'default')
    expect(Object.keys(snapshot.files).sort()).toEqual(
      [component, 'counter.svg', 'import-map.json', 'style.css'].sort(),
    )
    expect(snapshot.files['style.css']).toContain('.framework-counter')
    expect(snapshot.files[component]).toContain("import './style.css'")
    await expect(page.getByRole('tab', { name: component })).toHaveAttribute('aria-selected', 'true')
    const preview = page.getByTitle('Playground 预览').contentFrame()
    const button = preview.getByRole('button', { name: '点击次数：0' })
    await expect(button).toHaveCSS('background-image', /^url\("data:image\/svg\+xml/)
    await button.click()
    await expect(preview.getByRole('button', { name: '点击次数：1' })).toBeVisible()

    if (framework === 'vue') {
      const editor = page.getByRole('textbox', { name: '源码' })
      await editor.fill('<template><p>从文档打开并编辑</p></template>')
      await expect(preview.getByText('从文档打开并编辑')).toBeVisible()
      await expect.poll(() => page.url()).not.toBe(original.href)

      const receiver = await browser.newPage()
      try {
        await receiver.goto(page.url())
        await expect(receiver.getByTitle('Playground 预览').contentFrame().getByText('从文档打开并编辑')).toBeVisible()
      } finally {
        await receiver.close()
      }
    }
  })
}

test('独立预览的片段链接保留当前示例、框架和交互状态', async ({ page }) => {
  await page.goto('demos/counter-basic/?framework=vue')
  const button = page.getByRole('button', { name: '点击次数：0' })
  await button.click()
  await page.evaluate(() => {
    const target = document.createElement('section')
    target.id = 'preview-section'
    for (const [text, href] of [
      ['跳到章节', '#preview-section'],
      ['返回顶部', '#'],
      ['无效编码片段', '#%zz'],
      ['已处理的链接', '#handled'],
    ] as const) {
      const anchor = document.createElement('a')
      anchor.setAttribute('href', href)
      anchor.textContent = text
      if (href === '#handled') anchor.addEventListener('click', (event) => event.preventDefault())
      target.append(anchor, ' ')
    }
    document.querySelector('#app')!.append(target)
  })

  const preview = page.url()
  await page.getByRole('link', { name: '跳到章节' }).click()
  await expect(page).toHaveURL(preview + '#preview-section')
  await page.getByRole('link', { name: '已处理的链接' }).click()
  await expect(page).toHaveURL(preview + '#preview-section')
  await page.getByRole('link', { name: '无效编码片段' }).click()
  await expect(page).toHaveURL(preview + '#%zz')
  await page.getByRole('link', { name: '返回顶部' }).click()
  await expect(page).toHaveURL(preview + '#')
  await expect(page.getByRole('button', { name: '点击次数：1' })).toBeVisible()
})

test('文档 Playground 仅放行示例所需的 API 路径', async ({ page, baseURL }) => {
  const docs = new URL(baseURL!)
  await page.goto(
    await createDemoUrl(new URL('demo-playground/index.html', docs), {
      framework: 'vue',
      entry: 'App.vue',
      files: { 'App.vue': '<template><p>文档预览</p></template>' },
    }),
  )
  const csp = page.getByTitle('Playground 预览').contentFrame().locator('meta[http-equiv="Content-Security-Policy"]')
  const apiConnections = async () => {
    const policy = await csp.getAttribute('content')
    return policy
      ?.split('; ')
      .find((directive) => directive.startsWith('connect-src '))
      ?.split(' ')
      .slice(1)
      .filter((source) => URL.canParse(source) && new URL(source).origin === docs.origin)
      .sort()
  }
  await expect
    .poll(apiConnections)
    .toEqual(
      [
        ...new Set([
          new URL('/api/chat/completions', docs).href,
          new URL('api/chat/completions', docs).href,
          new URL('api/mcp/project-knowledge', docs).href,
          new URL('api/mcp/release-calendar', docs).href,
        ]),
      ].sort(),
    )
})
