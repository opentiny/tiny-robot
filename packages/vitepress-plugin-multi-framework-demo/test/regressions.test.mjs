import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { demoFiles } from '../dist/build/dependencies.js'
import { createDemoSnapshot, publishDevSnapshot } from '../dist/build/snapshot.js'
import { multiFrameworkDemo } from '../dist/index.js'
import { transformWithEsbuild } from 'vite'
import { createMarkdownRenderer } from 'vitepress'
import { compileScript, parse } from 'vue/compiler-sfc'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'mf-demo-test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const examples = join(root, 'examples')
  const useCase = join(examples, 'button/basic')
  function write(path, content) {
    const target = join(useCase, path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, content)
    return target
  }
  return { root, examples, useCase, write }
}

test('collects local CSS imports and leaves both forms of package imports for Vite', (t) => {
  const { write, useCase, examples } = fixture(t)
  const entry = write('Demo.tsx', 'export default () => null')
  write('parts/theme.css', '@import "tokens.css";')
  write('parts/tokens.css', '.local { color: purple }')
  write('styles.css', '')
  const styles = [
    "@import 'example-theme';",
    '@import url(example-theme/normalize.css);',
    '@IMPORT URL("./parts/theme.css") screen;',
    "@import 'https://example.test/remote.css';",
    "@import url('https://example.test/remote.css');",
  ].join('\n')
  assert.deepEqual(demoFiles(entry, useCase, examples, styles), ['parts/theme.css', 'parts/tokens.css'])
  assert.throws(() => demoFiles(entry, useCase, examples, '@import url(./missing.css);'), /找不到 Demo 引用的文件/)
  assert.throws(() => demoFiles(entry, useCase, examples, '@import url(../outside.css);'), /当前用例目录外/)
  assert.throws(() => demoFiles(entry, useCase, examples, '@import "foo/../../outside.css";'), /当前用例目录外/)
  assert.throws(
    () => demoFiles(entry, useCase, examples, '.sample { background: url(missing.png) }'),
    /找不到 Demo 引用的文件/,
  )
})

test('collects .mts for a .mjs import and prefers an existing .mjs', (t) => {
  const { write, useCase, examples } = fixture(t)
  const entry = write('Demo.tsx', 'export { Demo as default } from "./parts/demo.mjs"')
  write('parts/demo.mts', 'export const Demo = () => null')
  assert.deepEqual(demoFiles(entry, useCase, examples, ''), ['parts/demo.mts'])
  write('parts/demo.mjs', 'export const Demo = () => null')
  assert.deepEqual(demoFiles(entry, useCase, examples, ''), ['parts/demo.mjs'])
})

for (const [before, after] of [
  ['helper', 'helper/note.txt'],
  ['helper/note.txt', 'helper'],
]) {
  test('publishes development output when ' + before + ' changes to ' + after, async (t) => {
    const { write, root, examples, useCase } = fixture(t)
    write('Demo.vue', '<template>Demo</template>\n<style>\n/* @example-styles */\n</style>')
    const out = join(root, 'out')
    async function publish() {
      const snapshot = await createDemoSnapshot(examples, false, join(root, 'cache'))
      try {
        publishDevSnapshot(out, snapshot)
      } finally {
        snapshot.dispose()
      }
    }
    write(before, 'before')
    write('stale.txt', 'to be pruned')
    await publish()
    const output = join(out, '.generated/button/basic')
    assert.equal(readFileSync(join(output, before), 'utf8'), 'before')
    rmSync(join(useCase, 'helper'), { recursive: true })
    rmSync(join(useCase, 'stale.txt'))
    write(after, 'after')
    await publish()
    await publish()
    assert.equal(readFileSync(join(output, after), 'utf8'), 'after')
    assert.throws(() => readFileSync(join(output, 'stale.txt')), { code: 'ENOENT' })
  })
}

test('preserves explicit Markdown component registration alongside automatic imports', async (t) => {
  const { root, examples } = fixture(t)
  const { markdownPlugin } = multiFrameworkDemo({ examplesDir: examples })
  const md = await createMarkdownRenderer(root, { config: markdownPlugin })
  const html = '<MultiFrameworkSwitcher /><MultiFrameworkExamplePreview />'
  const options = '{ components: { MultiFrameworkSwitcher } }'
  const cases = [
    { name: 'direct registration', source: 'export default ' + options },
    {
      name: 'aliased registration in defineComponent',
      localName: 'Wrapper',
      source:
        "import { defineComponent } from 'vue'; export default defineComponent({ components: { 'MultiFrameworkSwitcher': Wrapper } })",
    },
    {
      name: 'local options and registry constants',
      localName: 'Wrapper',
      source:
        'const components = { MultiFrameworkSwitcher: Wrapper }; const options = { components }; export default options',
    },
    { name: 'parenthesized default export', source: 'export default (' + options + ')' },
    {
      name: 'TypeScript as assertion around the default export',
      lang: 'ts',
      source: 'export default ((' + options + ') as const)',
    },
    {
      name: 'TypeScript satisfies expression in defineComponent',
      lang: 'ts',
      source:
        "import { defineComponent } from 'vue'; export default defineComponent((" + options + ') satisfies object)',
    },
    {
      name: 'wrapped local options and registry constants',
      lang: 'ts',
      source:
        'const components = <object>({ MultiFrameworkSwitcher }); const options = ({ components }); export default (options!)',
    },
    {
      name: 'parenthesized registry property',
      source: 'export default { components: ({ MultiFrameworkSwitcher }) }',
    },
  ]

  for (const [index, { name, source, lang = 'js', localName = 'MultiFrameworkSwitcher' }] of cases.entries()) {
    await t.test(name, async () => {
      const env = { path: join(root, index + '.md') }
      const script = `import ${localName} from './Local.vue'\n${source}`
      const rendered = md.render(`<script lang="${lang}">\n${script}\n</script>\n\n${html}`, env)
      const scriptSource = env.sfcBlocks.scripts.map(({ content }) => content).join('\n')
      const { descriptor } = parse(scriptSource + '<template>' + rendered + '</template>')
      const compiled = compileScript(descriptor, { id: 'page' })
      await transformWithEsbuild(compiled.content, 'page.' + lang)
      assert.equal(
        compiled.imports.MultiFrameworkExamplePreview.source.endsWith('/components/ExamplePreview.vue'),
        true,
      )
      assert.equal(compiled.imports[localName].source, './Local.vue')
      if (localName === 'Wrapper') assert.equal(compiled.imports.MultiFrameworkSwitcher, undefined)
    })
  }
})
