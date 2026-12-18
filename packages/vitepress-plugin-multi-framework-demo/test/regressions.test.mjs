import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { demoFiles } from '../dist/build/dependencies.js'
import { prepareExamples } from '../dist/build/prepare.js'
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

test('registers a Vue-only use case with only its real preview and Playground entry', (t) => {
  const { write, examples } = fixture(t)
  write('Demo.vue', '<template>Vue only</template>')
  const prepared = prepareExamples(examples, true, ['button-basic'])
  assert.match(prepared.registry, /vue: .*button\/basic\/Demo\.vue/)
  assert.deepEqual(Object.keys(prepared.playground.get('button-basic')), ['vue'])
})

test('prepares selected component groups while keeping unrelated demos outside the snapshot', async (t) => {
  const { examples, root, write } = fixture(t)
  write('Demo.vue', '<template>Standalone Vue demo</template>')
  write('../../shared/counter/basic/Counter.tsx', 'export default () => null')
  write('../../theme-provider/theme/Theme.tsx', 'export default () => null')

  const snapshot = await createDemoSnapshot(
    examples,
    false,
    join(root, 'cache'),
    [],
    ['shared/counter', 'theme-provider'],
  )
  try {
    assert.deepEqual(
      [...snapshot.output.keys()],
      [
        join('.generated', 'counter', 'basic', 'Counter.tsx'),
        join('.generated', 'theme-provider', 'theme', 'Theme.tsx'),
      ],
    )
  } finally {
    snapshot.dispose()
  }
})

test('collects local CSS imports and leaves both forms of package imports for Vite', (t) => {
  const { write, useCase, examples } = fixture(t)
  const entry = write('Demo.tsx', 'export default () => null')
  write('parts/theme.css', '@import "tokens.css";')
  write('parts/tokens.css', '.local { color: purple }')
  write('styles.css', '')
  const styles = [
    "@import 'example-theme';",
    '@import url(example-theme/normalize.css);',
    '@IMPORT /* load the theme */ URL("./parts/theme.css") screen;',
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

test('collects real CSS dependencies without interpreting quoted declaration text', (t) => {
  const { write, useCase, examples } = fixture(t)
  const entry = write('Demo.tsx', 'export default () => null')
  write('real.svg', '<svg/>')
  const styles = String.raw`
    .label::before { content: "before \"url(missing.svg)\"" }
    .label::after { content: '@import "missing.css"' }
    .icon { background: url("./real.svg") }
  `
  assert.deepEqual(demoFiles(entry, useCase, examples, styles), ['real.svg'])
})

test('collects an encoded CSS asset under its actual filename', (t) => {
  const { write, useCase, examples } = fixture(t)
  const entry = write('Demo.tsx', 'export default () => null')
  write('assets/按钮 icon.svg', '<svg/>')
  const styles = '.icon { background: url("./assets/%E6%8C%89%E9%92%AE%20icon.svg?v=a%20b#mark") }'
  assert.deepEqual(demoFiles(entry, useCase, examples, styles), ['assets/按钮 icon.svg'])
  assert.throws(
    () => demoFiles(entry, useCase, examples, '.icon { background: url("%2e%2e/outside.svg") }'),
    /当前用例目录外/,
  )
})

for (const filename of ['Demo.vue', 'styles.css']) {
  test(`refuses a symbolic link outside the examples root for ${filename}`, (t) => {
    const { write, root, examples, useCase } = fixture(t)
    const demo = '<template>Demo</template>\n<style>\n/* @example-styles */\n</style>'
    if (filename === 'styles.css') write('Demo.vue', demo)
    const outside = join(root, 'outside.txt')
    writeFileSync(outside, filename === 'Demo.vue' ? demo : '.external { color: red }')
    mkdirSync(useCase, { recursive: true })
    symlinkSync(outside, join(useCase, filename), 'file')
    assert.throws(() => prepareExamples(examples, false), /示例根目录外/)
  })
}

for (const [runtimeExt, sourceExt] of [
  ['mjs', 'mts'],
  ['jsx', 'tsx'],
  ['cjs', 'cts'],
]) {
  test(`collects .${sourceExt} for a .${runtimeExt} import and prefers an existing .${runtimeExt}`, (t) => {
    const { write, useCase, examples } = fixture(t)
    const entry = write('Demo.tsx', `export { Demo as default } from './parts/demo.${runtimeExt}'`)
    write(`parts/demo.${sourceExt}`, 'export const Demo = () => null')
    assert.deepEqual(demoFiles(entry, useCase, examples, ''), [`parts/demo.${sourceExt}`])
    write(`parts/demo.${runtimeExt}`, 'export const Demo = () => null')
    assert.deepEqual(demoFiles(entry, useCase, examples, ''), [`parts/demo.${runtimeExt}`])
  })
}

test('publishes local assets referenced by a scoped Angular stylesheet', async (t) => {
  const { write, root, examples } = fixture(t)
  symlinkSync(fileURLToPath(new URL('../node_modules', import.meta.url)), join(root, 'node_modules'), 'junction')
  write(
    'demo.component.ts',
    `
    import { Component } from '@angular/core'
    @Component({
      selector: 'demo-icon',
      template: '<span class="icon"></span>',
      styleUrls: ['./parts/demo.css'],
      styles: \`
        /* @example-styles */
      \`,
    })
    export class Demo {}
  `,
  )
  write(
    'parts/demo.css',
    `
    @import 'https://example.test/first.css';
    @import url('./nested/extra.css') screen;
    @import 'https://example.test/remote.css' layer(remote) supports(display: grid);
    .icon { background: url('../assets/demo%20icon.svg?v=a%20b#mark') }
    .label::before { content: "url('../assets/demo icon.svg')" }
    .external { background: url('https://example.test/icon.svg') }
    .local-fragment { filter: url('#local') }
  `,
  )
  write('parts/nested/extra.css', `@import './theme.css' layer(theme) supports(display: grid);`)
  write('parts/nested/theme.css', `.nested { background: url('./nested.svg') }`)
  write('parts/nested/nested.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>')
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path id="mark"/></svg>'
  write('assets/demo icon.svg', svg)
  const snapshot = await createDemoSnapshot(examples, false, join(root, 'cache'))
  try {
    const compiled = snapshot.output.get(join('.angular', 'button', 'basic', 'demo.component.js'))
    const source = ts.createSourceFile('demo.js', compiled, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
    let emittedStyles
    function findStyles(node) {
      if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'styles') {
        emittedStyles ??= node.initializer.getText(source)
      }
      ts.forEachChild(node, findStyles)
    }
    findStyles(source)
    const [styles] = runInNewContext(emittedStyles, {
      document: { baseURI: 'https://preview.example.test/review/_examples/index.html' },
      URL,
    })
    const [localImport, extraUrl] = /@import url\("(data:text\/css[^"]+)"\) screen;/.exec(styles)
    const remoteImport = "@import 'https://example.test/remote.css' layer(remote) supports(display: grid);"
    const firstImport = "@import 'https://example.test/first.css';"
    assert.equal(styles.slice(0, styles.indexOf(localImport)).trim(), firstImport)
    assert.ok(
      styles
        .slice(styles.indexOf(localImport) + localImport.length)
        .trimStart()
        .startsWith(remoteImport),
    )
    const extra = decodeURIComponent(extraUrl.split(',')[1].replaceAll('%COMP%', 'ng-test'))
    const [, themeUrl] = /@import url\("(data:text\/css[^"]+)"\) layer\(theme\) supports\(display: grid\);/.exec(extra)
    const theme = decodeURIComponent(themeUrl.split(',')[1])
    assert.match(theme, /\.nested\[_ngcontent-ng-test\]/)
    assert.match(
      theme,
      /https:\/\/preview\.example\.test\/review\/_examples\/angular-assets\/button\/basic\/parts\/nested\/nested\.svg/,
    )
    assert.match(styles, /\.icon\[_ngcontent-%COMP%\]/)
    assert.match(styles, /content: "url\('\.\.\/assets\/demo icon\.svg'\)"/)
    assert.ok(snapshot.output.has(join('public', 'angular-assets', 'button', 'basic', 'parts', 'nested', 'nested.svg')))
    assert.match(styles, /\.\/angular-assets\/button\/basic\/assets\/demo%20icon\.svg\?v=a%20b#mark/)
    assert.match(styles, /https:\/\/example\.test\/icon\.svg/)
    assert.match(styles, /url\(.*#local/)
    assert.equal(
      snapshot.output.get(join('public', 'angular-assets', 'button', 'basic', 'assets', 'demo icon.svg')).toString(),
      svg,
    )
  } finally {
    snapshot.dispose()
  }
})

test('publishes local assets from inline Angular styles relative to their declaring component', async (t) => {
  const { write, root, examples } = fixture(t)
  symlinkSync(fileURLToPath(new URL('../node_modules', import.meta.url)), join(root, 'node_modules'), 'junction')
  write(
    'demo.component.ts',
    `
    import { Component } from '@angular/core'
    import { Detail } from './parts/detail'
    @Component({
      selector: 'demo-inline',
      template: '<span class="icon"></span><demo-detail/>',
      imports: [Detail],
      styles: \`
        /* @example-styles */
        .icon { background: url('./plain.svg') }
        .icon::after { content: "url(./missing.svg)" }
      \`,
    })
    export class Demo {}
  `,
  )
  write(
    'parts/detail.ts',
    `
    import { Component } from '@angular/core'
    @Component({
      selector: 'demo-detail',
      template: '<span class="detail"></span>',
      styles: ['.detail { background: url("./encoded%20icon.svg?v=a%20b#mark") }'],
    })
    export class Detail {}
  `,
  )
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path id="mark"/></svg>'
  write('plain.svg', svg)
  write('parts/encoded icon.svg', svg)

  const snapshot = await createDemoSnapshot(examples, false, join(root, 'cache'))
  try {
    const preview = snapshot.output.get(join('.angular', 'button', 'basic', 'demo.component.js'))
    const detail = snapshot.output.get(join('.angular', 'button', 'basic', 'parts', 'detail.js'))
    assert.match(preview, /\.icon\[_ngcontent-%COMP%\].*\.\/angular-assets\/button\/basic\/plain\.svg/)
    assert.match(preview, /content: .*url\(\.\/missing\.svg\)/)
    assert.match(
      detail,
      /\.detail\[_ngcontent-%COMP%\].*\.\/angular-assets\/button\/basic\/parts\/encoded%20icon\.svg\?v=a%20b#mark/,
    )
    for (const file of ['plain.svg', 'parts/encoded icon.svg']) {
      const output = snapshot.output.get(join('public', 'angular-assets', 'button', 'basic', file))
      assert.equal(output.toString(), svg)
    }
  } finally {
    snapshot.dispose()
  }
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

test('keeps the last usable files when a development publish fails mid-update', (t) => {
  const { root } = fixture(t)
  const out = join(root, 'live')
  const old = {
    output: new Map([
      ['.generated/demo.vue', 'old source'],
      ['.angular/helper/file', 'old helper'],
    ]),
  }
  publishDevSnapshot(out, old)
  const recovered = {
    output: new Map([
      ['.generated/demo.vue', 'new source'],
      ['.angular/helper', 'new helper'],
    ]),
  }
  // The final write needs a directory at a path already written as a file.
  const blocked = join('public', 'blocked')
  const updated = {
    output: new Map([
      ...recovered.output,
      [blocked, 'file in the way'],
      [join(blocked, 'asset.txt'), 'cannot be written'],
    ]),
  }
  assert.throws(() => publishDevSnapshot(out, updated), { syscall: 'mkdir' })
  assert.equal(readFileSync(join(out, '.generated/demo.vue'), 'utf8'), 'old source')
  assert.equal(readFileSync(join(out, '.angular/helper/file'), 'utf8'), 'old helper')
  assert.equal(existsSync(join(out, 'public')), false)

  publishDevSnapshot(out, recovered)
  assert.equal(readFileSync(join(out, '.generated/demo.vue'), 'utf8'), 'new source')
  assert.equal(readFileSync(join(out, '.angular/helper'), 'utf8'), 'new helper')
})

const exportCases = [
  { name: 'type-only star', source: "export type * from './parts/demo'", runtime: false },
  {
    name: 'type-only import followed by named export',
    source: "import type { Demo } from './parts/demo'; export { Demo }",
    runtime: false,
  },
  {
    name: 'type-only import followed by default export',
    source: "import type Demo from './parts/demo'; export default Demo",
    runtime: false,
  },
  {
    name: 'ordinary star through a type-only barrel',
    source: "export * from './parts/barrel'",
    barrel: "export type * from './demo'",
    runtime: false,
  },
  { name: 'explicit named type-only re-export', source: "export { type Demo } from './parts/demo'", runtime: false },
  {
    name: 'runtime star after a named type-only export',
    source: "export type { Demo } from './parts/types'; export * from './parts/demo'",
    runtime: true,
  },
  {
    name: 'runtime star after an inline type-only export',
    source: "export { type Demo } from './parts/types'; export * from './parts/demo'",
    runtime: true,
  },
  { name: 'direct default value', source: 'export default class Demo {}', runtime: true },
  { name: 'ordinary named value re-export', source: "export { Demo } from './parts/demo'", runtime: true },
  {
    name: 'ordinary import followed by default export',
    source: "import Demo from './parts/demo'; export default Demo",
    runtime: true,
  },
  {
    name: 'ordinary star alongside a type-only path through the same barrel',
    source: "export type * from './parts/barrel'; export * from './parts/barrel'",
    barrel: "export * from './demo'",
    runtime: true,
  },
]

for (const [framework, entry] of [
  ['React', 'Demo.tsx'],
  ['Angular', 'Demo.component.ts'],
]) {
  test('validates runtime exports in ' + framework + ' example entries', async (t) => {
    for (const { name, source, barrel, runtime } of exportCases) {
      await t.test(name, (t) => {
        const { write, examples } = fixture(t)
        write('Demo.vue', '<template>Demo</template>\n<style>\n/* @example-styles */\n</style>')
        write('Demo.tsx', '/* @example-styles */\nexport const Demo = () => null')
        write('Demo.component.ts', '/* @example-styles */\nexport class Demo {}')
        write('parts/demo.ts', 'export class Demo {}\nexport default Demo')
        write('parts/types.ts', 'export interface Demo { id: string }')
        if (barrel) write('parts/barrel.ts', barrel)
        write(entry, '/* @example-styles */\n' + source)

        if (runtime) {
          assert.match(prepareExamples(examples).registry, /"button-basic":/)
        } else {
          assert.throws(() => prepareExamples(examples), new RegExp(framework + ' 示例 .* 缺少默认导出或命名导出 Demo'))
        }
      })
    }
  })
}

test('accepts a React component re-exported from JSX', (t) => {
  const { write, examples } = fixture(t)
  write('Demo.vue', '<template>Demo</template>\n<style>\n/* @example-styles */\n</style>')
  write('Demo.tsx', "/* @example-styles */\nexport * from './parts/demo.jsx'")
  write('Demo.component.ts', '/* @example-styles */\nexport class Demo {}')
  write('parts/demo.jsx', 'export const Demo = () => <p>Demo</p>')
  assert.match(prepareExamples(examples).registry, /"button-basic":/)
})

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
    {
      name: 'local registry spreads',
      source:
        'const shared = { MultiFrameworkSwitcher }; const alias = shared; const nested = { ...alias }; export default { components: { ...nested } }',
    },
    {
      name: 'literal computed registration for the preview',
      localName: 'MultiFrameworkExamplePreview',
      registeredName: 'MultiFrameworkExamplePreview',
      source: "export default { ['components']: { ['MultiFrameworkExamplePreview']: MultiFrameworkExamplePreview } }",
    },
    {
      name: 'options-level spread',
      source: 'const base = ' + options + '; export default { ...base }',
    },
    {
      name: 'last spread wins through nested local aliases',
      source:
        'const base = ' +
        options +
        '; const alias = base; const nested = { ...alias }; export default { ...base, components: {}, ...nested }',
    },
    {
      name: 'explicit registry after a spread wins',
      registeredName: 'MultiFrameworkExamplePreview',
      source:
        'const base = { components: { MultiFrameworkSwitcher: {} } }; export default { ...base, components: { MultiFrameworkExamplePreview } }',
    },
    {
      name: 'spread registry after an explicit registry wins',
      registeredName: 'MultiFrameworkExamplePreview',
      source:
        'const base = { components: { MultiFrameworkExamplePreview } }; export default { components: { MultiFrameworkSwitcher: {} }, ...base }',
    },
    {
      name: 'spread with an empty registry enables automatic imports',
      localName: 'Wrapper',
      registeredName: null,
      source:
        'const base = { components: {} }; export default { components: { MultiFrameworkSwitcher: Wrapper }, ...base }',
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

  for (const [
    index,
    { name, source, lang = 'js', registeredName = 'MultiFrameworkSwitcher', localName = registeredName },
  ] of cases.entries()) {
    await t.test(name, async () => {
      const env = { path: join(root, index + '.md') }
      const script = `import ${localName} from './Local.vue'\n${source}`
      const rendered = md.render(`<script lang="${lang}">\n${script}\n</script>\n\n${html}`, env)
      const scriptSource = env.sfcBlocks.scripts.map(({ content }) => content).join('\n')
      const { descriptor } = parse(scriptSource + '<template>' + rendered + '</template>')
      const compiled = compileScript(descriptor, { id: 'page' })
      await transformWithEsbuild(compiled.content, 'page.' + lang)
      const pluginComponents = {
        MultiFrameworkSwitcher: 'FrameworkSwitcher.vue',
        MultiFrameworkExamplePreview: 'ExamplePreview.vue',
      }
      for (const [autoName, file] of Object.entries(pluginComponents)) {
        if (autoName !== registeredName) {
          assert.equal(compiled.imports[autoName]?.source.endsWith('/components/' + file), true)
        }
      }
      assert.equal(compiled.imports[localName]?.source, './Local.vue')
      if (registeredName && localName !== registeredName) assert.equal(compiled.imports[registeredName], undefined)
    })
  }
})

test('preserves a parenthesized options factory with and without script setup', async (t) => {
  const { root, examples } = fixture(t)
  const { markdownPlugin } = multiFrameworkDemo({ examplesDir: examples })
  const md = await createMarkdownRenderer(root, { config: markdownPlugin })
  const source = [
    '<script>',
    'const __multiFrameworkDemoOptions = "SiteWrapper"',
    'const Wrapper = { name: __multiFrameworkDemoOptions }',
    'export default (function (options) { return options }({ components: { MultiFrameworkSwitcher: Wrapper } }))',
    '</script>',
  ].join('\n')

  for (const setup of [false, true]) {
    await t.test(setup ? 'with script setup' : 'with only the normal script', async () => {
      const extraScript = setup ? '<script setup>\nconst title = "Example"\n</script>\n\n' : ''
      const env = { path: join(root, setup ? 'setup.md' : 'normal.md') }
      const html = md.render(source + '\n\n' + extraScript + '<MultiFrameworkSwitcher />', env)
      const scripts = env.sfcBlocks.scripts.map(({ content }) => content).join('\n')
      const { descriptor } = parse(scripts + '<template>' + html + '</template>')
      const compiled = compileScript(descriptor, { id: 'page', genDefaultAs: '__page' })
      const { code } = await transformWithEsbuild(compiled.content + '\nexport default __page', 'page.js')
      const { default: options } = await import('data:text/javascript,' + encodeURIComponent(code))
      assert.equal(options.components?.MultiFrameworkSwitcher?.name, 'SiteWrapper')
    })
  }
})
