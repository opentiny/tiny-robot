import assert from 'node:assert/strict'
import test from 'node:test'
import { readProjectSnapshot } from '@opentiny/tiny-robot-multi-framework-playground/project-link'
import { createPlaygroundUrl } from '@opentiny/tiny-robot-multi-framework-playground/project-url'
import { createVueDemoUrl } from '@opentiny/tiny-robot-multi-framework-playground/vue-demo'
import { createDemoUrl } from '@opentiny/tiny-robot-multi-framework-playground/demo-project'
import { createStarterLinks } from '../scripts/starter-projects.mjs'

test('接入方传入源码、TinyRobot 版本和导入映射即可生成完整链接', async () => {
  const files = { 'App.vue': '<template><p>Hello</p></template>' }
  const external = 'https://esm.sh/lodash-es@4.17.21'
  const url = new URL(
    await createPlaygroundUrl('https://example.com/playground/', {
      framework: 'vue',
      entry: 'App.vue',
      files,
      tinyRobotVersion: 'latest',
      importMap: { imports: { 'lodash-es': external } },
    }),
  )

  assert.equal(url.origin + url.pathname, 'https://example.com/playground/')
  const project = await readProjectSnapshot(url.hash)
  assert.equal(project.files['App.vue'], files['App.vue'])
  assert.equal(project.componentExport, 'default')
  const { imports } = JSON.parse(project.files['import-map.json'])
  assert.match(imports.vue, /^\.\/vendor\/vue-/)
  assert.equal(new URL(imports['@opentiny/tiny-robot']).pathname, '/@opentiny/tiny-robot@latest')
  assert.equal(imports['lodash-es'], external)
})

test('Vue 文档直接挂载 SFC 并记录全局样式', async () => {
  const files = { 'App.vue': '<template><p>示例</p></template>' }
  const projectUrl = new URL(await createVueDemoUrl('https://example.com/playground/', { entry: 'App.vue', files }))
  const project = await readProjectSnapshot(projectUrl.hash)
  assert.equal(project.entry, 'App.vue')
  assert.equal(project.componentExport, 'default')
  assert.equal(project.stylesheet, 'style.css')
  assert.equal(project.files['App.vue'], files['App.vue'])
  assert.deepEqual(Object.keys(project.files).sort(), ['App.vue', 'import-map.json', 'style.css'])
})

test('生成 Vue 全局样式时保留示例的同名文件', async () => {
  const files = {
    'App.vue': '<template><p>示例</p></template>',
    'style.css': 'body { color: navy; }',
  }
  const projectUrl = new URL(await createVueDemoUrl('https://example.com/playground/', { entry: 'App.vue', files }))
  const project = await readProjectSnapshot(projectUrl.hash)
  assert.equal(project.entry, 'App.vue')
  assert.equal(project.stylesheet, 'style-2.css')
  assert.equal(project.files['style.css'], files['style.css'])
  assert.match(project.files[project.stylesheet], /dist\/style\.css/)
})

test('三端内置示例以组件及其导出为入口', async () => {
  const links = await createStarterLinks()
  for (const [framework, entry, componentExport] of [
    ['vue', 'App.vue', 'default'],
    ['react', 'Counter.tsx', 'default'],
    ['angular', 'counter.component.ts', 'Counter'],
  ]) {
    const project = await readProjectSnapshot(links[framework])
    assert.equal(project.entry, entry)
    assert.equal(project.componentExport, componentExport)
    assert.deepEqual(Object.keys(project.files).sort(), [entry, 'import-map.json', 'style.css'].sort())
    if (framework === 'vue') assert.equal(project.stylesheet, 'style.css')
  }
})

test('React 示例可以指定组件的具名导出', async () => {
  const entry = 'Demo.tsx'
  const files = {
    [entry]: 'export default function App() { return null }; export function Compact() { return null }',
  }
  const link = await createDemoUrl('https://example.com/playground/', {
    framework: 'react',
    entry,
    componentExport: 'Compact',
    files,
  })
  const project = await readProjectSnapshot(new URL(link).hash)
  assert.equal(project.entry, entry)
  assert.equal(project.componentExport, 'Compact')
  assert.equal(project.files[entry], files[entry])
})

test('生成 Angular 项目时须显式指定组件导出', async () => {
  const options = {
    framework: 'angular',
    entry: 'demo.component.ts',
    files: { 'demo.component.ts': 'export class Demo {}' },
  }
  for (const createUrl of [createPlaygroundUrl, createDemoUrl]) {
    await assert.rejects(async () => createUrl('https://example.com/playground/', options), /Angular.*组件导出/)
  }
})

test('调用方可以显式选择自己的启动脚本', async () => {
  const entry = 'start.ts'
  const url = await createPlaygroundUrl('https://example.com/playground/', {
    framework: 'react',
    entry,
    files: { [entry]: 'document.body.textContent = "启动完成"' },
    componentExport: false,
  })
  const project = await readProjectSnapshot(new URL(url).hash)
  assert.equal(project.entry, entry)
  assert.equal(project.componentExport, undefined)
})

test('工作区模式下默认项目和 Vue 文档通过相对路径装载本地 TinyRobot 脚本和样式', async () => {
  const starter = await createStarterLinks({ workspace: true })
  const url = await createVueDemoUrl('https://example.com/demo-playground/', {
    entry: 'App.vue',
    files: { 'App.vue': '<template>demo</template>' },
    workspace: true,
  })
  for (const hash of [starter.vue, new URL(url).hash]) {
    const project = await readProjectSnapshot(hash)
    const { imports } = JSON.parse(project.files['import-map.json'])
    for (const [id, path] of Object.entries(imports)) {
      if (id.startsWith('@opentiny/tiny-robot')) assert.match(path, /^\.\/vendor\//)
    }
    assert.match(imports['@opentiny/tiny-robot'], /\.js$/)
    assert.match(imports['@opentiny/tiny-robot/dist/style.css'], /\.css$/)
    assert.match(project.files[project.stylesheet], /@import "@opentiny\/tiny-robot\/dist\/style.css"/)
  }
})
