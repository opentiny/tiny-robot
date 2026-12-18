import type { Framework } from './project-link.mjs'
import { bundledRuntimeAssets, frameworkModules, frameworkPackages } from './runtime-presets'

export const importMapFile = 'import-map.json'
export const emptyImportMapSource = '{\n  "imports": {}\n}\n'

export class ImportMapError extends Error {}

const bareName = /^(?:@[\w.-]+\/)?[\w-][\w.-]*(?:\/[\w.-]+)*\/?$/
const httpsOrigin = /^https:\/\/(?:[a-z\d.-]+|\[[\da-f:]+\])(?::\d+)?$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const versionPattern = /^\d+\.\d+\.\d+(?:-[a-z\d.-]+)?$/i
const packageHosts = new Set(['cdn.jsdelivr.net', 'unpkg.com', 'esm.sh'])

export function mappedRuntimeVersion(
  framework: Framework,
  packageName: string,
  target: string | undefined,
  base: string,
) {
  if (!target) return
  const url = new URL(target)
  const asset = Object.entries(bundledRuntimeAssets).find(
    ([path, info]) => info.framework === framework && new URL(path, base).href === target,
  )
  const marker = '/' + packageName + '@'
  const registryVersion = packageHosts.has(url.hostname) && url.pathname.split(marker).at(1)?.split('/')[0]
  const version = asset?.[1].version ?? registryVersion
  if (version && versionPattern.test(version)) return version
}

function checkRuntimeVersions(framework: Framework, imports: Record<string, string>, base: string) {
  if (framework === 'vue') return
  const root = frameworkPackages[framework]
  const version = mappedRuntimeVersion(framework, root, imports[root], base)
  if (!version) return
  for (const [dependency, packageName] of Object.entries(frameworkModules[framework])) {
    const mapped = mappedRuntimeVersion(framework, packageName, imports[dependency], base)
    if (mapped && version !== mapped) {
      throw new ImportMapError(`${dependency} ${mapped} 需要与 ${root} ${version} 使用同一版本。`)
    }
  }
}

function moduleURL(name: string, target: unknown, base: string) {
  let url: URL | undefined
  if (typeof target === 'string') {
    try {
      url = new URL(target, base)
    } catch {
      // Invalid URLs get the same message as unsupported protocols.
    }
  }
  const preset =
    typeof target === 'string' && target.startsWith('./') && Object.hasOwn(bundledRuntimeAssets, target.slice(2))
  if (
    !url ||
    (!preset && (typeof target !== 'string' || !target.startsWith('https://') || !httpsOrigin.test(url.origin))) ||
    url.username ||
    url.password
  ) {
    throw new ImportMapError(`「${name}」需要一个不含账号信息的 HTTPS 模块地址。`)
  }
  if (name.endsWith('/') && !url.href.endsWith('/')) {
    throw new ImportMapError(`「${name}」是包路径前缀，模块地址也需要以 / 结尾。`)
  }
  return url.href
}

export function readImportMapEntries(source: string | undefined) {
  if (!source?.trim()) return {}

  let map: unknown
  try {
    map = JSON.parse(source)
  } catch {
    throw new ImportMapError('import-map.json 需要有效的 JSON。')
  }
  if (!isRecord(map) || Object.keys(map).some((key) => key !== 'imports')) {
    throw new ImportMapError('import-map.json 支持顶层的 imports 对象。')
  }

  const imports = map.imports === undefined ? {} : map.imports
  if (!isRecord(imports)) throw new ImportMapError('imports 需要是包名到模块地址的对象。')
  return imports
}

export function readProjectImports(source: string | undefined, base: string, framework: Framework) {
  const imports = readImportMapEntries(source)

  const resolved = Object.fromEntries(
    Object.entries(imports).map(([name, target]) => {
      if (name.startsWith('https://')) return [moduleURL(name, name, base), moduleURL(name, target, base)]
      if (!bareName.test(name) || name.split('/').some((part) => part === '.' || part === '..')) {
        throw new ImportMapError(`「${name}」需要是包名、包内路径或 HTTPS 模块地址。`)
      }
      return [name, moduleURL(name, target, base)]
    }),
  )
  checkRuntimeVersions(framework, resolved, base)
  return resolved
}

export function createImportResolver(imports: Record<string, string>) {
  const prefixes = Object.keys(imports)
    .filter((name) => name.endsWith('/'))
    .sort((left, right) => right.length - left.length)

  return (specifier: string) => {
    const name = specifier.startsWith('https://') && URL.canParse(specifier) ? new URL(specifier).href : specifier
    if (Object.hasOwn(imports, name)) return imports[name]
    const prefix = prefixes.find((candidate) => name.startsWith(candidate))
    if (!prefix) return
    const target = imports[prefix]
    const suffix = name.slice(prefix.length)
    if (!URL.canParse(suffix, target)) return
    const url = new URL(suffix, target).href
    if (url.startsWith(target)) return url
  }
}

export function readRuntimeVersion(framework: Framework, imports: Record<string, unknown>, base: string) {
  const pkg = frameworkPackages[framework]
  const target = imports[pkg]
  if (typeof target === 'string' && URL.canParse(target, base)) {
    return mappedRuntimeVersion(framework, pkg, new URL(target, base).href, base)
  }
}
