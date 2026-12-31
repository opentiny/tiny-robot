import { expect, test, type Browser, type BrowserContext, type FrameLocator, type Page } from '@playwright/test'
import { readProjectSnapshot } from '../src/project-link.mjs'
import { createVueDemoUrl } from '../scripts/vue-demo.mjs'
import { tinyRobotImports } from '../scripts/dependency-presets.mjs'
import { buildWorkspaceModules, routeWorkspaceModules } from './workspace-modules'

const workspace = process.env.PLAYGROUND_USE_WORKSPACE === 'true'
const cdn = tinyRobotImports('latest')
let modules: Map<string, string> | undefined

async function routeVue(context: BrowserContext, base: string) {
  if (workspace || process.env.PLAYGROUND_LIVE_CDN === '1') return
  if (!modules) {
    modules = await buildWorkspaceModules({
      '@opentiny/tiny-robot':
        'TrAnchor, TrModelSelector, TrThemeProvider, useTheme, TrBubbleList, TrBubbleProvider, BubbleRenderers',
      '@opentiny/tiny-robot-svgs': 'IconAi, IconAtom, IconThink, IconArrowDown',
    })
  }
  await routeWorkspaceModules(context, base, modules)
}

const examples = {
  anchor: ['basic', 'search'],
  bubble: ['transcript'],
  theme: ['basic', 'color-mode', 'nested', 'storage'],
  'model-selector': ['basic', 'search', 'feature', 'variants', 'trigger-text', 'trigger', 'slots', 'controlled'],
} as const

for (const [framework, label, entry] of [
  ['vue', 'Vue', 'Demo.vue'],
  ['react', 'React', 'Demo.tsx'],
  ['angular', 'Angular', 'demo.component.ts'],
] as const) {
  for (const [component, demos] of Object.entries(examples)) {
    for (const [index, title] of demos.entries()) {
      const coverage = ['basic', 'storage', 'transcript'].includes(title) ? {} : { tag: '@full-example' }
      const dependency =
        component === 'anchor'
          ? 'chapters.ts'
          : component === 'model-selector' && !['basic', 'search'].includes(title)
            ? 'data.ts'
            : undefined
      const testTitle = `${label} ${component} ${title} 在 Playground 运行`
      test(testTitle, coverage, async ({ page: docs, baseURL, browser, context }) => {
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
        if (component === 'theme' && title === 'storage') {
          const card = example.locator('iframe[aria-hidden="false"]').contentFrame()
          await card.getByRole('button', { name: '使用自定义主题' }).click()
          await card.getByRole('button', { name: '切换亮暗配色' }).click()
          await expect(card.getByText('当前主题：custom-theme，颜色模式：dark')).toBeVisible()
          await docs.reload()
          await example.scrollIntoViewIfNeeded()
          await expect(card.getByText('当前主题：custom-theme，颜色模式：dark')).toBeVisible()
        }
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
          const picker = page.getByRole('button', { name: 'TinyRobot 版本', exact: true })
          await expect(picker).toHaveText('本地构建')
          if (framework === 'vue') await expect(picker).toBeEnabled()
          else await expect(picker).toBeDisabled()
        }
        await expect(page.getByRole('tab', { name: entry })).toHaveAttribute('aria-selected', 'true')
        if (dependency) await expect(page.getByRole('tab', { name: dependency })).toBeVisible()

        const preview = page.getByTitle('Playground 预览').contentFrame()
        if (component === 'bubble') {
          await expect(preview.getByText('请查一下周三的会议。')).toBeVisible()
          await expect(preview.getByText('上午有一次例会。')).toBeVisible()
          await expect(preview.getByRole('alert')).toHaveText('下午的日程加载失败。')
          return
        }
        if (component === 'theme') {
          await expect(page.getByRole('textbox', { name: '源码' })).toContainText('ThemeProvider')
          await checkTheme(preview, title)
          return
        }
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

async function checkTheme(preview: FrameLocator, title: string) {
  if (title === 'color-mode') {
    await preview.getByRole('button', { name: '暗色' }).click()
    await expect(preview.getByText('颜色模式：dark，实际配色：dark')).toBeVisible()
    await preview.getByRole('button', { name: '跟随系统' }).click()
    await expect(preview.getByText('颜色模式：auto，实际配色：light')).toBeVisible()
  } else if (title === 'nested') {
    const inner = preview.getByRole('region', { name: '内层主题' })
    const outer = preview.getByRole('region', { name: '外层主题' })
    await expect(inner).toHaveAttribute('data-tr-theme', '')
    await inner.getByRole('button', { name: '使用自定义主题' }).click()
    await outer.getByRole('button', { name: '使用默认主题' }).first().click()
    await expect(outer).toHaveAttribute('data-tr-theme', '')
    await expect(inner).toHaveAttribute('data-tr-theme', 'custom-theme')
  } else if (title === 'storage') {
    await preview.getByRole('button', { name: '使用自定义主题' }).click()
    await preview.getByRole('button', { name: '切换亮暗配色' }).click()
    const visible = preview.getByRole('checkbox', { name: '显示主题卡片' })
    await visible.uncheck()
    await expect(preview.getByRole('button', { name: '切换亮暗配色' })).toHaveCount(0)
    await visible.check()
    await expect(preview.getByText('当前主题：custom-theme，颜色模式：dark')).toBeVisible()
  } else {
    await expect(preview.getByText('当前主题：custom-theme')).toBeVisible()
    await preview.getByRole('button', { name: '使用默认主题' }).click()
    await expect(preview.getByText('当前主题：默认')).toBeVisible()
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

test('示例框架、正文代码组和浏览历史保持同步', async ({ page }) => {
  await page.goto('components/model-selector.html?framework=react')
  const picker = page.getByRole('group', { name: '示例框架' })
  const groups = page.locator('.vp-code-group').filter({ has: page.locator('label[data-title="Angular"]') })
  const selected = groups.locator('.tabs input:checked + label')
  const active = groups.locator('.blocks > .active')

  await expect(picker.getByRole('button', { name: 'React' })).toHaveAttribute('aria-pressed', 'true')
  await expect(selected).toHaveText(['React', 'React', 'React'])
  await expect(active.first()).toContainText('@opentiny/tiny-robot-react')
  await picker.getByRole('button', { name: 'Angular' }).click()
  await expect(selected).toHaveText(['Angular', 'Angular', 'Angular'])
  await expect(active.nth(1)).toContainText('AngularModelSelectorFilterMethod')

  await groups.nth(1).getByText('Vue', { exact: true }).click()
  await expect(page).toHaveURL(/framework=vue/)
  await expect(picker.getByRole('button', { name: 'Vue' })).toHaveAttribute('aria-pressed', 'true')
  await expect(selected).toHaveText(['Vue', 'Vue', 'Vue'])
  await expect(active.last()).toContainText(':models="models"')
  await page.goBack()
  await expect(selected).toHaveText(['Angular', 'Angular', 'Angular'])
  await expect(active.last()).toContainText('[models]="models"')
})

if (workspace) {
  test('Vue 直引组件和旧项目的样式随版本一起切换，重开仍使用本地构建', async ({ page, baseURL, context }) => {
    const direct = 'https://cdn.jsdelivr.net/npm/@opentiny/tiny-robot@latest/dist/index.js'
    const css = 'https://unpkg.com/@opentiny/tiny-robot@latest/dist/style.css'
    const remote = 'export const TrBubble = { render: () => "CDN" }'
    await routeWorkspaceModules(
      context,
      baseURL!,
      new Map([
        [direct, remote],
        [cdn['@opentiny/tiny-robot'], remote],
        [css, '.tr-bubble { display: none !important }'],
      ]),
    )
    await page.goto(
      await createVueDemoUrl(new URL('demo-playground/index.html', baseURL), {
        entry: 'App.vue',
        stylesheet: 'index.css',
        files: {
          'App.vue': `<script setup>import { TrBubble } from '${direct}'</script><template><TrBubble content="本地气泡" /></template>`,
          'index.css': `@import "${css}";`,
        },
        imports: { [direct]: direct },
      }),
    )
    const frame = page.getByTitle('Playground 预览').contentFrame()
    const picker = page.getByRole('button', { name: 'TinyRobot 版本', exact: true })
    const options = page.getByRole('group', { name: 'TinyRobot 版本' })
    await expect(frame.getByText('CDN')).toBeVisible()
    await picker.click()
    await options.getByRole('button', { name: '本地构建' }).click()
    await expect(frame.getByText('本地气泡')).toBeVisible()
    await expect
      .poll(async () => (await readProjectSnapshot(new URL(page.url()).hash)).files['index.css'])
      .toContain('@opentiny/tiny-robot/dist/style.css')
    await page.reload()
    await expect(picker).toHaveText('本地构建')
    await expect(frame.locator('.tr-bubble')).toHaveCSS('display', 'flex')
    await picker.click()
    await options.getByRole('button', { name: /^latest/ }).click()
    await expect(frame.getByText('CDN')).toBeVisible()
  })

  test('Vue 工作区示例可以切换到 latest 并从分享链接切回本地构建', async ({ page: docs, context, baseURL }) => {
    if (process.env.PLAYGROUND_LIVE_CDN !== '1') {
      const fixture = await buildWorkspaceModules(
        { '@opentiny/tiny-robot': 'TrModelSelector', '@opentiny/tiny-robot-svgs': 'IconAi, IconAtom, IconThink' },
        true,
      )
      await routeWorkspaceModules(context, baseURL!, fixture)
    }
    await docs.goto('components/model-selector.html?framework=vue')
    const example = docs.locator('.example-preview').first()
    await example.scrollIntoViewIfNeeded()
    const popup = docs.waitForEvent('popup')
    await example.getByRole('link', { name: '在新标签页打开 Playground' }).click()
    const page = await popup
    const picker = page.getByRole('button', { name: 'TinyRobot 版本', exact: true })
    const options = page.getByRole('group', { name: 'TinyRobot 版本' })
    const selector = page.getByTitle('Playground 预览').contentFrame().locator('.tr-model-selector').first()
    const savedImports = async () => {
      const project = await readProjectSnapshot(new URL(page.url()).hash)
      return JSON.parse(project.files['import-map.json']).imports
    }
    await expect(picker).toHaveText('本地构建')
    const local = await savedImports()
    await picker.click()
    await options.getByRole('button', { name: /^latest/ }).click()
    await expect.poll(savedImports, { timeout: 30000 }).toMatchObject({
      '@opentiny/tiny-robot': cdn['@opentiny/tiny-robot'],
      '@opentiny/tiny-robot-styles': cdn['@opentiny/tiny-robot/dist/style.css'],
    })
    await expect(selector).toHaveCSS('position', 'relative')
    await page.reload()
    await expect(picker).toHaveText(/^latest/)
    await picker.click()
    await options.getByRole('button', { name: '本地构建' }).click()
    await expect.poll(savedImports).toMatchObject(local)
    const { files, entry } = await readProjectSnapshot(new URL(page.url()).hash)
    const edited = files[entry]
      .replaceAll('IconAi', 'IconUser')
      .replace('import { TrModelSelector', 'import TinyRobot, { TrBubble, TrModelSelector')
      .replace('<tr-model-selector', '<TrBubble v-if="TinyRobot.install" content="工作区气泡" /><tr-model-selector')
    await page.getByRole('textbox', { name: '源码' }).fill(edited)
    await expect(page.getByTitle('Playground 预览').contentFrame().getByText('工作区气泡')).toBeVisible()
    await expect(selector).toHaveCSS('position', 'relative')
    await selector.getByRole('button').first().click()
    await expect(page.getByTitle('Playground 预览').contentFrame().getByRole('listbox')).toBeVisible()
  })
}
