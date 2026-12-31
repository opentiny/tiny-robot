import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { runStylesCheck } from '../packages/styles/scripts/check-styles.mjs'
import { packageManagerCommand } from './package-manager-command.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiny-robot-mf-tarballs-'))
const tsc = path.join(rootDir, 'packages/react/node_modules/typescript/bin/tsc')
const angularCompilerDir = path.join(rootDir, 'packages/angular/node_modules/@angular/compiler-cli')

function run(cmd, args, cwd, envOverride) {
  const options = {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...(envOverride ? { env: { ...process.env, ...envOverride } } : {}),
  }
  return execFileSync(...packageManagerCommand(cmd, args, options)).trim()
}

function collectBundleFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      collectBundleFiles(fullPath, files)
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.cjs')) {
      files.push(fullPath)
    }
  }
  return files
}

function pack(dir) {
  const output = run('pnpm', ['pack', '--pack-destination', tmpDir], dir)
  const lines = output.split(/\r?\n/).filter(Boolean)
  const tgzPath = lines[lines.length - 1]
  if (!tgzPath || !fs.existsSync(tgzPath)) {
    throw new Error(`Failed to locate packed tarball for ${dir}. Output:\n${output}`)
  }
  return tgzPath
}

function extractTarball(tgzPath, targetDir) {
  fs.mkdirSync(targetDir, { recursive: true })
  run('tar', ['-xzf', tgzPath, '-C', targetDir], tmpDir)
  return path.join(targetDir, 'package')
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`)
  }
}

/**
 * Automatically verifies every dual-format (ESM + CJS) export in `pkg.exports`:
 * - `import.types`, `import.default`, `require.types`, `require.default` exist in unpacked tarball
 * - optional bundle guard checks (e.g. zero `vue` imports)
 * Returns the list of full package import specifiers (e.g. `['@opentiny/tiny-robot-core', '@opentiny/tiny-robot-core/dom']`).
 */
function verifyDualFormatExports(pkgName, pkgJson, unpackedDir, { forbidVue = false } = {}) {
  const exportsMap = pkgJson.exports ?? {}
  assert(Object.keys(exportsMap).length > 0, `${pkgName}: package.json exports must not be empty`)
  const specifiers = []

  for (const [subpath, entry] of Object.entries(exportsMap)) {
    assert(entry && typeof entry === 'object', `${pkgName}: export "${subpath}" must be a conditional object`)
    for (const [condition, field] of [
      ['import', 'types'],
      ['import', 'default'],
      ['require', 'types'],
      ['require', 'default'],
    ]) {
      const rel = entry[condition]?.[field]
      assert(typeof rel === 'string', `${pkgName}: export "${subpath}" missing ${condition}.${field}`)
      const abs = path.join(unpackedDir, rel)
      assert(fs.existsSync(abs), `${pkgName}: export "${subpath}" target missing (${rel})`)
      if (forbidVue && field === 'default') {
        const bundleText = fs.readFileSync(abs, 'utf8')
        assert(!/from\s+['"]vue['"]|require\(['"]vue['"]\)/.test(bundleText), `${pkgName}: ${rel} must not import vue`)
      }
    }

    specifiers.push(subpath === '.' ? pkgName : `${pkgName}/${subpath.slice(2)}`)
  }

  return specifiers
}

const FORBIDDEN_DEFAULT_EN_STRINGS = [
  'Select model',
  'No available models',
  'AI Quick Assist',
  'Tell AI what you want to do',
]

function collectReachableChunkFiles(entryPath, pkgRoot) {
  const resolvedRoot = path.resolve(pkgRoot)
  const visited = new Set()
  const queue = [path.resolve(entryPath)]
  const relImportRe = /(?:(?:import|export)\s+(?:[^'"]*?\s+from\s+)?|import\s*\(\s*|require\s*\(\s*)['"](\.[^'"]+)['"]/g

  while (queue.length > 0) {
    const current = queue.pop()
    if (!current || visited.has(current)) continue
    if (!current.startsWith(resolvedRoot + path.sep) && current !== resolvedRoot) continue
    if (!fs.existsSync(current) || !fs.statSync(current).isFile()) continue
    visited.add(current)

    const content = fs.readFileSync(current, 'utf8')
    const baseDir = path.dirname(current)
    for (const match of content.matchAll(relImportRe)) {
      const spec = match[1]
      const rawTarget = path.resolve(baseDir, spec)
      const candidates = [
        rawTarget,
        `${rawTarget}.js`,
        `${rawTarget}.mjs`,
        `${rawTarget}.cjs`,
        path.join(rawTarget, 'index.js'),
        path.join(rawTarget, 'index.mjs'),
        path.join(rawTarget, 'index.cjs'),
      ]
      for (const candidate of candidates) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          if (!visited.has(candidate)) {
            queue.push(candidate)
          }
          break
        }
      }
    }
  }

  return [...visited]
}

function assertNoNonZhBuiltinStrings(filePath, label, pkgRoot) {
  const filesToScan = pkgRoot ? collectReachableChunkFiles(filePath, pkgRoot) : [filePath]
  for (const scannedFile of filesToScan) {
    const content = fs.readFileSync(scannedFile, 'utf8')
    const relScanned = pkgRoot ? path.relative(pkgRoot, scannedFile) : scannedFile
    for (const forbidden of FORBIDDEN_DEFAULT_EN_STRINGS) {
      assert(
        !content.includes(forbidden),
        `${label} (chunk ${relScanned}): default entry must not embed non-zh-CN built-in string "${forbidden}"`,
      )
    }
  }
}

try {
  console.log(`[verify-tarballs] Packing 6 packages into ${tmpDir}...`)
  const tarballs = {
    core: pack(path.join(rootDir, 'packages/core')),
    styles: pack(path.join(rootDir, 'packages/styles')),
    svgs: pack(path.join(rootDir, 'packages/svgs')),
    components: pack(path.join(rootDir, 'packages/components')),
    react: pack(path.join(rootDir, 'packages/react')),
    angular: pack(path.join(rootDir, 'packages/angular/dist')),
  }

  const unpacked = Object.fromEntries(
    Object.entries(tarballs).map(([key, tgz]) => [key, extractTarball(tgz, path.join(tmpDir, `unpacked-${key}`))]),
  )

  const readPkg = (key) => JSON.parse(fs.readFileSync(path.join(unpacked[key], 'package.json'), 'utf8'))

  // 1. Core checks (data-driven across all exports)
  const corePkg = readPkg('core')
  assert(!corePkg.dependencies?.vue && !corePkg.peerDependencies?.vue, 'core must not depend on vue')
  assert(!corePkg.dependencies?.react && !corePkg.peerDependencies?.react, 'core must not depend on react')
  assert(!corePkg.dependencies?.['@angular/core'], 'core must not depend on @angular/core')
  const coreSpecifiers = verifyDualFormatExports('@opentiny/tiny-robot-core', corePkg, unpacked.core, {
    forbidVue: true,
  })
  const coreRootExport = corePkg.exports['.']
  const coreI18nExport = corePkg.exports['./i18n']
  assert(coreRootExport, 'core root export missing')
  assert(corePkg.exports['./attachments'], 'core attachments export missing')
  assert(corePkg.exports['./sender'], 'core sender export missing')
  assert(corePkg.exports['./sender/editor'], 'core sender editor export missing')
  assert(corePkg.dependencies?.['unicode-segmenter'], 'core must declare unicode-segmenter as a runtime dependency')
  assert(coreI18nExport, 'core ./i18n export missing')
  for (const [label, exp] of [
    ['core root', coreRootExport],
    ['core ./i18n', coreI18nExport],
  ]) {
    for (const { default: rel } of [exp.import, exp.require]) {
      const abs = path.join(unpacked.core, rel)
      const bundleText = fs.readFileSync(abs, 'utf8')
      assert(
        !/['"]@floating-ui\/dom(?:\/[^'"]+)?['"]/.test(bundleText),
        `${label} (${rel}) must not import @floating-ui/dom`,
      )
      assertNoNonZhBuiltinStrings(abs, `${label} (${rel})`, unpacked.core)
    }
  }
  assert(corePkg.exports['./locales/zh-CN'], 'core ./locales/zh-CN export missing')
  assert(corePkg.exports['./locales/en-US'], 'core ./locales/en-US export missing')
  // Verify standalone locale bundle stays small and does not bundle the full i18n store
  const coreEnEsm = fs.readFileSync(path.join(unpacked.core, corePkg.exports['./locales/en-US'].import.default), 'utf8')
  assert(!coreEnEsm.includes('createI18nStore'), 'core locale pack must not bundle createI18nStore')

  // 1b. Vue (@opentiny/tiny-robot) ESM + .d.ts checks, pure-data locale subpaths, and non-zh-CN default exclusion
  const vuePkg = readPkg('components')
  for (const subpath of ['.', './locales/zh-CN', './locales/en-US']) {
    const entry = vuePkg.exports?.[subpath]
    assert(entry && typeof entry === 'object', `components: export "${subpath}" missing`)
    assert(
      typeof entry.default === 'string' && fs.existsSync(path.join(unpacked.components, entry.default)),
      `components: export "${subpath}" JS missing`,
    )
    assert(
      typeof entry.types === 'string' && fs.existsSync(path.join(unpacked.components, entry.types)),
      `components: export "${subpath}" .d.ts missing`,
    )
    if (subpath.includes('/locales/')) {
      const localeBundle = fs.readFileSync(path.join(unpacked.components, entry.default), 'utf8')
      assert(
        !/from\s+['"]vue['"]|require\(['"]vue['"]\)/.test(localeBundle),
        `components: ${subpath} must not import vue`,
      )
    }
  }
  for (const rel of ['dist/index.js', 'dist/config-provider/index.js']) {
    const abs = path.join(unpacked.components, rel)
    assert(fs.existsSync(abs), `components: ${rel} missing`)
    assertNoNonZhBuiltinStrings(abs, `components (${rel})`, unpacked.components)
  }

  // 2. Styles checks (data-driven across all CSS exports + full CSS token, scoping, and contrast contract)
  const stylesPkg = readPkg('styles')
  assert(!stylesPkg.dependencies?.vue, 'styles must not depend on vue')
  assert(!stylesPkg.dependencies?.react, 'styles must not depend on react')
  assert(!stylesPkg.dependencies?.['@angular/core'], 'styles must not depend on @angular/core')
  assert(fs.existsSync(path.join(unpacked.styles, 'dist/index.css')), 'styles dist/index.css missing')
  assert(fs.existsSync(path.join(unpacked.styles, 'dist/tokens.css')), 'styles dist/tokens.css missing')
  assert(stylesPkg.exports?.['./drag-overlay.css'] === './dist/drag-overlay.css', 'DragOverlay CSS export missing')
  assert(stylesPkg.exports['./bubble.css'] === './dist/bubble.css', 'Bubble CSS export missing')
  assert(stylesPkg.exports['./attachments.css'] === './dist/attachments.css', 'attachments CSS export missing')
  for (const [subpath, target] of Object.entries(stylesPkg.exports ?? {})) {
    if (typeof target === 'string' && !target.includes('*')) {
      assert(fs.existsSync(path.join(unpacked.styles, target)), `styles export "${subpath}" missing (${target})`)
    }
  }
  const stylesViolations = runStylesCheck(unpacked.styles)
  assert(
    stylesViolations.length === 0,
    `styles tarball CSS contract check failed:\n  - ${stylesViolations.join('\n  - ')}`,
  )

  // 3. SVGs multi-target checks
  const svgsPkg = readPkg('svgs')
  assert(
    svgsPkg.exports?.['.'] && svgsPkg.exports?.['./react'] && svgsPkg.exports?.['./raw'],
    'svgs exports incomplete',
  )
  assert(svgsPkg.exports['./react'].import?.types === './dist/react.d.ts', 'svgs ./react import types missing')
  assert(svgsPkg.exports['./react'].require?.types === './dist/react.d.cts', 'svgs ./react require types missing')
  assert(svgsPkg.exports['./react'].require?.default === './dist/react.cjs', 'svgs ./react require export missing')
  assert(svgsPkg.exports['./raw'].import?.types === './dist/raw.d.ts', 'svgs ./raw import types missing')
  assert(svgsPkg.exports['./raw'].require?.types === './dist/raw.d.cts', 'svgs ./raw require types missing')
  assert(svgsPkg.exports['./raw'].require?.default === './dist/raw.cjs', 'svgs ./raw require export missing')
  assert(svgsPkg.peerDependenciesMeta?.vue?.optional === true, 'svgs vue peer must be optional')
  assert(svgsPkg.peerDependenciesMeta?.react?.optional === true, 'svgs react peer must be optional')
  for (const rel of [
    'dist/react.js',
    'dist/react.cjs',
    'dist/react.d.ts',
    'dist/react.d.cts',
    'dist/raw.js',
    'dist/raw.cjs',
    'dist/raw.d.ts',
    'dist/raw.d.cts',
  ]) {
    assert(fs.existsSync(path.join(unpacked.svgs, rel)), `svgs ${rel} missing`)
  }

  // 3b. SVGs multi-target Icon* export parity across Vue (.), React (./react), and Raw (./raw)
  const extractDtsIcons = (dts) => {
    const names = new Set()
    for (const m of dts.matchAll(/\bas\s+(Icon[A-Za-z0-9_]+)\s*\}/g)) names.add(m[1])
    for (const m of dts.matchAll(/export\s+declare\s+const\s+(Icon[A-Za-z0-9_]+)\s*:/g)) names.add(m[1])
    return names
  }
  const vueIcons = extractDtsIcons(fs.readFileSync(path.join(unpacked.svgs, 'dist/index.d.ts'), 'utf8'))
  const reactIcons = extractDtsIcons(fs.readFileSync(path.join(unpacked.svgs, 'dist/react.d.ts'), 'utf8'))
  const rawIcons = extractDtsIcons(fs.readFileSync(path.join(unpacked.svgs, 'dist/raw.d.ts'), 'utf8'))
  assert(vueIcons.size > 0, 'svgs Vue declaration must export icons')
  const missingInReact = [...vueIcons].filter((name) => !reactIcons.has(name))
  const missingInRaw = [...vueIcons].filter((name) => !rawIcons.has(name))
  const extraInReact = [...reactIcons].filter((name) => !vueIcons.has(name))
  const extraInRaw = [...rawIcons].filter((name) => !vueIcons.has(name))
  assert(
    missingInReact.length === 0 && extraInReact.length === 0,
    `svgs ./react export mismatch (missing: ${missingInReact.join(',')}; extra: ${extraInReact.join(',')})`,
  )
  assert(
    missingInRaw.length === 0 && extraInRaw.length === 0,
    `svgs ./raw export mismatch (missing: ${missingInRaw.join(',')}; extra: ${extraInRaw.join(',')})`,
  )
  console.log(`[verify-tarballs] SVGs multi-target export parity (${vueIcons.size} icons across Vue/React/Raw) PASSED!`)

  // 4. React checks (data-driven across all exports)
  const reactPkg = readPkg('react')
  assert(!reactPkg.dependencies?.vue && !reactPkg.peerDependencies?.vue, 'react package must not depend on vue')
  assert(reactPkg.peerDependencies?.react && reactPkg.peerDependencies?.['react-dom'], 'react peers missing')
  const reactSpecifiers = verifyDualFormatExports('@opentiny/tiny-robot-react', reactPkg, unpacked.react, {
    forbidVue: true,
  })
  const reactBundleFiles = collectBundleFiles(path.join(unpacked.react, 'dist'))
  assert(reactBundleFiles.length > 0, 'react dist must contain JS/CJS bundle files')
  let foundStandardNodeEnvGuard = false
  for (const file of reactBundleFiles) {
    const text = fs.readFileSync(file, 'utf8')
    const rel = path.relative(unpacked.react, file)
    assert(!/\bglobalThis\.process\b/.test(text), `react: ${rel} must not use globalThis.process`)
    if (/process\.env\.NODE_ENV\s*!==\s*['"]production['"]/.test(text)) {
      foundStandardNodeEnvGuard = true
    }
  }
  assert(
    foundStandardNodeEnvGuard,
    'react dist must preserve bundler-replaceable process.env.NODE_ENV !== "production" guard',
  )
  assert(reactPkg.exports['./bubble'], 'React Bubble export missing')
  assert(reactPkg.exports['./attachments'], 'React attachments export missing')
  for (const subpath of ['.', './config-provider', './model-selector']) {
    const entry = reactPkg.exports[subpath]
    for (const { default: rel } of [entry.import, entry.require]) {
      assertNoNonZhBuiltinStrings(path.join(unpacked.react, rel), `react ${subpath} (${rel})`, unpacked.react)
    }
  }

  // 5. Angular APF checks
  const ngPkg = readPkg('angular')
  assert(!ngPkg.dependencies?.vue && !ngPkg.peerDependencies?.vue, 'angular package must not depend on vue')
  assert(!ngPkg.dependencies?.react && !ngPkg.peerDependencies?.react, 'angular package must not depend on react')
  assert(ngPkg.peerDependencies?.['@angular/core'] === '>=20.0.0', 'angular core peer must target >=20.0.0')
  assert(
    !ngPkg.dependencies?.['zone.js'] && !ngPkg.peerDependencies?.['zone.js'],
    'angular package must not depend on zone.js',
  )
  assert(
    fs.existsSync(path.join(unpacked.angular, 'fesm2022/opentiny-tiny-robot-angular.mjs')),
    'angular APF fesm2022 bundle missing',
  )
  const ngTypesRel = ngPkg.exports?.['.']?.types ?? ngPkg.types ?? ngPkg.typings
  assert(
    typeof ngTypesRel === 'string' && fs.existsSync(path.join(unpacked.angular, ngTypesRel)),
    `angular APF types entry missing (${String(ngTypesRel)})`,
  )
  const ngBundle = fs.readFileSync(path.join(unpacked.angular, 'fesm2022/opentiny-tiny-robot-angular.mjs'), 'utf8')
  assert(!/from\s+['"]vue['"]/.test(ngBundle), 'angular bundle must not import vue')
  assert(!/from\s+['"]react['"]/.test(ngBundle), 'angular bundle must not import react')
  assertNoNonZhBuiltinStrings(
    path.join(unpacked.angular, 'fesm2022/opentiny-tiny-robot-angular.mjs'),
    'angular APF fesm2022',
    unpacked.angular,
  )

  // 6. Isolated consumer build verification WITHOUT vue in node_modules
  function copyPackage(nmRoot, pkgName, sourceDir) {
    const dest = path.join(nmRoot, pkgName)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.cpSync(sourceDir, dest, { recursive: true })
  }

  function linkPackage(nmRoot, pkgName, sourceDir) {
    const dest = path.join(nmRoot, pkgName)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.symlinkSync(sourceDir, dest, process.platform === 'win32' ? 'junction' : 'dir')
  }

  // 6a. Isolated React consumer (NO vue anywhere in its node_modules!)
  const reactAppDir = path.join(tmpDir, 'consumer-react-no-vue')
  const reactNm = path.join(reactAppDir, 'node_modules')
  fs.mkdirSync(reactNm, { recursive: true })
  copyPackage(reactNm, '@opentiny/tiny-robot-core', unpacked.core)
  linkPackage(reactNm, 'unicode-segmenter', path.join(rootDir, 'packages/core/node_modules/unicode-segmenter'))
  // Headless consumers must be able to check the published declarations without lib.dom.
  fs.writeFileSync(
    path.join(reactAppDir, 'headless.ts'),
    `
    import {
      createModelSelectorStore,
      normalizeAttachments,
      resolveBubbleContentRenderer,
      type BubbleContentRendererMatch,
    } from '@opentiny/tiny-robot-core'
    import { createAnchorStore } from '@opentiny/tiny-robot-core/anchor'
    import { countGraphemes, type SenderSubmissionInput } from '@opentiny/tiny-robot-core'
    import { canSubmitSender, type SenderSubmissionInput as SubpathSubmissionInput } from '@opentiny/tiny-robot-core/sender'
    import { createI18nStore } from '@opentiny/tiny-robot-core/i18n'
    const draft: SenderSubmissionInput = {
      hasEditorContent: true, hasRegisteredContent: false, hasExternalContent: false,
      characterCount: countGraphemes('a👋🏽'), maxLength: 2,
      disabled: false, loading: false, submitDisabled: false,
    }
    const subpathDraft: SubpathSubmissionInput = draft
    canSubmitSender(subpathDraft)
    import type { Attachment } from '@opentiny/tiny-robot-core/attachments'
    import { createBubbleMessageKeyResolver, getBubbleMessageGroups, isBubbleToolResultGroup, reconcileBubbleMessageGroups } from '@opentiny/tiny-robot-core/bubble'
    const attachments: Attachment[] = [{ url: '/report.pdf' }]
    const groups = getBubbleMessageGroups([{ role: 'user', text: 'hello' }])
    const text: string = reconcileBubbleMessageGroups(groups).groups[0].group.messages[0].text
    const resolveKey = createBubbleMessageKeyResolver(groups[0].messages)
    resolveKey(groups[0].messages[0])
    const anonymous = getBubbleMessageGroups([{ content: 'hello' }], 'divider', 'user', { internal: { hidden: true } }, 'internal')
    isBubbleToolResultGroup(anonymous[0].messages)
    const content: string = reconcileBubbleMessageGroups(anonymous).groups[0].group.messages[0].content
    const message = { content: 'Route', ticket: 123 }
    const matches: BubbleContentRendererMatch<string, typeof message>[] = [
      { find: (msg, part) => msg.ticket === 123 && part.type === 'text', renderer: 'ticket' },
    ]
    const renderer: string = resolveBubbleContentRenderer(message, 0, { matches, defaultFallback: 'text' }).renderer
    void [createModelSelectorStore, createAnchorStore, createI18nStore, normalizeAttachments(attachments), renderer]
  `,
  )
  fs.writeFileSync(
    path.join(reactAppDir, 'tsconfig.headless.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'bundler',
        types: [],
        lib: ['ES2022'],
        strict: true,
        skipLibCheck: false,
        noEmit: true,
      },
      files: ['headless.ts'],
    }),
  )
  run(process.execPath, [tsc, '-p', 'tsconfig.headless.json'], reactAppDir)
  for (const extension of ['mts', 'cts']) {
    const probe = 'headless.' + extension
    fs.copyFileSync(path.join(reactAppDir, 'headless.ts'), path.join(reactAppDir, probe))
    run(
      process.execPath,
      [tsc, '--noEmit', '--strict', '--module', 'Node16', '--target', 'ES2022', '--lib', 'ES2022', probe],
      reactAppDir,
    )
  }
  copyPackage(reactNm, '@opentiny/tiny-robot', unpacked.components)
  // Load root, /i18n, and explicit locale packs in Node BEFORE making DOM dependencies available (and without vue).
  const assertNoDom =
    "if (typeof globalThis.window !== 'undefined' || typeof globalThis.document !== 'undefined') throw new Error('Expected no-DOM Node environment');"
  const assertSenderRules =
    "for (const entry of [core, sender]) { if (entry.countGraphemes('a👋🏽') !== 2 || entry.getSenderSubmitButtonState({ submitDisabled: false, canSubmit: false, loading: true }).action !== 'cancel') throw new Error('Core Sender rules mismatch'); }"
  const assertBubble = `
    const groups = core.getBubbleMessageGroups([{ id: 'a' }, { id: 'b' }])
    const { groups: keyed } = bubble.reconcileBubbleMessageGroups(groups)
    if (keyed.length !== 1 || bubble.resolveBubbleMessageIndex(keyed[0].group, 1) !== 1)
      throw new Error('Bubble message grouping mismatch')
    for (const entry of [core, bubble]) {
      const { box, content } = entry.createBubbleRendererMatches({
        Box: 'box', Loading: 'loading', Reasoning: 'reasoning', Tools: 'tools',
        AskUser: 'ask', Image: 'image', ToolRole: 'result',
      })
      const message = { content: [{ type: 'image_url' }], reasoning_content: 'plan' }
      const answer = entry.omitBubbleMessageFields(message, ['reasoning_content'])
      const [part] = entry.resolveBubbleMessageParts([answer], 'split')
      entry.assertBubbleBoxMessageCount(1, 0)
      const frame = entry.resolveBubbleBoxRenderer([part.message], 0, { matches: box, defaultFallback: 'ordinary' })
      const cleared = entry.matchBubbleBoxRenderer([], 0, { matches: box, defaultFallback: 'ordinary' })
      if (!part.split || frame.renderer !== 'box' || cleared.renderer !== 'ordinary' ||
          !entry.hasBubbleMessageError({ state: { error: false } }) ||
          entry.firstBubbleLoadingIndex([2, 1]) !== 1 || entry.BubbleRendererMatchPriority.LOADING !== -1)
        throw new Error('Bubble box or message state mismatch')
      const { renderer } = entry.resolveBubbleContentRenderer(answer, 0, {
        matches: entry.orderBubbleRendererMatches([], content), defaultFallback: 'text',
      })
      const pending = {
        tool_calls: [{ id: 'ask', type: 'function', function: {
          name: 'ask_user', arguments: JSON.stringify({ questions: [{ id: 'city', question: 'City?' }] }),
        } }],
        state: { toolCall: { ask: { status: 'awaiting-approval' } } },
      }
      const resolved = entry.resolveBubbleMessageContent(pending)
      if (!entry.isBubbleAskUserContent(entry.getBubbleContentItem(resolved, 0)) ||
          entry.getBubbleAskUserIds(resolved)[0] !== 'ask' ||
          entry.getBubbleAskUserInteractionId(resolved[0], 0) !== 'ask' ||
          !entry.resolveBubbleTools(pending, resolved, 0).syntheticAskUser)
        throw new Error('Bubble content resolution mismatch')
      const change = entry.getBubbleStateChange(entry.createBubbleStateUpdate('open', false), 1)
      if (renderer !== 'image' || change?.contentIndex !== 1 || change.value !== false)
        throw new Error('Bubble rendering or event protocol mismatch')
    }
  `
  run(
    process.execPath,
    [
      '-e',
      `${assertNoDom} const core = require('@opentiny/tiny-robot-core'); const i18n = require('@opentiny/tiny-robot-core/i18n'); const enUS = require('@opentiny/tiny-robot-core/locales/en-US'); if (typeof core.createModelSelectorStore !== 'function') throw new Error('Root CJS missing createModelSelectorStore'); const store = i18n.createI18nStore({ locale: enUS.default ?? enUS.enUS, messages: { sample: { label: 'Hello' } } }); if (store.getSnapshot().locale !== 'en-US' || store.getSnapshot().t('sample.label') !== 'Hello') throw new Error('Core CJS i18n mismatch'); const snap = core.createModelSelectorStore({ models: [{ id: 'a', label: 'A' }], defaultValue: 'a' }).getSnapshot(); if (snap.selectedValue !== 'a') throw new Error('Root CJS store snapshot mismatch');
       const bubble = require('@opentiny/tiny-robot-core/bubble'); ${assertBubble}
       const sender = require('@opentiny/tiny-robot-core/sender'); ${assertSenderRules}`,
    ],
    reactAppDir,
  )
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `${assertNoDom} const core = await import('@opentiny/tiny-robot-core'); const i18n = await import('@opentiny/tiny-robot-core/i18n'); const enUS = (await import('@opentiny/tiny-robot-core/locales/en-US')).default; const vueEnUS = (await import('@opentiny/tiny-robot/locales/en-US')).default; if (typeof core.createModelSelectorStore !== 'function') throw new Error('Root ESM missing createModelSelectorStore'); const store = i18n.createI18nStore({ locale: enUS, messages: { sample: { label: 'Hello' } } }); if (store.getSnapshot().locale !== 'en-US' || store.getSnapshot().t('sample.label') !== 'Hello') throw new Error('Core ESM i18n mismatch'); if (vueEnUS.locale !== 'en-US') throw new Error('Vue ESM locale subpath mismatch without vue'); const snap = core.createModelSelectorStore({ models: [{ id: 'a', label: 'A' }], defaultValue: 'a' }).getSnapshot(); if (snap.selectedValue !== 'a') throw new Error('Root ESM store snapshot mismatch');
       const bubble = await import('@opentiny/tiny-robot-core/bubble'); ${assertBubble}
       const sender = await import('@opentiny/tiny-robot-core/sender'); ${assertSenderRules}`,
    ],
    reactAppDir,
  )
  // Exercise both conditional exports in the same consumer, as when a CJS store feeds an ESM Provider.
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `${assertNoDom}
      import assert from 'node:assert/strict'
      import { createRequire } from 'node:module'
      import * as esm from '@opentiny/tiny-robot-core/i18n'
      const cjs = createRequire(import.meta.url)('@opentiny/tiny-robot-core/i18n')
      const pack = { locale: 'en-US', messages: { extra: 'fallback', title: 'shadowed' } }
      for (const [source, consumer] of [[cjs, esm], [esm, cjs]]) {
        const store = source.createI18nStore({ locale: 'en-US', messages: { title: 'parent' } })
        const parent = store.getSnapshot()
        const wrapped = consumer.withFallbackLocalePack(parent, pack)
        assert.equal(consumer.withFallbackLocalePack(parent, pack), wrapped)
        assert.equal(source.withFallbackLocalePack(parent, pack), wrapped)
        await assert.rejects(consumer.loadAndActivateLocale(store, 'en-US', async () => pack), /requires an I18nStore/)
        assert.equal(wrapped.t('extra'), 'fallback')
        assert.equal(wrapped.t('title'), 'parent')
        const child = source.deriveLocaleView(wrapped, { messages: { title: 'child' } })
        assert.equal(child.t('title'), 'child')
        assert.equal(child.t('extra'), 'fallback')
        assert.equal(parent.hasMessage('extra'), false)
        store.setMessages('en-US', { title: 'updated' })
        assert.equal(wrapped.t('title'), 'parent')
        assert.equal(consumer.deriveLocaleView(store.getSnapshot(), {}).t('title'), 'updated')
        const key = Symbol.for('@opentiny/tiny-robot-core/i18n/snapshot-meta/v1')
        const forged = {}
        const rebound = { ...parent }
        const fake = Object.freeze({ scopes: [], builtInPacks: new Map() })
        for (const owner of [forged, rebound]) {
          const meta = owner === forged ? fake : (parent[key]?.meta ?? fake)
          Object.defineProperty(owner, key, { value: Object.freeze({ owner, meta }) })
        }
        const copy = Object.create(null, Object.getOwnPropertyDescriptors(parent))
        for (const invalid of [{}, { ...parent }, forged, rebound, copy, new Proxy(parent, {})]) {
          Object.freeze(invalid)
          assert.throws(() => consumer.withFallbackLocalePack(invalid, pack), /Invalid I18nSnapshot/)
          assert.throws(() => consumer.deriveLocaleView(invalid, {}), /Invalid I18nSnapshot/)
        }
        const other = source.createI18nStore({ locale: 'en-US' })
        const sibling = consumer.deriveLocaleView(other.getSnapshot(), { messages: { title: 'second' } })
        const scoped = consumer.deriveLocaleView(parent, { messages: { title: 'first' } })
        scoped[key]?.meta.scopes[0].basePacks.set('en-US', { leaked: 'polluted' })
        assert.equal(sibling.hasMessage('leaked'), false)
        assert.equal(sibling.t('title'), 'second')
        for (const view of [parent, wrapped, child, scoped, sibling]) {
          assert.deepEqual(Object.getOwnPropertySymbols(view), [])
        }
      }`,
    ],
    reactAppDir,
  )
  // Remove Vue package before React consumer checks so React isolation remains strictly vue-free.
  fs.rmSync(path.join(reactNm, '@opentiny/tiny-robot'), { recursive: true, force: true })
  console.log('[verify-tarballs] Core root, /i18n, and /sender compile and run without DOM or Tiptap (ESM/CJS) PASSED!')

  for (const name of Object.keys(corePkg.dependencies).filter((name) => name.startsWith('@tiptap/'))) {
    linkPackage(reactNm, name, path.join(rootDir, 'packages/core/node_modules', name))
  }
  const editorSpecifier = '@opentiny/tiny-robot-core/sender/editor'
  const assertEditor =
    "if (!editor.createSenderEditorExtensions().some(({ name }) => name === 'senderImeGuard') || typeof editor.handleSenderPlainTextPaste !== 'function' || editor.isImeKeyEvent({ isComposing: true }) !== true || editor.hasCompositionTransaction([]) || editor.BaseMention.name !== 'mention' || editor.BaseTemplate.name !== 'template' || typeof editor.getSenderSubmission !== 'function') throw new Error('Core Sender editor exports mismatch');"
  run(process.execPath, ['-e', "const editor = require('" + editorSpecifier + "'); " + assertEditor], reactAppDir)
  run(
    process.execPath,
    ['--input-type=module', '-e', "const editor = await import('" + editorSpecifier + "'); " + assertEditor],
    reactAppDir,
  )
  console.log('[verify-tarballs] Core /sender/editor ESM/CJS runtime PASSED!')

  const editorTypeProbe = `
import { Editor } from '@tiptap/core'
import { BaseMention, BaseTemplate, createSenderEditorExtensions, getSenderSubmission, type StructuredDataItem } from '@opentiny/tiny-robot-core/sender/editor'

const editor = new Editor({ extensions: createSenderEditorExtensions({ extensions: [BaseMention, BaseTemplate] }) })
const undone: boolean = editor.commands.undo()
const redone: boolean = editor.commands.redo()
const characterCount: number = editor.storage.characterCount.characters()
const mention: boolean = editor.commands.insertMention({ label: 'Ada', value: 'ada' })
const deleted: boolean = editor.commands.deleteMention('ada')
const template: boolean = editor.commands.setTemplateData([{ type: 'block', content: 'draft' }])
const block: boolean = editor.commands.insertTemplate({ content: 'draft' })
const select: boolean = editor.commands.insertTemplateSelect({ value: 'one' })
const focused: boolean = editor.commands.focusFirstTemplate()
const data: StructuredDataItem[] | undefined = getSenderSubmission(editor).structuredData
void [undone, redone, characterCount, mention, deleted, template, block, select, focused, data]
`
  for (const extension of ['mts', 'cts']) {
    const probe = 'sender-editor.' + extension
    fs.writeFileSync(path.join(reactAppDir, probe), editorTypeProbe)
    run(process.execPath, [tsc, '--noEmit', '--strict', '--module', 'Node16', '--target', 'ES2022', probe], reactAppDir)
  }
  console.log('[verify-tarballs] Core /sender/editor Node16 ESM/CJS extension types PASSED!')
  copyPackage(reactNm, '@opentiny/tiny-robot-styles', unpacked.styles)
  copyPackage(reactNm, '@opentiny/tiny-robot-svgs', unpacked.svgs)
  copyPackage(reactNm, '@opentiny/tiny-robot-react', unpacked.react)
  linkPackage(reactNm, '@floating-ui/dom', path.join(rootDir, 'packages/core/node_modules/@floating-ui/dom'))
  linkPackage(reactNm, 'react', path.join(rootDir, 'packages/react/node_modules/react'))
  linkPackage(reactNm, 'react-dom', path.join(rootDir, 'packages/react/node_modules/react-dom'))
  linkPackage(reactNm, '@types/react', path.join(rootDir, 'packages/react/node_modules/@types/react'))
  linkPackage(reactNm, '@types/react-dom', path.join(rootDir, 'packages/react/node_modules/@types/react-dom'))
  assert(!fs.existsSync(path.join(reactNm, 'vue')), 'isolated React consumer must have no vue')

  fs.writeFileSync(
    path.join(reactAppDir, 'tsconfig.json'),
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2020',
          module: 'ESNext',
          moduleResolution: 'bundler',
          jsx: 'react-jsx',
          strict: true,
          noEmit: true,
          skipLibCheck: false,
        },
        include: ['main.tsx'],
      },
      null,
      2,
    ),
  )
  fs.writeFileSync(
    path.join(reactAppDir, 'main.tsx'),
    `import React from 'react'
import { resolveOverlayTarget } from '@opentiny/tiny-robot-core/dom'
import { createModelSelectorStore } from '@opentiny/tiny-robot-core/model-selector'
import {
  Anchor,
  Attachments,
  TrModelSelector,
  useIsomorphicLayoutEffect,
  type ReactModelSelectorOption,
} from '@opentiny/tiny-robot-react'
import { ModelSelector } from '@opentiny/tiny-robot-react/model-selector'
import { createAnchorStore } from '@opentiny/tiny-robot-core/anchor'
import type { Attachment } from '@opentiny/tiny-robot-core/attachments'
import { Anchor as AnchorSubpath } from '@opentiny/tiny-robot-react/anchor'
import { BubbleProvider, BubbleList, BubbleRenderers } from '@opentiny/tiny-robot-react/bubble'
import { IconButton } from '@opentiny/tiny-robot-react/icon-button'
import { ThemeProvider } from '@opentiny/tiny-robot-react/theme-provider'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'

const models: readonly ReactModelSelectorOption[] = [{ id: 'alpha', label: 'Alpha', icon: IconDeepseek }]

export function App() {
  useIsomorphicLayoutEffect(() => {
    void resolveOverlayTarget(null)
    void createModelSelectorStore({ models })
  }, [])
  const items: Attachment[] = [{ url: '/report.pdf' }]
  return (
    <ThemeProvider defaultColorMode="dark">
      <IconButton type="button" aria-label="Deepseek" icon={<IconDeepseek />} />
      <TrModelSelector models={models} defaultValue="alpha" />
      <ModelSelector models={models} defaultValue="alpha" />
      <Attachments items={items} />
      <BubbleProvider errorRenderer={BubbleRenderers.Error} fallbackBoxRenderer={({ children }) => <section>{children}</section>}
        contentRendererMatches={[{ find: (_, item) => item.type === 'button',
          renderer: ({ message, emit }) => <button onClick={() => emit({name:'select',payload:message.id})}>Select</button> }]}>
        <BubbleList messages={[{ content: 'Hello' }]} renderAfter={({messageIndexes}) => messageIndexes.join(',')} />
      </BubbleProvider>
    </ThemeProvider>
  )
}
`,
  )
  run(process.execPath, [tsc, '-p', path.join(reactAppDir, 'tsconfig.json')], reactAppDir)
  console.log('[verify-tarballs] Isolated React consumer (no vue) type-check PASSED!')

  // 6a-node16. Data-driven Node16 ESM (.mts) + CommonJS (.cts) declaration resolution across ALL subpaths
  fs.writeFileSync(
    path.join(reactAppDir, 'tsconfig.node16.json'),
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2020',
          module: 'Node16',
          moduleResolution: 'Node16',
          strict: true,
          noEmit: true,
          skipLibCheck: false,
        },
        include: ['consumer-esm.mts', 'consumer-cjs.cts'],
      },
      null,
      2,
    ),
  )
  const allDualSpecifiers = [
    ...coreSpecifiers,
    ...reactSpecifiers,
    '@opentiny/tiny-robot-svgs/react',
    '@opentiny/tiny-robot-svgs/raw',
  ]
  const node16Imports = allDualSpecifiers.map((spec, idx) => `import * as m${idx} from '${spec}'`).join('\n')
  const node16Probe = `${node16Imports}
import { createModelSelectorStore as createRootModelSelectorStore, getBubbleMessageGroups } from '@opentiny/tiny-robot-core'
import { createBubbleMessageKeyResolver, resolveBubbleMessageContent, resolveBubbleContentRenderer, getBubbleStateChange } from '@opentiny/tiny-robot-core/bubble'
import { canSubmitSender, type SenderSubmissionInput } from '@opentiny/tiny-robot-core'
import * as sender from '@opentiny/tiny-robot-core/sender'
import { createSenderEditorExtensions, handleSenderPlainTextPaste, hasCompositionTransaction, isImeKeyEvent, type SenderEditorExtensionOptions } from '@opentiny/tiny-robot-core/sender/editor'
import {
  bindCopyCleanup,
  createAutoScrollController,
  createCloseFocusIntent,
  createFloatingController,
  observeFocusInside,
  resolveOverlayTarget,
} from '@opentiny/tiny-robot-core/dom'
import { createModelSelectorStore } from '@opentiny/tiny-robot-core/model-selector'
import { Anchor, TrModelSelector, useIsomorphicLayoutEffect } from '@opentiny/tiny-robot-react'
import { ModelSelector } from '@opentiny/tiny-robot-react/model-selector'
import { createAnchorStore } from '@opentiny/tiny-robot-core/anchor'
import { Anchor as AnchorSubpath } from '@opentiny/tiny-robot-react/anchor'
import { IconDeepseek as ReactIcon } from '@opentiny/tiny-robot-svgs/react'
import { IconDeepseek as RawIcon } from '@opentiny/tiny-robot-svgs/raw'

import { Bubble, BubbleList, BubbleProvider } from '@opentiny/tiny-robot-react'
import { BubbleRenderers, type BubbleListProps } from '@opentiny/tiny-robot-react/bubble'
const transcript: BubbleListProps = {
  messages: [{renderKey:'key', content:'test'}],
  renderContentFooter: ({messageIndexes}) => messageIndexes.join(','),
  onStateChange: ({messageIndex}) => messageIndex.toFixed()
}
void [Bubble, BubbleProvider, BubbleList, BubbleRenderers, transcript]

export function bindTranscript(root: HTMLElement, content: HTMLElement) {
  const controller = createAutoScrollController()
  controller.setElements(root, content)
  const scrolling: Promise<void> = controller.scrollToBottom('smooth')
  const unbind: () => void = bindCopyCleanup(root)
  controller.pause()
  controller.destroy()
  unbind()
  return scrolling
}

export type SenderInputs = [
  SenderSubmissionInput, sender.SenderSubmissionInput, sender.SenderContentInput, sender.SenderClearButtonInput,
  sender.SenderDefaultActionsInput, sender.SenderSubmitButtonInput, sender.SenderWordCounterInput,
]
const editorOptions: SenderEditorExtensionOptions = { placeholder: () => 'Write here' }
export const check = [
  createSenderEditorExtensions(editorOptions), handleSenderPlainTextPaste, hasCompositionTransaction, isImeKeyEvent,
  canSubmitSender, sender.canSubmitSender, sender.countGraphemes, sender.getSenderClearButtonState,
  sender.getSenderDefaultActionsState, sender.getSenderSubmitButtonState, sender.hasSenderContent,
  sender.hasSenderEditorContent, sender.isSenderOverLimit, sender.shouldShowSenderWordCounter,
  ${allDualSpecifiers.map((_, idx) => `m${idx}`).join(', ')},
  createRootModelSelectorStore,
  getBubbleMessageGroups,
  createBubbleMessageKeyResolver,
  resolveBubbleMessageContent,
  resolveBubbleContentRenderer,
  getBubbleStateChange,
  resolveOverlayTarget,
  createFloatingController,
  observeFocusInside,
  createCloseFocusIntent,
  createModelSelectorStore,
  TrModelSelector,
  ModelSelector,
  useIsomorphicLayoutEffect,
  createAnchorStore,
  Anchor,
  AnchorSubpath,
  ReactIcon,
  RawIcon,
]
`
  fs.writeFileSync(path.join(reactAppDir, 'consumer-esm.mts'), node16Probe)
  fs.writeFileSync(path.join(reactAppDir, 'consumer-cjs.cts'), node16Probe)
  run(process.execPath, [tsc, '-p', path.join(reactAppDir, 'tsconfig.node16.json')], reactAppDir)
  console.log(
    `[verify-tarballs] Isolated Node16 ESM (.mts) & CommonJS (.cts) declaration check (${allDualSpecifiers.length} entrypoints) PASSED!`,
  )

  const assertDisjointCoreExports = [
    'const overlappingExports = Object.keys(coreDom).filter((name) => Object.hasOwn(coreRoot, name) || Object.hasOwn(coreBubble, name));',
    "if (overlappingExports.length > 0) throw new Error('Headless Core entries and /dom share exports: ' + overlappingExports.join(', '));",
    "if (typeof coreDom.bindCopyCleanup !== 'function') throw new Error('Missing copy cleanup binding');",
    'coreDom.createAutoScrollController().destroy();',
  ].join(' ')

  // 6a-runtime. Real Node CJS require() & No-DOM ESM import() + React SSR renderToString smoke
  run(
    process.execPath,
    [
      '-e',
      [
        assertNoDom,
        "const { createRequire } = require('node:module');",
        "const req = createRequire(process.cwd() + '/package.json');",
        `for (const spec of ${JSON.stringify(allDualSpecifiers)}) {`,
        '  const mod = req(spec);',
        "  if (!mod || typeof mod !== 'object' || Object.keys(mod).length === 0) throw new Error('Empty CJS export: ' + spec);",
        '}',
        "const { createAnchorStore } = req('@opentiny/tiny-robot-core/anchor');",
        "if (createAnchorStore({ items: [] }).getSnapshot().expanded) throw new Error('CJS Anchor initial state invalid');",
        "if (typeof req('@opentiny/tiny-robot-react/anchor').Anchor !== 'function') throw new Error('CJS Anchor export missing');",
        "const coreRoot = req('@opentiny/tiny-robot-core');",
        "const coreDom = req('@opentiny/tiny-robot-core/dom');",
        "const coreBubble = req('@opentiny/tiny-robot-core/bubble');",
        assertDisjointCoreExports,
        "if (typeof coreRoot.processFiles !== 'function' || typeof coreDom.bindDropzone !== 'function') throw new Error('CJS DragOverlay Core exports missing');",
        "const reactPkg = req('@opentiny/tiny-robot-react');",
        "const parts = req('@opentiny/tiny-robot-react/bubble');",
        "if (!parts.Bubble || parts.BubbleProvider !== reactPkg.BubbleProvider || parts.BubbleList !== reactPkg.BubbleList || parts.useBubbleStore !== reactPkg.useBubbleStore) throw new Error('CJS Bubble entry mismatch');",
        "const themeSubpath = req('@opentiny/tiny-robot-react/theme-provider');",
        "if (reactPkg.ThemeProvider !== themeSubpath.ThemeProvider || reactPkg.useTheme !== themeSubpath.useTheme) throw new Error('CJS ThemeProvider entries must share context');",
        "const svgsRaw = req('@opentiny/tiny-robot-svgs/raw');",
        "if (typeof coreDom.resolveOverlayTarget !== 'function') throw new Error('CJS resolveOverlayTarget missing');",
        "if (typeof coreDom.observeFocusInside !== 'function') throw new Error('CJS observeFocusInside missing');",
        "if (typeof coreDom.createCloseFocusIntent !== 'function') throw new Error('CJS createCloseFocusIntent missing');",
        "if (typeof reactPkg.useIsomorphicLayoutEffect !== 'function') throw new Error('CJS useIsomorphicLayoutEffect missing');",
        "if (typeof reactPkg.Attachments !== 'function' || typeof req('@opentiny/tiny-robot-react/attachments').Attachments !== 'function') throw new Error('CJS Attachments missing');",
        "if (svgsRaw.IconDeepseek[Symbol.for('@opentiny/tiny-robot-svgs/raw-icon')] !== true) throw new Error('CJS raw SVG brand missing');",
      ].join(' '),
    ],
    reactAppDir,
  )
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      [
        assertNoDom,
        "const React = (await import('react')).default;",
        "const { renderToString } = await import('react-dom/server');",
        "const { DragOverlay, useDropzone } = await import('@opentiny/tiny-robot-react/drag-overlay');",
        `for (const spec of ${JSON.stringify(allDualSpecifiers)}) {`,
        '  const mod = await import(spec);',
        "  if (!mod || Object.keys(mod).length === 0) throw new Error('Empty ESM export: ' + spec);",
        '}',
        "const coreRoot = await import('@opentiny/tiny-robot-core');",
        "const coreDom = await import('@opentiny/tiny-robot-core/dom');",
        "const coreBubble = await import('@opentiny/tiny-robot-core/bubble');",
        assertDisjointCoreExports,
        "const reactMs = await import('@opentiny/tiny-robot-react/model-selector');",
        "const reactCfg = await import('@opentiny/tiny-robot-react/config-provider');",
        "const enUS = (await import('@opentiny/tiny-robot-core/locales/en-US')).default;",
        "const svgsReact = await import('@opentiny/tiny-robot-svgs/react');",
        "const svgsRaw = await import('@opentiny/tiny-robot-svgs/raw');",
        "if (coreDom.resolveOverlayTarget(null) !== null) throw new Error('SSR resolveOverlayTarget(null) must return null without DOM');",
        "if (typeof coreDom.observeFocusInside !== 'function') throw new Error('ESM observeFocusInside missing');",
        "if (typeof coreDom.createCloseFocusIntent !== 'function') throw new Error('ESM createCloseFocusIntent missing');",
        "if (svgsRaw.IconDeepseek[Symbol.for('@opentiny/tiny-robot-svgs/raw-icon')] !== true) throw new Error('ESM raw SVG brand missing');",
        "const ssrErrors = []; const origError = console.error; console.error = (...a) => ssrErrors.push(a.join(' '));",
        "const { IconButton, ThemeProvider, useTheme } = await import('@opentiny/tiny-robot-react');",
        "const { useTheme: useThemeSubpath } = await import('@opentiny/tiny-robot-react/theme-provider');",
        "if (useTheme !== useThemeSubpath) throw new Error('ESM ThemeProvider entries must share context');",
        "const svg = renderToString(React.createElement(svgsReact.IconDeepseek, { 'aria-label': 'Deepseek' }));",
        'const icon = React.createElement(svgsReact.IconDeepseek);',
        "const button = React.createElement(IconButton, { icon, 'aria-label': 'Deepseek' });",
        "const html = renderToString(React.createElement(ThemeProvider, { defaultColorMode: 'dark' }, button));",
        "const parts = await import('@opentiny/tiny-robot-react/bubble');",
        "const { BubbleProvider } = await import('@opentiny/tiny-robot-react');",
        "const transcript = renderToString(React.createElement(BubbleProvider, { errorRenderer: parts.BubbleRenderers.Error }, React.createElement(parts.BubbleList, { messages: [{ content:'hello', state:{error:'offline'} },{role:'tool', content:'private'}] })));",
        "if (!transcript.includes('hello') || !transcript.includes('offline') || transcript.includes('private')) throw new Error('Bubble SSR mismatch');",
        "const { Anchor } = await import('@opentiny/tiny-robot-react/anchor');",
        "const anchor = renderToString(React.createElement(Anchor, { items: [{ id: 'intro', label: 'Introduction' }], activeId: 'intro' }));",
        "if (!anchor.includes('Content navigation') || !anchor.includes('aria-current')) throw new Error('Anchor SSR markup missing');",
        "const msHtml = renderToString(React.createElement(reactMs.TrModelSelector, { models: [{ id: 'alpha', label: 'Alpha SSR', icon: svgsReact.IconDeepseek }], defaultValue: 'alpha' }));",
        "const { Attachments } = await import('@opentiny/tiny-robot-react/attachments');",
        "function OverlayProbe() { const ref = useDropzone({ onDraggingChange() {}, onDrop() {}, onError() {} }); return React.createElement('div', { ref }, React.createElement(DragOverlay, { isDragging: true, overlayTitle: 'Drop files' })); }",
        'const overlayHtml = renderToString(React.createElement(OverlayProbe));',
        "function I18nProbe() { const loc = reactCfg.useLocale(); return React.createElement('div', { lang: loc.domLang, dir: loc.domDir }, loc.locale + ':' + loc.t('sample.label')); }",
        "const i18nHtml = renderToString(React.createElement(reactCfg.ConfigProvider, { locale: enUS, messages: { sample: { label: 'Hello SSR' } } }, React.createElement(I18nProbe)));",
        'globalThis.File = undefined;',
        "const attachments = renderToString(React.createElement(Attachments, { items: [{ url: '/report.pdf' }] }));",
        "if (!attachments.includes('report.pdf') || !attachments.includes('data-file-type=\"pdf\"')) throw new Error('Attachments SSR rendering failed');",
        'console.error = origError;',
        "if (!overlayHtml.includes('display:none') || !overlayHtml.includes('Drop files')) throw new Error('DragOverlay SSR markup missing');",
        "if (ssrErrors.length > 0) throw new Error('React SSR emitted console.error warnings: ' + ssrErrors.join(' | '));",
        'if (!/<svg[^>]*aria-label="Deepseek"/.test(svg)) throw new Error(\'React SVG SSR label missing: \' + svg);',
        "if (!/<button[^>]*aria-label=\"Deepseek\"/.test(html) || !html.includes('<svg')) throw new Error('React IconButton SSR failed: ' + html);",
        "if (!msHtml.includes('Alpha SSR') || !msHtml.includes('aria-haspopup=\"listbox\"')) throw new Error('React ModelSelector SSR failed: ' + msHtml);",
        "if (!i18nHtml.includes('en-US:Hello SSR') || !i18nHtml.includes('lang=\"en-US\"') || i18nHtml.includes('dir=')) throw new Error('React ConfigProvider SSR failed: ' + i18nHtml);",
      ].join(' '),
    ],
    reactAppDir,
  )

  // 6a-dev-guard. Three-state React devWarnings proof on unpacked tarball:
  // (1) development control proves duplicate-ID warning path executes;
  // (2) NODE_ENV=production silences devWarnings;
  // (3) process-free VM sandbox simulates pure browser without globalThis.process and emits zero devWarnings.
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      [
        "const React = (await import('react')).default;",
        "const { renderToString } = await import('react-dom/server');",
        "const reactMs = await import('@opentiny/tiny-robot-react/model-selector');",
        "const warns = []; const origWarn = console.warn; console.warn = (...a) => warns.push(a.join(' '));",
        "renderToString(React.createElement(reactMs.TrModelSelector, { models: [{ id: 'dup', label: 'Dup A' }, { id: 'dup', label: 'Dup B' }], defaultValue: 'dup' }));",
        'console.warn = origWarn;',
        "if (!warns.some((w) => w.includes('model IDs must be unique'))) throw new Error('Expected development devWarnings for duplicate IDs, got: ' + warns.join(' | '));",
      ].join(' '),
    ],
    reactAppDir,
    { NODE_ENV: 'development' },
  )
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      [
        "const React = (await import('react')).default;",
        "const { renderToString } = await import('react-dom/server');",
        "const reactMs = await import('@opentiny/tiny-robot-react/model-selector');",
        "const warns = []; const origWarn = console.warn; console.warn = (...a) => warns.push(a.join(' '));",
        "const html = renderToString(React.createElement(reactMs.TrModelSelector, { models: [{ id: 'dup', label: 'Dup A' }, { id: 'dup', label: 'Dup B' }], defaultValue: 'dup' }));",
        'console.warn = origWarn;',
        "if (warns.length > 0) throw new Error('NODE_ENV=production must not emit devWarnings: ' + warns.join(' | '));",
        "if (!html.includes('Dup A')) throw new Error('Production SSR render failed: ' + html);",
      ].join(' '),
    ],
    reactAppDir,
    { NODE_ENV: 'production' },
  )
  run(
    process.execPath,
    [
      '-e',
      [
        "const fs = require('node:fs');",
        "const vm = require('node:vm');",
        "const { createRequire } = require('node:module');",
        "const req = createRequire(process.cwd() + '/package.json');",
        "const React = req('react');",
        "const { renderToString } = req('react-dom/server');",
        "const entryPath = req.resolve('@opentiny/tiny-robot-react/model-selector');",
        'const warnings = [];',
        'const errors = [];',
        'const origWarn = console.warn;',
        'const origError = console.error;',
        'const sandboxConsole = { ...console, warn: (...a) => warnings.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) };',
        'const sandbox = { console: sandboxConsole, Object, Array, Set, Map, Symbol, WeakMap, WeakSet, Promise, Error, TypeError, RangeError, RegExp, Math, JSON, Number, String, Boolean };',
        'sandbox.globalThis = sandbox;',
        'const context = vm.createContext(sandbox);',
        'if (vm.runInContext(\'typeof process !== "undefined" || "process" in globalThis\', context)) throw new Error(\'VM sandbox leaked process\');',
        'const moduleCache = new Map();',
        // tsup splits entrypoints: run every relative chunk in the same process-free VM,
        // not Node's normal require, which would accidentally expose process to the chunk.
        'function loadBundle(filename) {',
        '  if (moduleCache.has(filename)) return moduleCache.get(filename).exports;',
        '  const mod = { exports: {} }; moduleCache.set(filename, mod);',
        '  const localRequire = createRequire(filename);',
        '  const requireBundle = (id) => id.startsWith(".") ? loadBundle(localRequire.resolve(id)) : localRequire(id);',
        '  const wrapper = vm.runInContext("(function(module, exports, require) {\\n" + fs.readFileSync(filename, "utf8") + "\\n})", context, { filename });',
        '  wrapper(mod, mod.exports, requireBundle); return mod.exports;',
        '}',
        'const TrModelSelector = loadBundle(entryPath).TrModelSelector;',
        "if (typeof TrModelSelector !== 'function') throw new Error('Process-free VM failed to export TrModelSelector');",
        'console.warn = (...a) => warnings.push(a.join(" "));',
        'console.error = (...a) => errors.push(a.join(" "));',
        'let html = "";',
        'try {',
        "  html = renderToString(React.createElement(TrModelSelector, { models: [{ id: 'dup', label: 'Browser A' }, { id: 'dup', label: 'Browser B' }], defaultValue: 'dup' }));",
        '} finally {',
        '  console.warn = origWarn;',
        '  console.error = origError;',
        '}',
        "if (errors.length > 0) throw new Error('Process-free browser simulation emitted console.error: ' + errors.join(' | '));",
        "if (warnings.length > 0) throw new Error('Process-free browser simulation must not emit devWarnings: ' + warnings.join(' | '));",
        "if (!html.includes('Browser A') || !html.includes('aria-haspopup=\"listbox\"')) throw new Error('Process-free browser render failed: ' + html);",
      ].join(' '),
    ],
    reactAppDir,
  )
  console.log(
    '[verify-tarballs] Isolated React + Core + SVGs CJS/ESM + No-DOM SSR + process-free devWarnings guard PASSED!',
  )

  // 6b. Isolated Angular consumer (NO vue anywhere in its node_modules!)
  const ngAppDir = path.join(tmpDir, 'consumer-angular-no-vue')
  const ngNm = path.join(ngAppDir, 'node_modules')
  fs.mkdirSync(ngNm, { recursive: true })
  copyPackage(ngNm, '@opentiny/tiny-robot-core', unpacked.core)
  copyPackage(ngNm, '@opentiny/tiny-robot-styles', unpacked.styles)
  copyPackage(ngNm, '@opentiny/tiny-robot-svgs', unpacked.svgs)
  copyPackage(ngNm, '@opentiny/tiny-robot-angular', unpacked.angular)
  linkPackage(ngNm, '@floating-ui/dom', path.join(rootDir, 'packages/core/node_modules/@floating-ui/dom'))
  linkPackage(ngNm, 'unicode-segmenter', path.join(rootDir, 'packages/core/node_modules/unicode-segmenter'))
  linkPackage(ngNm, '@angular/core', path.join(rootDir, 'packages/angular/node_modules/@angular/core'))
  linkPackage(ngNm, '@angular/common', path.join(rootDir, 'packages/angular/node_modules/@angular/common'))
  linkPackage(ngNm, '@angular/compiler', path.join(rootDir, 'packages/angular/node_modules/@angular/compiler'))
  linkPackage(ngNm, 'rxjs', path.join(rootDir, 'packages/angular/node_modules/rxjs'))
  linkPackage(ngNm, 'tslib', path.join(rootDir, 'packages/angular/node_modules/tslib'))
  assert(!fs.existsSync(path.join(ngNm, 'vue')), 'isolated Angular consumer must have no vue')

  fs.writeFileSync(
    path.join(ngAppDir, 'tsconfig.json'),
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          module: 'ES2022',
          moduleResolution: 'bundler',
          lib: ['ES2022', 'DOM'],
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          experimentalDecorators: true,
        },
        angularCompilerOptions: {
          strictTemplates: true,
          typeCheckHostBindings: true,
        },
        include: ['app.ts'],
      },
      null,
      2,
    ),
  )
  fs.writeFileSync(
    path.join(ngAppDir, 'app.ts'),
    `import { Component } from '@angular/core'
import {
  TrAnchorComponent,
  TrBubbleComponent, TrBubbleListComponent, TrBubbleProviderComponent, TrBubbleContentFooterDirective,
  TrBubbleBoxDirective, TrBubbleContentDirective, TrBubbleBodyDirective,
  TrAnchorItemDirective,
  TrAnchorSearchDirective,
  TrConfigDirective,
  TrDragOverlayComponent,
  TrDragOverlayContentDirective,
  TrDropzoneDirective,
  TrAttachmentsComponent,
  TrModelSelectorComponent,
  TrModelSelectorEmptyDirective,
  TrModelSelectorFooterDirective,
  TrModelSelectorHeaderDirective,
  TrModelSelectorItemDirective,
  TrModelSelectorTriggerDirective,
  TrIconButtonDirective,
  TrThemeProviderComponent,
  useTheme,
  TrSvgIconDirective,
  injectLocale,
  isRawSvgIconDescriptor,
  provideTinyRobotConfig,
  type AngularModelSelectorOption,
  type AttachmentMouseEvent,
} from '@opentiny/tiny-robot-angular'
import enUS from '@opentiny/tiny-robot-core/locales/en-US'
import type { Attachment } from '@opentiny/tiny-robot-core/attachments'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/raw'

export const smokeConfigProvider = provideTinyRobotConfig({ locale: enUS })

@Component({
  selector: 'theme-toggle',
  template: '<button (click)="theme.toggleColorMode()">{{ theme.resolvedColorMode() }}</button>',
})
class ThemeToggle {
  readonly theme = useTheme()!
}

@Component({
  selector: 'app-smoke',
  imports: [
    TrAnchorComponent,
    TrBubbleComponent, TrBubbleListComponent, TrBubbleProviderComponent, TrBubbleContentFooterDirective,
    TrBubbleBoxDirective, TrBubbleContentDirective, TrBubbleBodyDirective,
    TrAnchorItemDirective,
    TrAnchorSearchDirective,
    TrConfigDirective,
    TrDragOverlayComponent,
    TrDragOverlayContentDirective,
    TrDropzoneDirective,
    TrIconButtonDirective,
    TrThemeProviderComponent,
    ThemeToggle,
    TrSvgIconDirective,
    TrAttachmentsComponent,
    TrModelSelectorComponent,
    TrModelSelectorTriggerDirective,
    TrModelSelectorHeaderDirective,
    TrModelSelectorItemDirective,
    TrModelSelectorEmptyDirective,
    TrModelSelectorFooterDirective,
  ],
  template: \`
    <tr-theme-provider defaultColorMode="dark">
      <button trIconButton [svgSize]="20" aria-label="Deepseek"><svg [trSvgIcon]="icon"></svg></button>
      <theme-toggle />
    </tr-theme-provider>
    <div [trConfig]="{ locale: enUS }">
      <span>{{ locale().locale }}</span>
      <tr-model-selector [models]="models" defaultValue="alpha">
        <ng-template trModelSelectorTrigger let-text="text">{{ text }}</ng-template>
        <ng-template trModelSelectorHeader let-query="query" let-close="close">
          <button type="button" (click)="close()">{{ query }}</button>
        </ng-template>
        <ng-template trModelSelectorItem let-option="option" let-selected="selected">
          {{ option.label }} {{ selected }}
        </ng-template>
        <ng-template trModelSelectorEmpty let-query="query">{{ query }}</ng-template>
        <ng-template trModelSelectorFooter let-values="values" let-setFeatureValue="setFeatureValue">
          <button type="button" (click)="setFeatureValue('search', values['search'] !== true)">Toggle</button>
        </ng-template>
      </tr-model-selector>
    </div>
    <div #target [trDropzone]="{ accept: '.txt' }" (dropzoneDrop)="accept($event)"></div>
    <tr-drag-overlay [isDragging]="true" [dragTarget]="target">
      <ng-template trDragOverlayContent let-isDragging="isDragging">{{ label(isDragging) }}</ng-template>
    </tr-drag-overlay>
    <tr-attachments [(items)]="attachmentItems" (download)="cancel($event)" />
    <ng-template trBubbleContent #custom let-message="message" let-emit="emit">
      <button (click)="emit({name:'pick',payload:message.id})">{{ message.role?.toUpperCase() }}</button>
    </ng-template>
    <ng-template trBubbleBox #frame let-body="body"><ng-container [trBubbleBody]="body" /></ng-template>
    <tr-bubble-provider [fallbackBoxRenderer]="frame" [fallbackContentRenderer]="custom">
      <tr-bubble [message]="{role:'user',content:'Hi'}"/>
      <tr-bubble-list [messages]="[{content:'Hi'}]" (stateChange)="$event.messageIndex.toFixed()">
        <ng-template trBubbleContentFooter let-index="contentIndex">{{ index?.toFixed() }}</ng-template>
      </tr-bubble-list>
    </tr-bubble-provider>
    <tr-anchor [items]="items" [expanded]="true" expandTrigger="manual" [searchOptions]="{}">
      <ng-template trAnchorItem let-item="item">{{ item.label.toUpperCase() }}</ng-template>
      <ng-template trAnchorSearch let-query="searchQuery" let-setQuery="setSearchQuery">
        <button (click)="setQuery(query.trim())">Search</button>
      </ng-template>
    </tr-anchor>
  \`,
})
export class SmokeComponent {
  readonly items = [{ id: 'intro', label: 'Introduction' }]
  readonly enUS = enUS
  readonly locale = injectLocale()
  readonly icon = IconDeepseek
  readonly trusted = isRawSvgIconDescriptor(IconDeepseek)
  readonly models: readonly AngularModelSelectorOption[] = [{ id: 'alpha', label: 'Alpha', icon: IconDeepseek }]
  attachmentItems: readonly Attachment[] = [{ url: '/report.pdf' }]
  accept(files: File[]) { return files.map((file) => file.name) }
  label(isDragging: boolean) { return isDragging ? 'Drop files' : '' }
  cancel({ event }: AttachmentMouseEvent) { event.preventDefault() }
}
`,
  )
  const { bin } = JSON.parse(fs.readFileSync(path.join(angularCompilerDir, 'package.json'), 'utf8'))
  run(
    process.execPath,
    [path.join(angularCompilerDir, bin.ngc), '-p', path.join(ngAppDir, 'tsconfig.json'), '--noEmit'],
    ngAppDir,
  )
  console.log('[verify-tarballs] Isolated Angular consumer (no vue, strictTemplates AOT ngc) PASSED!')

  console.log('\n[verify-tarballs] ALL TARBALL & ISOLATION CHECKS PASSED!')
  for (const [name, tgz] of Object.entries(tarballs)) {
    const sizeKb = (fs.statSync(tgz).size / 1024).toFixed(1)
    console.log(`  - ${name}: ${path.basename(tgz)} (${sizeKb} KB)`)
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true })
}
