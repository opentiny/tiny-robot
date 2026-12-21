import { expect, test, type Page } from '@playwright/test'
import { createDemoUrl } from '../scripts/demo-project.mjs'
import { makeProjectLink, readProjectSnapshot } from '../src/project-link.mjs'
import { fixtureImports } from './fixture-project'

const preview = (page: Page) => page.getByTitle('Playground 预览').contentFrame()
const source = (page: Page) => page.getByRole('textbox', { name: '源码' })
const problems = (page: Page) => page.getByRole('region', { name: '预览问题' })

test('默认 Angular 运行时支持 computed 派生信号', async ({ page, baseURL }) => {
  await page.goto(
    await createDemoUrl(baseURL!, {
      framework: 'angular',
      entry: 'counter.component.ts',
      componentExport: 'Counter',
      files: {
        'counter.component.ts': `import { Component, computed, signal } from '@angular/core'

@Component({
  standalone: true,
  template: '<button (click)="count.set(count() + 1)">双倍计数：{{ doubled() }}</button>',
})
export class Counter {
  count = signal(1)
  doubled = computed(() => this.count() * 2)
}
`,
      },
    }),
  )
  await preview(page).getByRole('button', { name: '双倍计数：2' }).click()
  await expect(preview(page).getByRole('button', { name: '双倍计数：4' })).toBeVisible()
})

test('默认 React 运行时同时支持具名 useMemo 和默认导入', async ({ page, baseURL }) => {
  await page.goto(
    await createDemoUrl(baseURL!, {
      framework: 'react',
      entry: 'Counter.tsx',
      files: {
        'Counter.tsx': `import React, { useMemo } from 'react'

export default function Counter() {
  const [count, setCount] = React.useState(1)
  const doubled = useMemo(() => count * 2, [count])
  return <button onClick={() => setCount(count + 1)}>双倍计数：{doubled}</button>
}
`,
      },
    }),
  )
  await preview(page).getByRole('button', { name: '双倍计数：2' }).click()
  await expect(preview(page).getByRole('button', { name: '双倍计数：4' })).toBeVisible()
})

test('Vue 辅助组件的样式错误阻止保存，修复后恢复预览', async ({ page, baseURL }) => {
  const child =
    '<template><p class="message">带样式的组件</p></template>\n<style scoped>\n.message { color: navy; }\n</style>'
  const original = await createDemoUrl(baseURL!, {
    framework: 'vue',
    entry: 'App.vue',
    files: {
      'App.vue': '<script setup>import Child from "./Child.vue"</script><template><Child /></template>',
      'Child.vue': child,
    },
  })
  await page.goto(original)
  const message = preview(page).getByText('带样式的组件')
  await expect(message).toHaveCSS('color', 'rgb(0, 0, 128)')
  await page.getByRole('tab', { name: 'Child.vue', exact: true }).click()
  await source(page).fill(child.replace('navy; }', 'navy;'))
  await expect(problems(page).getByRole('alert')).toContainText('Child.vue')
  await expect(problems(page).getByRole('alert')).toContainText('Unclosed block')
  await expect(page.getByTitle('Playground 预览')).toBeHidden()
  await expect(page).toHaveURL(original)

  await source(page).fill(child.replace('navy', 'teal'))
  await expect(message).toHaveCSS('color', 'rgb(0, 128, 128)')
})

for (const file of ['App.vue', 'style.css'] as const) {
  test(`${file} 样式支持 data URL 和 SVG 片段引用，刷新后仍生效`, async ({ page, baseURL }) => {
    const template =
      '<template><svg width="0" height="0"><filter id="blur"><feGaussianBlur stdDeviation="1" /></filter></svg><p>样式资源</p></template>'
    const initialCSS = 'p { color: navy; }'
    const editedCSS = [
      'p {',
      '  filter: url(#blur);',
      '  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E");',
      '}',
    ].join('\n')
    const withStyle = (css: string) => template + '\n<style scoped>\n' + css + '\n</style>'
    const edit = file === 'App.vue' ? withStyle(editedCSS) : editedCSS
    await page.goto(
      await createDemoUrl(baseURL!, {
        framework: 'vue',
        entry: 'App.vue',
        files:
          file === 'App.vue'
            ? { 'App.vue': withStyle(initialCSS) }
            : { 'App.vue': '<script setup>import "./style.css"</script>' + template, 'style.css': initialCSS },
      }),
    )
    const label = preview(page).getByText('样式资源')
    await expect(label).toHaveCSS('color', 'rgb(0, 0, 128)')
    await page.getByRole('tab', { name: file, exact: true }).click()
    await source(page).fill(edit)
    await expect(label).toHaveCSS('filter', /url\(.*#blur.*\)/)
    await expect(label).toHaveCSS('background-image', /url\("data:image\/svg\+xml,/)
    await expect.poll(async () => (await readProjectSnapshot(new URL(page.url()).hash)).files[file]).toBe(edit)

    await page.reload()
    await expect(label).toHaveCSS('filter', /url\(.*#blur.*\)/)
    await expect(label).toHaveCSS('background-image', /url\("data:image\/svg\+xml,/)
  })
}

test('本地 SVG 背景显示片段所选的视图', async ({ page, baseURL }) => {
  await page.goto(
    await createDemoUrl(baseURL!, {
      framework: 'vue',
      entry: 'App.vue',
      files: {
        'App.vue': '<script setup>import "./style.css"</script><template><p>蓝色视图</p></template>',
        'style.css':
          'p { background-image: url("./icon.svg#blue"); background-repeat: no-repeat; width: 40px; height: 20px; margin: 0; font-size: 0; }',
        'icon.svg': [
          '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 4 2">',
          '<view id="blue" viewBox="2 0 2 2"/>',
          '<path fill="red" d="M0 0h2v2H0z"/><path fill="blue" d="M2 0h2v2H2z"/>',
          '</svg>',
        ].join(''),
      },
    }),
  )
  const label = preview(page).getByText('蓝色视图')
  await expect(label).toBeVisible()
  const screenshot = await label.screenshot({ scale: 'css' })
  const pixel = await page.evaluate(async (base64) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + base64
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    return [...ctx.getImageData(12, 10, 1, 1).data]
  }, screenshot.toString('base64'))
  expect(pixel).toEqual([0, 0, 255, 255])
})

test('Vue 可以在 TSX 和 JSX 辅助组件中使用 Vue 的 v-model', async ({ page, baseURL }) => {
  await page.goto(
    await createDemoUrl(baseURL!, {
      framework: 'vue',
      entry: 'App.vue',
      files: {
        'App.vue': '<script setup>import Form from "./Form.tsx"</script><template><Form /></template>',
        'Form.tsx': `import { defineComponent, ref } from 'vue'
import Output from './Output.jsx'
export default defineComponent({
  setup() {
    const text = ref<string>('初始内容')
    return () => <><input aria-label="Vue 输入" v-model={text.value} /><Output value={text.value} /></>
  },
})`,
        'Output.jsx': 'export default ({ value }) => <p>输入内容：{value}</p>',
      },
    }),
  )
  await expect(preview(page).getByText('输入内容：初始内容')).toBeVisible()
  await preview(page).getByRole('textbox', { name: 'Vue 输入' }).fill('更新')
  await expect(preview(page).getByText('输入内容：更新')).toBeVisible()
})

test('删除文件后，已有诊断不会再提供失效的跳转', async ({ page, baseURL }) => {
  await page.clock.install()
  await page.goto(
    await createDemoUrl(baseURL!, {
      framework: 'vue',
      entry: 'App.vue',
      files: {
        'App.vue': '<script setup>import "./broken.ts"</script><template><p>入口源码</p></template>',
        'broken.ts': 'const broken = ;',
      },
    }),
  )
  const location = problems(page).getByRole('button', { name: /^broken\.ts:/ })
  await expect(location).toBeVisible()
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: '删除 broken.ts', exact: true }).click()
  await expect(problems(page).getByRole('alert')).toContainText('Unexpected ";"')
  await expect(location).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'App.vue', exact: true })).toHaveAttribute('aria-selected', 'true')
})

test('含中文的 esbuild 诊断定位到实际源码字符', async ({ page, baseURL }) => {
  await page.goto(
    await createDemoUrl(baseURL!, {
      framework: 'vue',
      entry: 'App.vue',
      files: {
        'App.vue': '<script setup>import { 文 } from "./label.ts"</script><template><p>{{ 文 }}</p></template>',
        'label.ts': 'export const 文 = ;',
      },
    }),
  )
  await problems(page)
    .getByRole('button', { name: /^label\.ts:/ })
    .click()
  await page.keyboard.insertText('1')
  await expect(source(page)).toHaveText('export const 文 = 1;')
  await expect(preview(page).getByText('1', { exact: true })).toBeVisible()
})

test('Vue 脚本可在空导入映射下运行，支持连续点号文件名和未引用的 SFC', async ({ page, baseURL }) => {
  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'vue',
      entry: 'start.js',
      files: {
        'start.js': 'import { label } from "./a..ts"; document.querySelector("#app").textContent = label',
        'a..ts': 'export const label: string = "脚本预览正常"',
        'unused.vue': '<template><p>未使用的组件</p></template>',
        'import-map.json': '{"imports":{}}',
      },
    }),
  )
  await expect(page.getByTitle('Playground 预览').contentFrame().getByText('脚本预览正常')).toBeVisible()
})

test('默认运行时提供 Angular 和 React 自定义入口常用的 API', async ({ page, baseURL }) => {
  for (const [framework, code] of [
    [
      'angular',
      'import { bootstrapApplication } from "@angular/platform-browser"; import { parseTemplate } from "@angular/compiler"; document.querySelector("#app").textContent = typeof bootstrapApplication + "/" + typeof parseTemplate',
    ],
    [
      'react',
      'import { createRoot, hydrateRoot } from "react-dom/client"; document.querySelector("#app").textContent = typeof createRoot + "/" + typeof hydrateRoot',
    ],
  ] as const) {
    await page.goto(
      await makeProjectLink(new URL(baseURL!), {
        framework,
        entry: 'start.js',
        files: { 'start.js': code, 'import-map.json': fixtureImports(framework) },
      }),
    )
    await expect(page.getByTitle('Playground 预览').contentFrame().getByText('function/function')).toBeVisible()
  }
})

test('当前预览保存后发生运行错误时，地址回到上一个可运行的快照', async ({ page, baseURL }) => {
  const previous = await makeProjectLink(new URL(baseURL!), {
    framework: 'vue',
    entry: 'start.js',
    files: {
      'start.js': 'document.querySelector("#app").textContent = "上次可运行"',
      'import-map.json': '{"imports":{}}',
    },
  })
  await page.goto(previous)
  await expect(preview(page).getByText('上次可运行')).toBeVisible()
  const changed = [
    'const button = document.createElement("button")',
    'button.textContent = "运行操作"',
    'button.onclick = () => { throw new Error("交互中断") }',
    'document.querySelector("#app").append(button)',
  ].join('\n')
  await source(page).fill(changed)
  const button = preview(page).getByRole('button', { name: '运行操作' })
  await expect(button).toBeVisible()
  await expect.poll(async () => (await readProjectSnapshot(new URL(page.url()).hash)).files['start.js']).toBe(changed)
  await button.click()
  await expect(page.getByRole('alert')).toContainText('交互中断')
  await expect(page).toHaveURL(previous)
})

test('HTTPS 导入和映射键使用同一个规范地址', async ({ page, baseURL }) => {
  const specifier = 'https://modules.example/folder/../label.js'
  await page.route('https://modules.example/replacement.js', (route) =>
    route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      contentType: 'text/javascript',
      body: 'export const label = "地址已规范化"',
    }),
  )
  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'vue',
      entry: 'start.js',
      files: {
        'start.js':
          'import { label } from ' + JSON.stringify(specifier) + '; document.querySelector("#app").textContent = label',
        'import-map.json': fixtureImports('vue', { [specifier]: 'https://modules.example/replacement.js' }),
      },
    }),
  )
  await expect(preview(page).getByText('地址已规范化')).toBeVisible()
})

test('Angular 切回默认版本后继续使用 CommonModule', async ({ page, baseURL }) => {
  const oldCommon = 'https://cdn.jsdelivr.net/npm/@angular/common@21.2.27/fesm2022/common.mjs'
  await page.route(oldCommon, (route) =>
    route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      contentType: 'text/javascript',
      body: 'export class CommonModule {}',
    }),
  )
  await page.goto(
    await makeProjectLink(new URL(baseURL!), {
      framework: 'angular',
      entry: 'start.js',
      files: {
        'start.js':
          'import { CommonModule } from "@angular/common"; if (typeof CommonModule === "function") document.querySelector("#app").textContent = "CommonModule 可用"',
        'import-map.json': JSON.stringify({
          imports: {
            '@angular/core': 'https://cdn.jsdelivr.net/npm/@angular/core@21.2.27/fesm2022/core.mjs',
            '@angular/common': oldCommon,
          },
        }),
      },
    }),
  )
  await expect(preview(page).getByText('CommonModule 可用')).toBeVisible()
  await page.getByRole('button', { name: 'Angular 版本', exact: true }).click()
  await page.getByRole('button', { name: /默认/ }).click()
  await expect(preview(page).getByText('CommonModule 可用')).toBeVisible()
  await expect
    .poll(async () => {
      const snapshot = await readProjectSnapshot(new URL(page.url()).hash)
      return JSON.parse(snapshot.files['import-map.json']).imports['@angular/common']
    })
    .toMatch(/^\.\/vendor\/angular-/)
})
