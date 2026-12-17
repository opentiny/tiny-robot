import type { Framework } from './project-link.mjs'
import { ImportMapError, readRuntimeVersion } from './import-map'
import {
  angularImports,
  angularPeers,
  bundledRuntimeAssets,
  esm,
  jsDelivr,
  matchesRuntime,
  npmMetadata,
  reactImports,
  rxjsPackage,
} from './runtime-presets'

export async function resolvePreviewImports(imports: Record<string, string>, base: string, signal: AbortSignal) {
  const presetURLs = new Set(Object.keys(bundledRuntimeAssets).map((asset) => new URL(asset, base).href))
  const presets = new Map<string, Promise<string>>()
  const resolve = (url: string) => {
    if (!presetURLs.has(url)) return url
    let module = presets.get(url)
    if (!module) {
      module = fetch(url, { signal }).then(async (response) => {
        if (!response.ok) throw new ImportMapError(`无法加载运行模块（${response.status}）：${url}`)
        return 'data:text/javascript;charset=utf-8,' + encodeURIComponent(await response.text())
      })
      presets.set(url, module)
    }
    return module
  }
  return Object.fromEntries(
    await Promise.all(Object.entries(imports).map(async ([name, url]) => [name, await resolve(url)])),
  )
}

const packageFiles = new Map<string, string[]>()

async function publishedFiles(pkg: string, signal: AbortSignal) {
  const cached = packageFiles.get(pkg)
  if (cached) return cached
  try {
    const response = await fetch(npmMetadata + pkg + '/flat', { signal })
    if (!response.ok) return []
    const { files } = await response.json()
    if (!Array.isArray(files)) return []
    const names = files.flatMap((file) => (typeof file?.name === 'string' ? [file.name] : []))
    packageFiles.set(pkg, names)
    return names
  } catch {
    return []
  }
}

async function esmSourceMap(alias: string, modulePath: RegExp, signal: AbortSignal) {
  try {
    const response = await fetch(esm + alias, { method: 'HEAD', signal })
    const path = response.headers.get('x-esm-path')
    if (response.ok && path && modulePath.test(path)) return esm + path + '.map'
  } catch {
    // Source map discovery is optional.
  }
}

const angularMap = /^\/fesm2022\/(?:[\w-]+\/)*[\w-]+\.mjs\.map$/
const rxjsMap = /^\/dist\/esm\/internal\/(?:[\w-]+\/)*[\w-]+\.js\.map$/
const tslibModule = /^\/tslib@\d+\.\d+\.\d+\/es2022\/tslib\.mjs$/

async function rxjsSourceMaps(signal: AbortSignal) {
  const base = `${esm}/${rxjsPackage}/es2022`
  const [files, tslib] = await Promise.all([
    publishedFiles(rxjsPackage, signal),
    esmSourceMap('/tslib@^2.1.0?target=es2022', tslibModule, signal),
  ])
  const maps = [
    base + '/rxjs.mjs.map',
    base + '/operators.mjs.map',
    ...files.filter((path) => rxjsMap.test(path)).map((path) => base + path.replace(/\.js\.map$/, '.mjs.map')),
  ]
  if (tslib) maps.push(tslib)
  return maps
}

async function angularSourceMaps(version: string, imports: Record<string, string>, signal: AbortSignal) {
  const preset = angularImports(version, imports)
  const packages = ['core', 'common', 'compiler', 'platform-browser']
    .map((name) => '@angular/' + name)
    .filter((name) => imports[name] === preset[name])
  if (!packages.length) return []

  const discovery = AbortSignal.any([signal, AbortSignal.timeout(3500)])
  const includeRxjs = Object.entries(angularPeers).some(([name, url]) => imports[name] === url)
  const results = await Promise.all([
    ...packages.map(async (name) => {
      const pkg = name + '@' + version
      const files = await publishedFiles(pkg, discovery)
      return files.filter((file) => angularMap.test(file)).map((file) => jsDelivr + pkg + file)
    }),
    includeRxjs ? rxjsSourceMaps(discovery) : [],
  ])
  return results.flat()
}

const schedulerMaps = new Map<string, string>()
const schedulerImport = /^import\s+["'](\/scheduler@[~^]?\d+\.\d+\.\d+(?:-[\w.-]+)?\?target=es2022)["'];?$/m
const schedulerModule = /^\/scheduler@\d+\.\d+\.\d+(?:-[\w.-]+)?\/es2022\/scheduler\.mjs$/

async function schedulerSourceMap(client: string, signal: AbortSignal) {
  const cached = schedulerMaps.get(client)
  if (cached) return cached
  const options = { signal: AbortSignal.any([signal, AbortSignal.timeout(3500)]) }
  try {
    // React 18 uses Scheduler from the main module. React 19 imports it from the client.
    for (const entry of [client, client.replace('/client?', '?')]) {
      const response = await fetch(entry, options)
      if (!response.ok) continue
      const alias = (await response.text()).match(schedulerImport)?.[1]
      if (!alias) continue
      const map = await esmSourceMap(alias, schedulerModule, options.signal)
      if (map) schedulerMaps.set(client, map)
      return map
    }
  } catch {
    // Source map discovery is optional. Continue rendering if the network is unavailable.
  }
}

export async function runtimeSourceMaps(
  framework: Framework,
  imports: Record<string, string>,
  base: string,
  signal: AbortSignal,
) {
  if (framework === 'vue') return []
  const version = readRuntimeVersion(framework, imports, base)
  if (!version) return []
  if (framework === 'angular') return angularSourceMaps(version, imports, signal)
  if (!matchesRuntime(imports, reactImports(version))) return []

  const externalReact = 'X-ZXJlYWN0/es2022'
  const maps = [
    `https://esm.sh/react@${version}/es2022/react.mjs.map`,
    `https://esm.sh/react@${version}/${externalReact}/jsx-runtime.mjs.map`,
    `https://esm.sh/react-dom@${version}/${externalReact}/react-dom.mjs.map`,
    `https://esm.sh/react-dom@${version}/${externalReact}/client.mjs.map`,
  ]
  const scheduler = await schedulerSourceMap(imports['react-dom/client'], signal)
  if (scheduler) maps.push(scheduler)
  return maps
}
