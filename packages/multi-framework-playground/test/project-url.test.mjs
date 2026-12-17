import assert from 'node:assert/strict'
import test from 'node:test'
import { readProjectSnapshot } from '@opentiny/tiny-robot-multi-framework-playground/project-link'
import { createPlaygroundUrl } from '@opentiny/tiny-robot-multi-framework-playground/project-url'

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
