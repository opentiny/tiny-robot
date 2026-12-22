import { expect, test, type Browser, type Page } from '@playwright/test'
import { readProjectSnapshot } from '../src/project-link.mjs'

const examples = {
  anchor: ['basic', 'search'],
  'model-selector': ['basic', 'search', 'feature', 'variants', 'trigger-text', 'trigger', 'slots', 'controlled'],
} as const

for (const [framework, label, entry] of [
  ['vue', 'Vue', 'Demo.vue'],
  ['react', 'React', 'Demo.tsx'],
  ['angular', 'Angular', 'demo.component.ts'],
] as const) {
  for (const [component, demos] of Object.entries(examples)) {
    for (const [index, title] of demos.entries()) {
      const dependency =
        component === 'anchor' ? 'chapters.ts' : ['basic', 'search'].includes(title) ? undefined : 'data.ts'
      test(`${label} ${component} ${title} 在 Playground 运行`, async ({ page: docs, baseURL, browser, context }) => {
        if (title === 'basic')
          await context.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
        await docs.goto(`components/${component}.html?framework=${framework === 'vue' ? 'react' : 'vue'}`)
        const picker = docs.getByRole('group', { name: '示例框架' })
        const example = docs.locator('.example-preview').nth(index)
        await example.scrollIntoViewIfNeeded()
        await expect(example.locator('iframe').first()).toBeAttached()
        await picker.getByRole('button', { name: label }).click()
        await example.scrollIntoViewIfNeeded()
        const link = example.getByRole('link', { name: '在新标签页打开 Playground' })
        await expect(link).toHaveAttribute('href', /\/demo-playground\/index\.html#code=v2\./)
        await expect
          .poll(async () => {
            const href = await link.getAttribute('href')
            return (await readProjectSnapshot(new URL(href!, docs.url()).hash)).framework
          })
          .toBe(framework)
        const popup = docs.waitForEvent('popup')
        await link.click()
        const page = await popup
        await expect(page.getByRole('heading', { name: `TinyRobot Playground · ${label}` })).toBeVisible()
        const url = new URL(page.url())
        expect(url.pathname).toBe(new URL('demo-playground/index.html', baseURL).pathname)
        const project = await readProjectSnapshot(url.hash)
        expect(project.entry).toBe(entry)
        if (framework === 'vue')
          await expect(page.getByRole('button', { name: 'TinyRobot 版本', exact: true })).toHaveCount(0)
        await expect(page.getByRole('tab', { name: entry })).toHaveAttribute('aria-selected', 'true')
        if (dependency) await expect(page.getByRole('tab', { name: dependency })).toBeVisible()

        const preview = page.getByTitle('Playground 预览').contentFrame()
        if (component === 'anchor') {
          await expect(preview.locator('.tr-anchor')).toHaveCSS('position', 'absolute')
          if (title === 'search') {
            await preview.getByPlaceholder('搜索章节').fill('回滚')
            await expect(preview.locator('.tr-anchor__list')).toHaveText('发布')
            await preview.getByRole('button', { name: '清空搜索' }).click()
            await expect(preview.getByRole('button', { name: '计划' })).toBeVisible()
            return
          }
          await preview.getByRole('button', { name: '发布' }).click()
          await expect(preview.locator('[data-anchor-id="ship"]')).toBeInViewport()
          await expect(preview.getByText('最近选择：发布')).toBeVisible()
        } else {
          const selector = preview.locator(`.model-selector-${title}-demo .tr-model-selector`).first()
          await expect(selector).toHaveCSS('position', 'relative')
          await selector.getByRole('button').first().click()
          await expect(preview.getByRole('listbox')).toBeVisible()
          if (title !== 'basic') return
          await preview.getByRole('option', { name: '推理模型' }).click()
          await expect(preview.getByText('当前模型：reasoning-model')).toBeVisible()
        }

        const file = dependency ?? entry
        await editAndShare(page, browser, file, project.files[file], component === 'anchor' ? '发布' : '通用模型')
      })
    }
  }
}

async function editAndShare(page: Page, browser: Browser, file: string, source: string, original: string) {
  const preview = page.getByTitle('Playground 预览').contentFrame()
  await page.getByRole('tab', { name: file }).click()
  const edited = original + '（编辑）'
  await page.getByRole('textbox', { name: '源码' }).fill(source.replace(original, edited))
  await expect(preview.getByRole('button', { name: edited })).toBeVisible()
  await page.getByRole('button', { name: '复制分享链接' }).click()
  const shared = await page.getByRole('textbox', { name: '手动复制分享链接' }).inputValue()
  const receiver = await browser.newPage()
  try {
    await receiver.goto(shared)
    const restored = receiver.getByTitle('Playground 预览').contentFrame()
    await expect(restored.getByRole('button', { name: edited })).toBeVisible()
  } finally {
    await receiver.close()
  }
}
