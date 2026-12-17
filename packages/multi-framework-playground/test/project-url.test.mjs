import assert from 'node:assert/strict'
import test from 'node:test'
import { readProjectSnapshot } from '@opentiny/tiny-robot-multi-framework-playground/project-link'
import { createPlaygroundUrl } from '@opentiny/tiny-robot-multi-framework-playground/project-url'
import { createVueDemoUrl } from '@opentiny/tiny-robot-multi-framework-playground/vue-demo'
import { createStarterHash } from '../scripts/tinyrobot-starter.mjs'

test('接入方传入源码、TinyRobot 版本和导入映射即可生成完整链接', async () => {
  const files = { 'App.vue': '<template><p>Hello</p></template>' }
  const external = 'https://esm.sh/lodash-es@4.17.21'
  const url = new URL(
    await createPlaygroundUrl('https://example.com/playground/', {
      framework: 'vue',
      entry: 'App.vue',
      componentExport: 'default',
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

test('Vue 文档生成 main.ts 和 style.css，仍优先打开示例组件', async () => {
  const projectUrl = new URL(
    await createVueDemoUrl('https://example.com/playground/', {
      entry: 'App.vue',
      files: { 'App.vue': '<template><p>示例</p></template>' },
    }),
  )
  const project = await readProjectSnapshot(projectUrl.hash)
  assert.equal(project.entry, 'main.ts')
  assert.equal(project.openFile, 'App.vue')
  assert.match(project.files['main.ts'], /import "\.\/style\.css"/)
  assert.match(project.files['style.css'], /dist\/style\.css/)
})

test('生成 Vue 启动文件和样式时保留示例的同名文件', async () => {
  const files = {
    'App.vue': '<template><p>示例</p></template>',
    'main.ts': 'export const label = "示例的入口文件"',
    'style.css': 'body { color: navy; }',
  }
  const projectUrl = new URL(await createVueDemoUrl('https://example.com/playground/', { entry: 'App.vue', files }))
  const project = await readProjectSnapshot(projectUrl.hash)
  assert.equal(project.entry, 'main-2.ts')
  assert.equal(project.files['main.ts'], files['main.ts'])
  assert.equal(project.files['style.css'], files['style.css'])
  assert.match(project.files['main-2.ts'], /import "\.\/style-2\.css"/)
  assert.match(project.files['style-2.css'], /dist\/style\.css/)
})

test('独立 Playground 的默认示例从 main.ts 挂载并加载 style.css', async () => {
  const project = await readProjectSnapshot(await createStarterHash())
  assert.equal(project.entry, 'main.ts')
  assert.equal(project.openFile, 'App.vue')
  assert.match(project.files['main.ts'], /import ['"]\.\/style\.css['"]/)
  assert.match(project.files['style.css'], /dist\/style\.css/)
})
