import { tinyRobotImports, tinyRobotPackages } from '../scripts/dependency-presets.mjs'
import { isBundledModule, npmMetadata } from './runtime-presets'

const versionPattern = /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/
const versionedPackage =
  /(https:\/\/(?:esm\.sh\/|cdn\.jsdelivr\.net\/npm\/|unpkg\.com\/)@opentiny\/tiny-robot(?:-chat|-kit|-svgs)?@)(latest|\d+\.\d+\.\d+(?:-[\w.-]+)?)(?=\/|\?|#|$|["')\s])/g

const [mainPackage, ...relatedPackages] = tinyRobotPackages
let mainRelease: ReturnType<typeof loadRelease> | undefined

async function loadRelease(name: string, signal: AbortSignal) {
  const response = await fetch(npmMetadata + name, { signal })
  if (!response.ok) throw new Error('无法加载版本')
  const { tags, versions } = await response.json()
  if (!Array.isArray(versions)) throw new Error('无法加载版本')
  const latest = tags?.latest
  return {
    latest: typeof latest === 'string' && versionPattern.test(latest) ? latest : undefined,
    versions: new Set<unknown>(versions),
  }
}

function loadMainRelease() {
  return (mainRelease ??= loadRelease(mainPackage, AbortSignal.timeout(8000)).catch((error: unknown) => {
    mainRelease = undefined
    throw error
  }))
}

export async function loadTinyRobotLatestVersion() {
  return (await loadMainRelease()).latest
}

export async function loadTinyRobotVersions() {
  const signal = AbortSignal.timeout(8000)
  const [main, ...related] = await Promise.all([
    loadMainRelease(),
    ...relatedPackages.map((name) => loadRelease(name, signal)),
  ])
  return [...main.versions].filter(
    (version): version is string =>
      typeof version === 'string' &&
      versionPattern.test(version) &&
      related.every(({ versions }) => versions.has(version)),
  )
}

export function currentTinyRobotVersion(imports: Record<string, unknown>, latest: { id: string; label: string }) {
  // Changing the npm version would replace the documentation site's component bundle.
  if (isBundledModule(imports[mainPackage])) return
  if (!Object.keys(imports).some((key) => tinyRobotPackages.some((pkg) => key === pkg || key.startsWith(pkg + '/'))))
    return
  const versions = new Set(
    Object.values(imports).flatMap((url) =>
      typeof url === 'string' ? Array.from(url.matchAll(versionedPackage), (match) => match[2]) : [],
    ),
  )
  if (versions.size !== 1) return { id: 'custom', label: '自定义' }
  const [version] = versions
  return version === 'latest' ? latest : { id: version, label: version }
}

export function changeTinyRobotVersion(
  imports: Record<string, unknown>,
  files: Record<string, string>,
  version: string,
) {
  if (version !== 'latest' && !versionPattern.test(version)) return
  const rewrite = (source: string) => source.replaceAll(versionedPackage, (_, prefix: string) => prefix + version)
  const mappings = Object.fromEntries(
    Object.entries(imports).map(([key, value]) => [key, typeof value === 'string' ? rewrite(value) : value]),
  )
  for (const [name, url] of Object.entries(tinyRobotImports(version))) {
    const mapping = mappings[name]
    if (typeof mapping !== 'string' || !Array.from(mapping.matchAll(versionedPackage)).length) mappings[name] = url
  }
  return {
    ...Object.fromEntries(
      Object.entries(files).map(([path, source]) => [path, path.endsWith('.css') ? rewrite(source) : source]),
    ),
    'import-map.json': JSON.stringify({ imports: mappings }, null, 2) + '\n',
  }
}
