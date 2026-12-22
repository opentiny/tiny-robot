import { readFile } from 'node:fs/promises'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { readProjectSnapshot } from '../src/project-link.mjs'
import { tinyRobotImports } from '../scripts/dependency-presets.mjs'
import { buildWorkspaceModules, routeWorkspaceModules } from './workspace-modules'

const workspace = process.env.PLAYGROUND_USE_WORKSPACE === 'true'
const cdn = tinyRobotImports('latest')
let modules: Map<string, string> | undefined

async function routeVue(context: BrowserContext, base: string) {
  if (workspace || process.env.PLAYGROUND_LIVE_CDN === '1') return
  if (!modules) {
    modules = await buildWorkspaceModules({
      '@opentiny/tiny-robot': 'TrAnchor, TrModelSelector',
      '@opentiny/tiny-robot-svgs': 'IconAi, IconAtom, IconThink, IconArrowDown',
    })
    const css = await readFile(new URL('../../components/dist/style.css', import.meta.url), 'utf8')
    modules.set(cdn['@opentiny/tiny-robot/dist/style.css'], css)
  }
  await routeWorkspaceModules(context, base, modules)
}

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
        if (framework === 'vue') await routeVue(context, baseURL!)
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
        const { imports } = JSON.parse(project.files['import-map.json'])
        if (framework === 'vue' && !workspace) {
          expect(imports['@opentiny/tiny-robot']).toBe(cdn['@opentiny/tiny-robot'])
          expect(imports['@opentiny/tiny-robot-styles']).toBe(cdn['@opentiny/tiny-robot/dist/style.css'])
          await expect(page.getByRole('button', { name: 'TinyRobot 版本', exact: true })).toBeVisible()
        } else {
          for (const [name, path] of Object.entries(imports)) {
            if (name.startsWith('@opentiny/tiny-robot')) expect(path).toMatch(/^\.\/vendor\//)
          }
          await expect(page.getByText('本地构建')).toBeVisible()
        }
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
    if (modules) await routeWorkspaceModules(receiver.context(), shared, modules)
    await receiver.goto(shared)
    const restored = receiver.getByTitle('Playground 预览').contentFrame()
    await expect(restored.getByRole('button', { name: edited })).toBeVisible()
  } finally {
    await receiver.close()
  }
}
