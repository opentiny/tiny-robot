import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deflateSync } from 'node:zlib'
import { readLegacyVueLink } from '../src/legacy-vue-link.mjs'

const files = {
  'App.vue': '<template><p>旧版 Vue 项目</p></template>',
  'index.css': 'body { color: navy; }',
  _version: '3.5.41',
}

test('restores a published Vue REPL zlib share link with its original files and runtime', async () => {
  const payload = '#' + deflateSync(JSON.stringify(files), { level: 9 }).toString('base64')
  const project = await readLegacyVueLink(payload)
  assert.equal(project.framework, 'vue')
  assert.equal(project.entry, 'App.vue')
  assert.equal(project.componentExport, 'default')
  assert.equal(project.files['App.vue'], files['App.vue'])
  assert.equal(project.files['index.css'], files['index.css'])
  assert.equal(project.stylesheet, 'index.css')
  assert.deepEqual(Object.keys(project.files).sort(), ['App.vue', 'import-map.json', 'index.css'])
  assert.match(JSON.parse(project.files['import-map.json']).imports.vue, /vue@3\.5\.41/)
})

test('restores an older Vue REPL plain Base64 link and bounds decompression', async () => {
  const project = await readLegacyVueLink('#' + Buffer.from(JSON.stringify(files)).toString('base64'))
  assert.equal(project.files['App.vue'], files['App.vue'])
  const huge = '#' + deflateSync(JSON.stringify({ ...files, 'large.ts': 'x'.repeat(270_000) })).toString('base64')
  await assert.rejects(readLegacyVueLink(huge), /无法打开/)
})

test('restores root-relative imports saved by the former Vue Docs adapter', async () => {
  const payload = deflateSync(
    JSON.stringify({
      'App.vue': '<script setup>import Demo from "./demos/Demo.vue"</script><template><Demo /></template>',
      'demos/Demo.vue': '<script setup>import { label } from "./shared/label"</script><template>{{ label }}</template>',
      'shared/label.ts': 'export const label = "旧项目辅助文件"',
    }),
    { level: 9 },
  ).toString('base64')
  const project = await readLegacyVueLink('#' + payload)
  assert.match(project.files['demos/Demo.vue'], /from "\.\.\/shared\/label"/)
})

test('preserves legacy source-root imports and standalone stylesheet order', async () => {
  const project = await readLegacyVueLink(
    '#' +
      Buffer.from(
        JSON.stringify({
          'src/App.vue':
            '<script setup>import Demo from"./demos/Demo.vue";import "./used.css"</script><template><Demo /></template>',
          'src/demos/Demo.vue':
            '<script setup>import { label } from"./shared/label";</script><template><p>import "./shared/label"</p></template>',
          'src/demos/shared/label.ts': 'export const label = "local"',
          'src/shared/label.ts': 'export const label = "root"',
          'src/used.css': '.used {}',
          'src/z.css': '.first {}',
          'src/a.css': '.second {}',
        }),
      ).toString('base64'),
  )
  assert.match(project.files['src/demos/Demo.vue'], /from"\.\.\/shared\/label"/)
  assert.match(project.files['src/demos/Demo.vue'], /<p>import "\.\/shared\/label"<\/p>/)
  assert.match(project.files[project.stylesheet], /^@import "\.\/src\/z.css";\n@import "\.\/src\/a.css";\n$/)
})

test('restores root-first imports in Vue TSX scripts and TSX helper files', async () => {
  const files = {
    'demos/Demo.vue': [
      '<script lang="tsx">',
      'import { label } from "./shared/label";',
      'const render = () => <p>{label}</p>;',
      'export default { render };',
      '</script>',
      '<template><p>import "./shared/label"</p></template>',
    ].join('\n'),
    'demos/Render.tsx': [
      'export { label } from "./shared/label";',
      'export const render = async () => <p>{(await import("./shared/label")).label}</p>;',
      'export const load = () => import(`./shared/label`);',
    ].join('\n'),
    'shared/label.ts': 'export const label: string = "root"',
  }
  const payload = '#' + Buffer.from(JSON.stringify(files)).toString('base64')
  const project = await readLegacyVueLink(payload)
  assert.equal(
    project.files['demos/Demo.vue'],
    files['demos/Demo.vue'].replace('from "./shared/label"', 'from "../shared/label"'),
  )
  assert.equal(
    project.files['demos/Render.tsx'],
    files['demos/Render.tsx'].replaceAll('./shared/label', '../shared/label'),
  )
})
