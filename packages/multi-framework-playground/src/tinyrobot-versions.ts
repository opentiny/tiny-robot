import {
  tinyRobotImports,
  tinyRobotPackages,
  tinyRobotPeers,
  workspaceImports,
} from '../scripts/dependency-presets.mjs'
import { isBundledModule, npmMetadata } from './runtime-presets'

export const localTinyRobot = { id: 'workspace', label: '本地构建' }

const versionPattern = /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/
const versionedPackage =
  /(https:\/\/(?:esm\.sh\/|cdn\.jsdelivr\.net\/npm\/|unpkg\.com\/)@opentiny\/tiny-robot(?:-chat|-kit|-svgs)?@)(latest|\d+\.\d+\.\d+(?:-[\w.-]+)?)(?=\/|\?|#|$|["')\s])/g

const [mainPackage, ...relatedPackages] = tinyRobotPackages
export const workspaceAvailable = isBundledModule(workspaceImports[mainPackage])
const workspaceNames = new Map(Object.entries(workspaceImports).map(([name, url]) => [url, name]))

// Older projects can map a CDN URL directly, or give the same entry a custom alias.
function workspaceName(url: string) {
  const [match] = url.matchAll(versionedPackage)
  if (!match || match.index !== 0) return
  const pkg = match[1].slice(match[1].indexOf('@opentiny/'), -1)
  const path = url.slice(match[0].length).split(/[?#]/)[0]
  if (!path || /^\/dist\/index(?:\.min)?\.m?js$/.test(path)) return pkg
  if (pkg === mainPackage && path === '/dist/bubble/index.js') return pkg
  if (pkg === '@opentiny/tiny-robot-svgs' && path === '/dist/tiny-robot-svgs.js') return pkg
  if (pkg === mainPackage && path === '/dist/vanilla/index.js') return pkg + '/vanilla'
  const name = pkg + (path === '/dist/vanilla/style.css' ? '/vanilla/style.css' : path)
  if (Object.hasOwn(workspaceImports, name)) return name
}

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
  if (!Object.keys(imports).some((key) => tinyRobotPackages.some((pkg) => key === pkg || key.startsWith(pkg + '/'))))
    return
  const versions = new Set(
    Object.values(imports).flatMap((url) =>
      typeof url === 'string' ? Array.from(url.matchAll(versionedPackage), (match) => match[2]) : [],
    ),
  )
  const local = isBundledModule(imports[mainPackage])
  if (local && versions.size === 0) return localTinyRobot
  if (local || versions.size !== 1) return { id: 'custom', label: '自定义' }
  const [version] = versions
  return version === 'latest' ? latest : { id: version, label: version }
}

export function changeTinyRobotVersion(
  imports: Record<string, unknown>,
  files: Record<string, string>,
  version: string,
) {
  const local = version === localTinyRobot.id
  if (local && !workspaceAvailable) return
  if (!local && version !== 'latest' && !versionPattern.test(version)) return
  const rewrite = (source: string) => source.replaceAll(versionedPackage, (_, prefix: string) => prefix + version)
  // Local CSS imports resolve through import-map.json, including links from older CDN starters.
  function rewriteStyle(source: string) {
    if (!local) return rewrite(source)
    return source.replace(/https:\/\/[^\s"')]+/g, (url) => {
      const name = workspaceName(url)
      return name?.endsWith('.css') ? name : url
    })
  }
  const mappings: Record<string, unknown> = { ...imports }
  const preset = local ? workspaceImports : tinyRobotImports(version)
  for (const [name, value] of Object.entries(imports)) {
    if (typeof value !== 'string') continue
    if (local) {
      const entry = workspaceName(value)
      if (entry) mappings[name] = preset[entry]
    } else {
      const entry = workspaceNames.get(value)
      if (!entry) mappings[name] = rewrite(value)
      else mappings[name] = workspaceName(name) === entry ? rewrite(name) : preset[entry]
    }
  }
  if (local) {
    Object.assign(mappings, preset)
  } else {
    for (const [name, url] of Object.entries(preset)) {
      const mapping = mappings[name]
      if (typeof mapping !== 'string' || !Array.from(mapping.matchAll(versionedPackage)).length) mappings[name] = url
    }
    for (const [name, url] of Object.entries(tinyRobotPeers)) mappings[name] ??= url
  }
  if ('@opentiny/tiny-robot-styles' in imports)
    mappings['@opentiny/tiny-robot-styles'] = preset[mainPackage + '/dist/style.css']
  const bubble = mainPackage + '/dist/bubble/index.js'
  if (isBundledModule(imports[bubble]) || (local && bubble in imports)) mappings[bubble] = mappings[mainPackage]
  return {
    ...Object.fromEntries(
      Object.entries(files).map(([path, source]) => [path, path.endsWith('.css') ? rewriteStyle(source) : source]),
    ),
    'import-map.json': JSON.stringify({ imports: mappings }, null, 2) + '\n',
  }
}
