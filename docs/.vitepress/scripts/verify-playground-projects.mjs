import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { bundledRuntimes } from '@opentiny/tiny-robot-multi-framework-playground/demo-project'
import { readProjectSnapshot } from '@opentiny/tiny-robot-multi-framework-playground/project-link'
import { collectPlaygroundExamples } from '@opentiny/vitepress-plugin-multi-framework-demo/playground-sources'
import { parseAst, transformWithEsbuild } from 'vite'
import { compileScript, parse } from 'vue/compiler-sfc'
import { createPlaygroundLinks, playgroundExamples, playgroundPath } from '../plugins/demo-playground.mjs'

const examples = fileURLToPath(new URL('../../demos/multi-framework/', import.meta.url))
const playground = new URL('../../dist' + playgroundPath, import.meta.url)
const workspace = process.env.PLAYGROUND_USE_WORKSPACE === 'true'
const sources = collectPlaygroundExamples(examples, playgroundExamples)
const links = await createPlaygroundLinks(process.env.VITEPRESS_BASE || '/', Object.entries(sources))

// Resolve local files through the collector and check the remaining module imports after removing types.
async function checkModule(file, source, imports, componentExport, label) {
  if (file.endsWith('.vue')) {
    const { descriptor } = parse(source, { filename: file })
    const script = descriptor.scriptSetup ?? descriptor.script
    if (componentExport) assert.equal(componentExport, 'default', label)
    if (!script) return
    source = compileScript(descriptor, { id: file }).content
    file += '.' + (script.lang || 'js')
  }
  if (!/\.[cm]?[jt]sx?$/.test(file)) return
  const { code } = await transformWithEsbuild(source, file, {
    format: 'esm',
    jsx: 'automatic',
    tsconfigRaw: { compilerOptions: { experimentalDecorators: true, verbatimModuleSyntax: true } },
  })
  const exports = new Set()
  for (const node of parseAst(code).body) {
    const name = node.source?.value
    if (name && !name.startsWith('.')) assert.ok(Object.hasOwn(imports, name), `${label} ${file} 缺少 ${name} 映射`)
    if (node.type === 'ExportDefaultDeclaration') exports.add('default')
    if (node.type === 'ExportNamedDeclaration') {
      for (const specifier of node.specifiers) exports.add(specifier.exported.name)
    }
  }
  if (componentExport) assert.ok(exports.has(componentExport), `${label} ${file} 缺少导出 ${componentExport}`)
}

const assets = new Set()
let count = 0
for (const id of playgroundExamples) {
  for (const [framework, runtime] of Object.entries(bundledRuntimes)) {
    const label = `${id} (${framework})`
    const source = sources[id][framework]
    assert.ok(source, `${label} 缺少示例入口`)
    const hash = links[id]?.[framework]
    assert.ok(hash?.startsWith('#code=v2.'), `${label} 缺少项目链接`)
    const project = await readProjectSnapshot(hash)
    assert.equal(project.framework, framework, label)
    assert.equal(project.entry, source.entry, label)
    assert.ok(project.componentExport, `${label} 缺少组件导出名称`)

    const { imports } = JSON.parse(project.files['import-map.json'])
    for (const [name, url] of Object.entries(runtime.imports)) assert.equal(imports[name], url, `${label} ${name}`)
    for (const [file, code] of Object.entries(source.files)) {
      assert.equal(project.files[file], code, `${label} ${file}`)
      await checkModule(file, code, imports, file === project.entry ? project.componentExport : undefined, label)
    }
    for (const [name, url] of Object.entries(imports)) {
      if (name.startsWith('@opentiny/tiny-robot')) {
        assert.match(url, framework === 'vue' && !workspace ? /^https:\/\// : /^\.\/vendor\//, `${label} ${name}`)
      }
      if (url.startsWith('https://')) continue
      assert.match(url, /^\.\/vendor\/[\w.-]+$/, `${label} ${name}`)
      if (!assets.has(url)) {
        const asset = statSync(new URL(url, playground), { throwIfNoEntry: false })
        assert.ok(asset?.isFile() && asset.size > 0, `${label} 缺少构建资源 ${url}`)
        assets.add(url)
      }
    }
    count++
  }
}
console.log(`Verified ${count} Playground projects and ${assets.size} local assets.`)
