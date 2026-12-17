import { expect, test } from '@playwright/test'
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
