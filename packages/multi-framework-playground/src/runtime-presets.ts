import type { Framework } from './project-link.mjs'

export const npmMetadata = 'https://data.jsdelivr.com/v1/package/npm/'
export const jsDelivr = 'https://cdn.jsdelivr.net/npm/'
export const esm = 'https://esm.sh'

const angularEntries = {
  '@angular/core': 'core',
  '@angular/compiler': 'compiler',
  '@angular/platform-browser': 'platform-browser',
  '@angular/common': 'common',
  '@angular/common/http': 'http',
  '@angular/core/primitives/di': 'primitives/di',
  '@angular/core/primitives/signals': 'primitives/signals',
  '@angular/core/primitives/event-dispatch': 'primitives/event-dispatch',
}
const optionalAngularEntries = {
  '@angular/forms': 'forms',
  '@angular/router': 'router',
  '@angular/animations': 'animations',
}

export const frameworkPackages = {
  vue: 'vue',
  react: 'react',
  angular: '@angular/core',
} satisfies Record<Framework, string>

function angularPackage(name: string) {
  return name.split('/').slice(0, 2).join('/')
}

export const frameworkModules: Record<Framework, Record<string, string>> = {
  vue: { vue: 'vue' },
  react: { react: 'react', 'react-dom': 'react-dom', 'react-dom/client': 'react-dom', 'react/jsx-runtime': 'react' },
  angular: Object.fromEntries(
    Object.keys({ ...angularEntries, ...optionalAngularEntries }).map((name) => [name, angularPackage(name)]),
  ),
}

export function hasOptionalAngularModules(imports: Record<string, unknown>) {
  return Object.keys(optionalAngularEntries).some((name) => Object.hasOwn(imports, name))
}

export function angularImports(version: string, imports: Record<string, unknown>) {
  const optionalEntries = Object.entries(optionalAngularEntries).filter(([name]) => Object.hasOwn(imports, name))
  const entries = [...Object.entries(angularEntries), ...optionalEntries]
  return Object.fromEntries(
    entries.map(([name, entry]) => {
      const path = version.startsWith('20.') ? entry : entry.replace(/^primitives\//, 'primitives-')
      return [name, `${jsDelivr}${angularPackage(name)}@${version}/fesm2022/${path}.mjs`]
    }),
  )
}

export function reactImports(version: string, imports: Record<string, unknown>) {
  return {
    react: `${esm}/react@${version}?target=es2022`,
    ...(Object.hasOwn(imports, 'react-dom')
      ? { 'react-dom': `${esm}/react-dom@${version}?external=react&target=es2022` }
      : {}),
    'react-dom/client': `${esm}/react-dom@${version}/client?external=react&target=es2022`,
    'react/jsx-runtime': `${esm}/react@${version}/jsx-runtime?external=react&target=es2022`,
  }
}

export function matchesRuntime(imports: Record<string, unknown>, expected: Record<string, string>) {
  return Object.entries(expected).every(([name, url]) => imports[name] === url)
}

const rxjsPackage = 'rxjs@7.8.2'
export const angularPeers = {
  rxjs: `${esm}/${rxjsPackage}?target=es2022`,
  'rxjs/operators': `${esm}/${rxjsPackage}/operators?target=es2022`,
}
export const zoneTaskTracking = 'https://cdn.jsdelivr.net/npm/zone.js@0.15.1/fesm2015/task-tracking.js'

declare const __PLAYGROUND_RUNTIME_ASSETS__: Record<string, { framework: Framework; version: string }>
declare const __PLAYGROUND_MODULE_PATHS__: string[]

const bundledModulePaths = new Set(__PLAYGROUND_MODULE_PATHS__)
export const bundledRuntimeAssets = __PLAYGROUND_RUNTIME_ASSETS__

export function isBundledModule(target: unknown) {
  return typeof target === 'string' && target.startsWith('./') && bundledModulePaths.has(target.slice(2))
}

export function bundledModuleURLs(base: string) {
  return new Set(Array.from(bundledModulePaths, (asset) => new URL(asset, base).href))
}
