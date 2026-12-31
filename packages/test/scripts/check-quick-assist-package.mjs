import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import vm from 'node:vm'

// Resolve the actual public package, not a source alias. Optional argument lets
// the same check run against an unpacked npm tarball in an isolated directory.
const require = createRequire(import.meta.url)
const packageRoot = process.argv[2]
  ? `${process.argv[2].replace(/\/$/, '')}/`
  : fileURLToPath(new URL('../../components/', import.meta.url))
const packageURL = pathToFileURL(packageRoot)
const metadata = JSON.parse(await readFile(new URL('package.json', packageURL), 'utf8'))
assert.equal(metadata.name, '@opentiny/tiny-robot')
assert.ok(metadata.files?.includes('dist'), 'Published files must include dist')
assert.ok(!metadata.files?.includes('vanilla'), 'The vanilla forwarding directory must not be published')
assert.equal(metadata.types, './dist/index.d.ts')
assert.equal(metadata.exports?.['.']?.types, './dist/index.d.ts')
assert.equal(metadata.exports?.['./vanilla']?.types, './dist/vanilla/index.d.ts')
assert.equal(metadata.exports?.['./vanilla']?.default, './dist/vanilla/index.js')
assert.equal(metadata.exports?.['./vanilla/locales/zh-CN']?.types, './dist/vanilla/locales/zh-CN/index.d.ts')
assert.equal(metadata.exports?.['./vanilla/locales/zh-CN']?.default, './dist/vanilla/locales/zh-CN/index.js')
assert.equal(
  metadata.exports?.['./vanilla/locales/zh-CN/quick-assist']?.types,
  './dist/vanilla/locales/zh-CN/quick-assist.d.ts',
)
assert.equal(
  metadata.exports?.['./vanilla/locales/zh-CN/quick-assist']?.default,
  './dist/vanilla/locales/zh-CN/quick-assist.js',
)
assert.equal(metadata.exports?.['./vanilla/locales/en-US']?.types, './dist/vanilla/locales/en-US/index.d.ts')
assert.equal(metadata.exports?.['./vanilla/locales/en-US']?.default, './dist/vanilla/locales/en-US/index.js')
assert.equal(
  metadata.exports?.['./vanilla/locales/en-US/quick-assist']?.types,
  './dist/vanilla/locales/en-US/quick-assist.d.ts',
)
assert.equal(
  metadata.exports?.['./vanilla/locales/en-US/quick-assist']?.default,
  './dist/vanilla/locales/en-US/quick-assist.js',
)
assert.equal(metadata.exports?.['./vanilla/style.css'], './dist/vanilla/style.css')
assert.equal(metadata.exports?.['./dist/*'], './dist/*')
assert.equal(metadata.exports?.['./package.json'], './package.json')
assert.equal(metadata.typesVersions?.['*']?.vanilla?.[0], 'dist/vanilla/index.d.ts')
await assert.rejects(readFile(new URL('vanilla/package.json', packageURL)), { code: 'ENOENT' })
const declarations = await readFile(new URL('dist/vanilla/index.d.ts', packageURL), 'utf8')
assert.ok(!/\bfrom\s*['"]\./u.test(declarations), 'Vanilla declarations must not depend on relative modules')
assert.ok(
  !/\bimport\s*\(\s*['"]\./u.test(declarations),
  'Vanilla declarations must not depend on relative import types',
)
await readFile(new URL('dist/vanilla/style.css', packageURL))

if (!process.argv[2]) {
  for (const path of [
    '@opentiny/tiny-robot',
    '@opentiny/tiny-robot/dist/style.css',
    '@opentiny/tiny-robot/vanilla',
    '@opentiny/tiny-robot/vanilla/locales/zh-CN',
    '@opentiny/tiny-robot/vanilla/locales/zh-CN/quick-assist',
    '@opentiny/tiny-robot/vanilla/locales/en-US',
    '@opentiny/tiny-robot/vanilla/locales/en-US/quick-assist',
    '@opentiny/tiny-robot/vanilla/style.css',
    '@opentiny/tiny-robot/dist/container/index.js',
    '@opentiny/tiny-robot/dist/vanilla/vanilla.umd.js',
    '@opentiny/tiny-robot/dist/vanilla/vanilla.global.js',
    '@opentiny/tiny-robot/dist/vanilla/locales/en-US.global.js',
    '@opentiny/tiny-robot/package.json',
  ])
    assert.ok(require.resolve(path), `Public path did not resolve: ${path}`)
}

// Resolve package subpaths as a consumer would. For an extracted tarball, put
// only a temporary node_modules symlink next to it; no install or network is needed.
let consumerRequire = require
let consumerRoot = fileURLToPath(new URL('../', import.meta.url))
if (process.argv[2]) {
  consumerRoot = await mkdtemp(join(tmpdir(), 'quickassist-package-check-'))
  const scopedModules = join(consumerRoot, 'node_modules', '@opentiny')
  await mkdir(scopedModules, { recursive: true })
  await symlink(fileURLToPath(packageURL), join(scopedModules, 'tiny-robot'), 'dir')
  consumerRequire = createRequire(join(consumerRoot, 'consumer.cjs'))
}
for (const path of [
  '@opentiny/tiny-robot',
  '@opentiny/tiny-robot/dist/style.css',
  '@opentiny/tiny-robot/vanilla',
  '@opentiny/tiny-robot/vanilla/locales/zh-CN',
  '@opentiny/tiny-robot/vanilla/locales/zh-CN/quick-assist',
  '@opentiny/tiny-robot/vanilla/locales/en-US',
  '@opentiny/tiny-robot/vanilla/locales/en-US/quick-assist',
  '@opentiny/tiny-robot/vanilla/style.css',
  '@opentiny/tiny-robot/dist/container/index.js',
  '@opentiny/tiny-robot/dist/vanilla/vanilla.umd.js',
  '@opentiny/tiny-robot/dist/vanilla/vanilla.global.js',
  '@opentiny/tiny-robot/dist/vanilla/locales/en-US.global.js',
  '@opentiny/tiny-robot/package.json',
])
  assert.ok(consumerRequire.resolve(path), `Published package path did not resolve: ${path}`)

// Native ESM package-name imports must work, not only direct artifact URLs.
execFileSync(
  process.execPath,
  [
    '--input-type=module',
    '-e',
    "import { createQuickAssist } from '@opentiny/tiny-robot/vanilla'; if (typeof createQuickAssist !== 'function') process.exit(1)",
  ],
  { cwd: consumerRoot, stdio: 'pipe' },
)

// Importing the ESM artifact must work without a browser or a Vue runtime.
// Compile an isolated ESM consumer against the same public package, including
// an extracted tarball when supplied. Reading .d.ts files cannot catch broken
// re-exports under Node's mandatory-extension resolution rules.
const typeConsumerRoot = await mkdtemp(join(tmpdir(), 'quickassist-types-check-'))
await mkdir(join(typeConsumerRoot, 'node_modules', '@opentiny'), { recursive: true })
await symlink(fileURLToPath(packageURL), join(typeConsumerRoot, 'node_modules', '@opentiny', 'tiny-robot'), 'dir')
await writeFile(join(typeConsumerRoot, 'package.json'), JSON.stringify({ type: 'module' }))
await writeFile(
  join(typeConsumerRoot, 'index.ts'),
  `import { createQuickAssist, configureVanillaLocale, createI18nStore, type QuickAssistOptions, type QuickAssistInputOptions, type QuickAssistMessages, type AIRequest } from '@opentiny/tiny-robot/vanilla';
import enUS from '@opentiny/tiny-robot/vanilla/locales/en-US';
import quickAssistEnUS from '@opentiny/tiny-robot/vanilla/locales/en-US/quick-assist';
const input: QuickAssistInputOptions = { placeholder: 'Ask AI', ariaLabel: 'Question', submitLabel: 'Send', maxLengthExceededMessage: 'Limit exceeded', maxLength: 50 };
const messages: QuickAssistMessages = { loading: 'Loading', empty: 'No suggestions', error: 'Suggestions unavailable' };
type RemovedMessageKeys = 'placeholder' | 'inputTooLong' | 'inputLabel' | 'submitLabel' | 'defaultExplain' | 'defaultUseCase';
type AssertNever<T extends never> = T;
type RemovedFieldsMustStayRemoved = AssertNever<Extract<keyof QuickAssistMessages, RemovedMessageKeys>>;
const store = createI18nStore({ locale: enUS, locales: [quickAssistEnUS] });
const stopLocale: () => void = configureVanillaLocale({ source: 'document', locales: [enUS] });
stopLocale();
const options: QuickAssistOptions = { i18n: store, input, messages, adapter: { submit(request: AIRequest) { console.log(request.context.text); } } };
createQuickAssist(options).destroy();
store.dispose();
`,
)
for (const resolution of ['nodenext', 'node16']) {
  for (const skipLibCheck of [false, true]) {
    execFileSync(
      process.execPath,
      [
        require.resolve('typescript/lib/tsc.js'),
        '--noEmit',
        '--strict',
        '--moduleResolution',
        resolution,
        '--module',
        resolution,
        '--target',
        'es2022',
        '--lib',
        'es2022,dom',
        ...(skipLibCheck ? ['--skipLibCheck'] : []),
        'index.ts',
      ],
      { cwd: typeConsumerRoot, stdio: 'pipe' },
    )
  }
}

const esmSource = await readFile(new URL('dist/vanilla/index.js', packageURL), 'utf8')
const esm = await import(new URL('dist/vanilla/index.js', packageURL).href)
assert.equal(typeof esm.createQuickAssist, 'function')
assert.equal(typeof esm.configureVanillaTheme, 'function')
assert.equal(typeof esm.configureVanillaLocale, 'function')
assert.equal(typeof esm.createI18nStore, 'function')
const umd = await readFile(new URL('dist/vanilla/vanilla.umd.js', packageURL), 'utf8')
const iife = await readFile(new URL('dist/vanilla/vanilla.global.js', packageURL), 'utf8')

// Default Vanilla ESM/UMD/IIFE bundles must only embed zh-CN fallback, never en-US strings.
for (const [label, source] of [
  ['ESM', esmSource],
  ['UMD', umd],
  ['IIFE', iife],
]) {
  for (const forbidden of ['AI Quick Assist', 'Tell AI what you want to do', 'Select model']) {
    assert.ok(!source.includes(forbidden), `Vanilla ${label} default bundle must not contain "${forbidden}"`)
  }
}

// Explicit Vanilla locale ESM subpaths and zero-side-effect UMD/IIFE global locale script.
const vanillaEnEsm = await import(new URL('dist/vanilla/locales/en-US/index.js', packageURL).href)
assert.equal(vanillaEnEsm.default?.locale, 'en-US')
assert.equal(vanillaEnEsm.default?.messages?.quickAssist?.triggerLabel, 'AI Quick Assist')
const vanillaQaEnEsm = await import(new URL('dist/vanilla/locales/en-US/quick-assist.js', packageURL).href)
assert.equal(vanillaQaEnEsm.default?.messages?.quickAssist?.submitLabel, 'Send question')

const globalEnScript = await readFile(new URL('dist/vanilla/locales/en-US.global.js', packageURL), 'utf8')
const localeSandbox = vm.createContext({})
vm.runInContext(globalEnScript, localeSandbox)
assert.deepEqual(Object.keys(localeSandbox), ['TinyRobotVanillaLocales'])
assert.equal(localeSandbox.TinyRobotVanillaLocales['en-US']?.locale, 'en-US')
assert.equal(localeSandbox.TinyRobotVanillaLocales['en-US']?.messages?.quickAssist?.triggerLabel, 'AI Quick Assist')
assert.ok(Object.isFrozen(localeSandbox.TinyRobotVanillaLocales['en-US']), 'Global locale pack must be frozen')
assert.throws(() => {
  'use strict'
  localeSandbox.TinyRobotVanillaLocales['en-US'] = null
})

const sandbox = vm.createContext({})
vm.runInContext(umd, sandbox)
assert.equal(typeof sandbox.TinyRobotVanilla?.createQuickAssist, 'function')
assert.equal(typeof sandbox.TinyRobotVanilla?.configureVanillaTheme, 'function')
assert.equal(typeof sandbox.TinyRobotVanilla?.configureVanillaLocale, 'function')
assert.equal(typeof sandbox.TinyRobotVanilla?.createI18nStore, 'function')
assert.deepEqual(Object.keys(sandbox), ['TinyRobotVanilla'])

for (const amd of [false, true]) {
  let amdCalls = 0
  const define = () => {
    amdCalls += 1
  }
  define.amd = {}
  const require = () => {}
  const browser = vm.createContext(amd ? { define, require } : {})
  vm.runInContext(iife, browser)
  assert.equal(typeof browser.TinyRobotVanilla?.createQuickAssist, 'function')
  assert.equal(typeof browser.TinyRobotVanilla?.configureVanillaTheme, 'function')
  assert.equal(typeof browser.TinyRobotVanilla?.configureVanillaLocale, 'function')
  assert.equal(typeof browser.TinyRobotVanilla?.createI18nStore, 'function')
  assert.deepEqual(Object.keys(browser.TinyRobotVanilla), Object.keys(sandbox.TinyRobotVanilla))
  assert.equal(amdCalls, 0, 'IIFE must not register an AMD module')
  if (amd) {
    assert.equal(browser.define, define)
    assert.equal(browser.define.amd, define.amd)
    assert.equal(browser.require, require)
  }
}

let amdExports
const define = (dependencies, factory) => {
  assert.deepEqual(Array.from(dependencies), ['exports'])
  amdExports = {}
  factory(amdExports)
}
define.amd = {}
const amd = vm.createContext({ define })
vm.runInContext(umd, amd)
assert.equal(amd.TinyRobotVanilla, undefined, 'UMD must retain its AMD export semantics')
assert.equal(typeof amdExports?.createQuickAssist, 'function')
assert.equal(typeof amdExports?.configureVanillaTheme, 'function')
assert.equal(typeof amdExports?.configureVanillaLocale, 'function')
assert.equal(typeof amdExports?.createI18nStore, 'function')

const css = await readFile(new URL('dist/vanilla/style.css', packageURL), 'utf8')
assert.ok(css.includes('.tr-quick-assist'), 'Missing scoped QuickAssist CSS')
assert.ok(css.includes("data-tr-vanilla-color-mode='dark'"), 'Missing standalone dark theme')
assert.ok(!/(?:^|\})\s*:root\b/m.test(css), 'QuickAssist CSS must not install global tokens')
await readFile(new URL('dist/vanilla/index.d.ts', packageURL))
console.log(
  'QuickAssist public paths, ESM/UMD/IIFE import safety, AMD exports, CSS and NodeNext/Node16 consumer types passed.',
)
