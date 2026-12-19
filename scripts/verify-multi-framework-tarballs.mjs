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

try {
  console.log(`[verify-tarballs] Packing 5 packages into ${tmpDir}...`)
  const tarballs = {
    core: pack(path.join(rootDir, 'packages/core')),
    styles: pack(path.join(rootDir, 'packages/styles')),
    svgs: pack(path.join(rootDir, 'packages/svgs')),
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
  assert(coreRootExport, 'core root export missing')
  for (const { default: rel } of [coreRootExport.import, coreRootExport.require]) {
    const bundleText = fs.readFileSync(path.join(unpacked.core, rel), 'utf8')
    assert(!/['"]@floating-ui\/dom(?:\/[^'"]+)?['"]/.test(bundleText), `core: ${rel} must not import @floating-ui/dom`)
  }

  // 2. Styles checks (data-driven across all CSS exports + full CSS token, scoping, and contrast contract)
  const stylesPkg = readPkg('styles')
  assert(!stylesPkg.dependencies?.vue, 'styles must not depend on vue')
  assert(!stylesPkg.dependencies?.react, 'styles must not depend on react')
  assert(!stylesPkg.dependencies?.['@angular/core'], 'styles must not depend on @angular/core')
  assert(fs.existsSync(path.join(unpacked.styles, 'dist/index.css')), 'styles dist/index.css missing')
  assert(fs.existsSync(path.join(unpacked.styles, 'dist/tokens.css')), 'styles dist/tokens.css missing')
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
  // Load the root entry in Node before making the DOM dependencies available.
  const assertNoDom =
    "if (typeof globalThis.window !== 'undefined' || typeof globalThis.document !== 'undefined') throw new Error('Expected no-DOM Node environment');"
  run(
    process.execPath,
    [
      '-e',
      `${assertNoDom} const core = require('@opentiny/tiny-robot-core'); if (typeof core.createModelSelectorStore !== 'function') throw new Error('Root CJS missing createModelSelectorStore'); const snap = core.createModelSelectorStore({ models: [{ id: 'a', label: 'A' }], defaultValue: 'a' }).getSnapshot(); if (snap.selectedValue !== 'a') throw new Error('Root CJS store snapshot mismatch');`,
    ],
    reactAppDir,
  )
  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `${assertNoDom} const core = await import('@opentiny/tiny-robot-core'); if (typeof core.createModelSelectorStore !== 'function') throw new Error('Root ESM missing createModelSelectorStore'); const snap = core.createModelSelectorStore({ models: [{ id: 'a', label: 'A' }], defaultValue: 'a' }).getSnapshot(); if (snap.selectedValue !== 'a') throw new Error('Root ESM store snapshot mismatch');`,
    ],
    reactAppDir,
  )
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
  TrModelSelector,
  useIsomorphicLayoutEffect,
  type ReactModelSelectorOption,
} from '@opentiny/tiny-robot-react'
import { ModelSelector } from '@opentiny/tiny-robot-react/model-selector'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'

const models: readonly ReactModelSelectorOption[] = [{ id: 'alpha', label: 'Alpha', icon: IconDeepseek }]

export function App() {
  useIsomorphicLayoutEffect(() => {
    void resolveOverlayTarget(null)
    void createModelSelectorStore({ models })
  }, [])
  return (
    <>
      <TrModelSelector models={models} defaultValue="alpha" />
      <ModelSelector models={models} defaultValue="alpha" />
    </>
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
import { createModelSelectorStore as createRootModelSelectorStore } from '@opentiny/tiny-robot-core'
import {
  createCloseFocusIntent,
  createFloatingController,
  observeFocusInside,
  resolveOverlayTarget,
} from '@opentiny/tiny-robot-core/dom'
import { createModelSelectorStore } from '@opentiny/tiny-robot-core/model-selector'
import { TrModelSelector, useIsomorphicLayoutEffect } from '@opentiny/tiny-robot-react'
import { ModelSelector } from '@opentiny/tiny-robot-react/model-selector'
import { IconDeepseek as ReactIcon } from '@opentiny/tiny-robot-svgs/react'
import { IconDeepseek as RawIcon } from '@opentiny/tiny-robot-svgs/raw'

export const check = [
  ${allDualSpecifiers.map((_, idx) => `m${idx}`).join(', ')},
  createRootModelSelectorStore,
  resolveOverlayTarget,
  createFloatingController,
  observeFocusInside,
  createCloseFocusIntent,
  createModelSelectorStore,
  TrModelSelector,
  ModelSelector,
  useIsomorphicLayoutEffect,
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

  // The Core root may be empty until it has platform-independent exports.
  const nonemptySpecifiers = allDualSpecifiers.filter((specifier) => specifier !== '@opentiny/tiny-robot-core')
  const assertDisjointCoreExports = [
    'const overlappingExports = Object.keys(coreDom).filter((name) => Object.hasOwn(coreRoot, name));',
    "if (overlappingExports.length > 0) throw new Error('Core root and /dom share exports: ' + overlappingExports.join(', '));",
  ].join(' ')

  // 6a-runtime. Real Node CJS require() & No-DOM ESM import() + React SSR renderToString smoke
  run(
    process.execPath,
    [
      '-e',
      [
        "const { createRequire } = require('node:module');",
        "const req = createRequire(process.cwd() + '/package.json');",
        `for (const spec of ${JSON.stringify(nonemptySpecifiers)}) {`,
        '  const mod = req(spec);',
        "  if (!mod || typeof mod !== 'object' || Object.keys(mod).length === 0) throw new Error('Empty CJS export: ' + spec);",
        '}',
        "const coreRoot = req('@opentiny/tiny-robot-core');",
        "const coreDom = req('@opentiny/tiny-robot-core/dom');",
        assertDisjointCoreExports,
        "const reactPkg = req('@opentiny/tiny-robot-react');",
        "const svgsRaw = req('@opentiny/tiny-robot-svgs/raw');",
        "if (typeof coreDom.resolveOverlayTarget !== 'function') throw new Error('CJS resolveOverlayTarget missing');",
        "if (typeof coreDom.observeFocusInside !== 'function') throw new Error('CJS observeFocusInside missing');",
        "if (typeof coreDom.createCloseFocusIntent !== 'function') throw new Error('CJS createCloseFocusIntent missing');",
        "if (typeof reactPkg.useIsomorphicLayoutEffect !== 'function') throw new Error('CJS useIsomorphicLayoutEffect missing');",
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
        `for (const spec of ${JSON.stringify(nonemptySpecifiers)}) {`,
        '  const mod = await import(spec);',
        "  if (!mod || Object.keys(mod).length === 0) throw new Error('Empty ESM export: ' + spec);",
        '}',
        "const coreRoot = await import('@opentiny/tiny-robot-core');",
        "const coreDom = await import('@opentiny/tiny-robot-core/dom');",
        assertDisjointCoreExports,
        "const reactMs = await import('@opentiny/tiny-robot-react/model-selector');",
        "const svgsReact = await import('@opentiny/tiny-robot-svgs/react');",
        "const svgsRaw = await import('@opentiny/tiny-robot-svgs/raw');",
        "if (coreDom.resolveOverlayTarget(null) !== null) throw new Error('SSR resolveOverlayTarget(null) must return null without DOM');",
        "if (svgsRaw.IconDeepseek[Symbol.for('@opentiny/tiny-robot-svgs/raw-icon')] !== true) throw new Error('ESM raw SVG brand missing');",
        "const ssrErrors = []; const origError = console.error; console.error = (...a) => ssrErrors.push(a.join(' '));",
        "const html = renderToString(React.createElement(svgsReact.IconDeepseek, { 'aria-label': 'Deepseek' }));",
        "const msHtml = renderToString(React.createElement(reactMs.TrModelSelector, { models: [{ id: 'alpha', label: 'Alpha SSR', icon: svgsReact.IconDeepseek }], defaultValue: 'alpha' }));",
        'console.error = origError;',
        "if (ssrErrors.length > 0) throw new Error('React SSR emitted console.error warnings: ' + ssrErrors.join(' | '));",
        "if (!html.includes('<svg') || !html.includes('aria-label=\"Deepseek\"')) throw new Error('React SSR renderToString failed: ' + html);",
        "if (!msHtml.includes('Alpha SSR') || !msHtml.includes('aria-haspopup=\"listbox\"')) throw new Error('React ModelSelector SSR failed: ' + msHtml);",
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
        "const path = require('node:path');",
        "const vm = require('node:vm');",
        "const { createRequire } = require('node:module');",
        "const req = createRequire(process.cwd() + '/package.json');",
        "const React = req('react');",
        "const { renderToString } = req('react-dom/server');",
        "const entryPath = req.resolve('@opentiny/tiny-robot-react/model-selector');",
        "const bundleCode = fs.readFileSync(entryPath, 'utf8');",
        'const moduleObj = { exports: {} };',
        'const warnings = [];',
        'const errors = [];',
        'const origWarn = console.warn;',
        'const origError = console.error;',
        'const sandboxConsole = { ...console, warn: (...a) => warnings.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) };',
        'const sandbox = { module: moduleObj, exports: moduleObj.exports, require: createRequire(entryPath), console: sandboxConsole, Object, Array, Set, Map, Symbol, WeakMap, WeakSet, Promise, Error, TypeError, RangeError, RegExp, Math, JSON, Number, String, Boolean };',
        'sandbox.globalThis = sandbox;',
        'if (vm.runInNewContext(\'typeof process !== "undefined" || "process" in globalThis\', sandbox)) throw new Error(\'VM sandbox leaked process\');',
        'vm.runInNewContext(bundleCode, sandbox, { filename: entryPath });',
        'const TrModelSelector = moduleObj.exports.TrModelSelector;',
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
  TrModelSelectorComponent,
  TrModelSelectorEmptyDirective,
  TrModelSelectorFooterDirective,
  TrModelSelectorHeaderDirective,
  TrModelSelectorItemDirective,
  TrModelSelectorTriggerDirective,
  TrSvgIconDirective,
  isRawSvgIconDescriptor,
  type AngularModelSelectorOption,
} from '@opentiny/tiny-robot-angular'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/raw'

@Component({
  selector: 'app-smoke',
  imports: [
    TrSvgIconDirective,
    TrModelSelectorComponent,
    TrModelSelectorTriggerDirective,
    TrModelSelectorHeaderDirective,
    TrModelSelectorItemDirective,
    TrModelSelectorEmptyDirective,
    TrModelSelectorFooterDirective,
  ],
  template: \`
    <svg [trSvgIcon]="icon"></svg>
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
  \`,
})
export class SmokeComponent {
  readonly icon = IconDeepseek
  readonly trusted = isRawSvgIconDescriptor(IconDeepseek)
  readonly models: readonly AngularModelSelectorOption[] = [{ id: 'alpha', label: 'Alpha', icon: IconDeepseek }]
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
