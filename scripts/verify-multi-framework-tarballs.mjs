import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiny-robot-mf-tarballs-'))

function run(cmd, args, cwd) {
  return execFileSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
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

  // 1. Core checks
  const corePkg = readPkg('core')
  assert(!corePkg.dependencies?.vue && !corePkg.peerDependencies?.vue, 'core must not depend on vue')
  assert(!corePkg.dependencies?.react && !corePkg.peerDependencies?.react, 'core must not depend on react')
  assert(!corePkg.dependencies?.['@angular/core'], 'core must not depend on @angular/core')
  assert(fs.existsSync(path.join(unpacked.core, 'dist/index.js')), 'core dist/index.js missing')
  assert(fs.existsSync(path.join(unpacked.core, 'dist/index.d.ts')), 'core dist/index.d.ts missing')

  // 2. Styles checks
  const stylesPkg = readPkg('styles')
  assert(fs.existsSync(path.join(unpacked.styles, 'dist/index.css')), 'styles dist/index.css missing')
  assert(fs.existsSync(path.join(unpacked.styles, 'dist/tokens.css')), 'styles dist/tokens.css missing')
  assert(fs.existsSync(path.join(unpacked.styles, 'dist/model-selector.css')), 'styles dist/model-selector.css missing')
  assert(!stylesPkg.dependencies?.vue, 'styles must not depend on vue')

  // 3. SVGs multi-target checks
  const svgsPkg = readPkg('svgs')
  assert(
    svgsPkg.exports?.['.'] && svgsPkg.exports?.['./react'] && svgsPkg.exports?.['./raw'],
    'svgs exports incomplete',
  )
  assert(svgsPkg.exports['./react'].require === './dist/react.cjs', 'svgs ./react require export missing')
  assert(svgsPkg.exports['./raw'].require === './dist/raw.cjs', 'svgs ./raw require export missing')
  assert(svgsPkg.peerDependenciesMeta?.vue?.optional === true, 'svgs vue peer must be optional')
  assert(svgsPkg.peerDependenciesMeta?.react?.optional === true, 'svgs react peer must be optional')
  assert(fs.existsSync(path.join(unpacked.svgs, 'dist/react.js')), 'svgs dist/react.js missing')
  assert(fs.existsSync(path.join(unpacked.svgs, 'dist/react.cjs')), 'svgs dist/react.cjs missing')
  assert(fs.existsSync(path.join(unpacked.svgs, 'dist/react.d.ts')), 'svgs dist/react.d.ts missing')
  assert(fs.existsSync(path.join(unpacked.svgs, 'dist/react.d.cts')), 'svgs dist/react.d.cts missing')
  assert(fs.existsSync(path.join(unpacked.svgs, 'dist/raw.js')), 'svgs dist/raw.js missing')
  assert(fs.existsSync(path.join(unpacked.svgs, 'dist/raw.cjs')), 'svgs dist/raw.cjs missing')
  assert(fs.existsSync(path.join(unpacked.svgs, 'dist/raw.d.ts')), 'svgs dist/raw.d.ts missing')
  assert(fs.existsSync(path.join(unpacked.svgs, 'dist/raw.d.cts')), 'svgs dist/raw.d.cts missing')

  // 4. React checks
  const reactPkg = readPkg('react')
  assert(!reactPkg.dependencies?.vue && !reactPkg.peerDependencies?.vue, 'react package must not depend on vue')
  assert(reactPkg.peerDependencies?.react && reactPkg.peerDependencies?.['react-dom'], 'react peers missing')
  assert(fs.existsSync(path.join(unpacked.react, 'dist/index.js')), 'react dist/index.js missing')
  assert(fs.existsSync(path.join(unpacked.react, 'dist/index.d.ts')), 'react dist/index.d.ts missing')
  const reactBundle = fs.readFileSync(path.join(unpacked.react, 'dist/index.js'), 'utf8')
  assert(!/from\s+['"]vue['"]/.test(reactBundle), 'react bundle must not import vue')

  // 5. Angular APF checks
  const ngPkg = readPkg('angular')
  assert(!ngPkg.dependencies?.vue && !ngPkg.peerDependencies?.vue, 'angular package must not depend on vue')
  assert(!ngPkg.dependencies?.react && !ngPkg.peerDependencies?.react, 'angular package must not depend on react')
  assert(ngPkg.peerDependencies?.['@angular/core'], 'angular core peer missing')
  assert(
    fs.existsSync(path.join(unpacked.angular, 'fesm2022/opentiny-tiny-robot-angular.mjs')),
    'angular APF fesm2022 bundle missing',
  )
  assert(fs.existsSync(path.join(unpacked.angular, 'index.d.ts')), 'angular APF index.d.ts missing')
  const ngBundle = fs.readFileSync(path.join(unpacked.angular, 'fesm2022/opentiny-tiny-robot-angular.mjs'), 'utf8')
  assert(!/from\s+['"]vue['"]/.test(ngBundle), 'angular bundle must not import vue')
  assert(!/from\s+['"]react['"]/.test(ngBundle), 'angular bundle must not import react')

  // 6. Isolated consumer build verification WITHOUT vue in node_modules
  // Copy unpacked tarballs (exact real install layout) + link react/angular runtime (explicitly excluding vue!)
  function copyPackage(nmRoot, pkgName, sourceDir) {
    const dest = path.join(nmRoot, pkgName)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.cpSync(sourceDir, dest, { recursive: true })
  }

  function linkPackage(nmRoot, pkgName, sourceDir) {
    const dest = path.join(nmRoot, pkgName)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.symlinkSync(sourceDir, dest, 'dir')
  }

  // 6a. Isolated React consumer (NO vue anywhere in its node_modules!)
  const reactAppDir = path.join(tmpDir, 'consumer-react-no-vue')
  const reactNm = path.join(reactAppDir, 'node_modules')
  fs.mkdirSync(reactNm, { recursive: true })
  copyPackage(reactNm, '@opentiny/tiny-robot-core', unpacked.core)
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
import { TrModelSelector, type ReactModelSelectorOption } from '@opentiny/tiny-robot-react'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'

const models: ReactModelSelectorOption[] = [
  { id: 'ds', label: 'DeepSeek', icon: IconDeepseek },
]

export function App() {
  return (
    <TrModelSelector
      models={models}
      defaultValue="ds"
      renderItem={({ option, selected }) => <span>{option.label}:{String(selected)}</span>}
      renderFooter={({ values, setFeatureValue, close }) => (
        <button type="button" onClick={() => { setFeatureValue('search', !values.search); close() }}>Done</button>
      )}
    />
  )
}
`,
  )
  run(
    path.join(rootDir, 'packages/react/node_modules/.bin/tsc'),
    ['-p', path.join(reactAppDir, 'tsconfig.json')],
    reactAppDir,
  )
  console.log('[verify-tarballs] Isolated React consumer (no vue) type-check PASSED!')

  // 6a-runtime. Real Node CJS require() & ESM import() smoke check (F008)
  run(
    process.execPath,
    [
      '-e',
      [
        "const { createRequire } = require('node:module');",
        "const req = createRequire(process.cwd() + '/package.json');",
        "const reactPkg = req('@opentiny/tiny-robot-react');",
        "const svgsReact = req('@opentiny/tiny-robot-svgs/react');",
        "const svgsRaw = req('@opentiny/tiny-robot-svgs/raw');",
        "if (typeof reactPkg.TrModelSelector !== 'function') throw new Error('CJS TrModelSelector missing');",
        "if (!svgsReact.IconDeepseek) throw new Error('CJS IconDeepseek missing');",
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
        "const reactPkg = await import('@opentiny/tiny-robot-react');",
        "const svgsReact = await import('@opentiny/tiny-robot-svgs/react');",
        "const svgsRaw = await import('@opentiny/tiny-robot-svgs/raw');",
        "if (typeof reactPkg.TrModelSelector !== 'function') throw new Error('ESM TrModelSelector missing');",
        "if (!svgsReact.IconDeepseek) throw new Error('ESM IconDeepseek missing');",
        "if (svgsRaw.IconDeepseek[Symbol.for('@opentiny/tiny-robot-svgs/raw-icon')] !== true) throw new Error('ESM raw SVG brand missing');",
      ].join(' '),
    ],
    reactAppDir,
  )
  console.log('[verify-tarballs] Isolated React + SVGs CJS require() & ESM import() smoke PASSED!')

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
  TrModelSelectorItemDirective,
  TrModelSelectorFooterDirective,
  type AngularModelSelectorOption,
} from '@opentiny/tiny-robot-angular'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/raw'

@Component({
  selector: 'app-smoke',
  standalone: true,
  imports: [TrModelSelectorComponent, TrModelSelectorItemDirective, TrModelSelectorFooterDirective],
  template: \`
    <tr-model-selector [models]="models" defaultValue="ds">
      <ng-template trModelSelectorItem let-option="option" let-selected="selected">
        <span>{{ option.label }}:{{ selected }}</span>
      </ng-template>
      <ng-template trModelSelectorFooter let-values="values" let-setFeatureValue="setFeatureValue" let-close="close">
        <button type="button" (click)="setFeatureValue('search', !values['search']); close()">Done</button>
      </ng-template>
    </tr-model-selector>
  \`,
})
export class SmokeComponent {
  models: AngularModelSelectorOption[] = [{ id: 'ds', label: 'DeepSeek', icon: IconDeepseek }]
}
`,
  )
  run(
    path.join(rootDir, 'packages/angular/node_modules/.bin/ngc'),
    ['-p', path.join(ngAppDir, 'tsconfig.json'), '--noEmit'],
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
