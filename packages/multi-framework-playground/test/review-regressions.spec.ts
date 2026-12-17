import { expect, test, type Page } from '@playwright/test'
import { createDemoUrl } from '../scripts/demo-project.mjs'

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
