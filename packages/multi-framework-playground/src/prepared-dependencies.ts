import { parse } from 'es-module-lexer/js'
import type { compileExample } from './compile'
import { createImportResolver } from './import-map'
import { usesTinyVueRuntime } from './preview-runtime-cache'

type Output = Awaited<ReturnType<typeof compileExample>>
type Asset = { path: string; digest: string; imports: string[] }

declare const __PLAYGROUND_PREPARED_DEPENDENCIES__: {
  modules: Record<string, Asset>
  aliases: Record<string, { module: string; runtime?: 'tiny-vue' }>
  tinyRobot: { version: string; pinned: string; latest: string; exports: Record<string, string> }
}

const { modules, aliases, tinyRobot } = __PLAYGROUND_PREPARED_DEPENDENCIES__
const tinyRobotName = '@opentiny/tiny-robot'
const cacheName = 'tinyrobot-playground-dependencies-v1'
const modulePrefix = 'https://playground.invalid/dependencies/'

async function readAsset({ path, digest }: Asset, base: string, signal: AbortSignal) {
  const url = new URL(path, base).href
  const expected = Uint8Array.from(digest.match(/../g)!, (byte) => Number.parseInt(byte, 16))
  const cache = await globalThis.caches?.open(cacheName).catch(() => undefined)
  const cached = await cache?.match(url).catch(() => undefined)
  if (cached && globalThis.crypto?.subtle) {
    const bytes = await cached.arrayBuffer()
    const actual = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    if (actual.every((byte, index) => byte === expected[index])) return new TextDecoder().decode(bytes)
  }

  const response = await fetch(url, {
    integrity: 'sha256-' + btoa(String.fromCharCode(...expected)),
    redirect: 'error',
    signal,
  })
  if (!response.ok) throw new Error('无法加载预构建依赖。')
  const copy = cache && response.clone()
  const source = await response.text()
  if (cache && copy) await cache.put(url, copy).catch(() => undefined)
  return source
}

async function matchesPublishedVersion(signal: AbortSignal) {
  try {
    const response = await fetch(tinyRobot.latest, {
      method: 'HEAD',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([signal, AbortSignal.timeout(1200)]),
    })
    return (
      response.ok && response.headers.get('X-ESM-Path')?.startsWith('/' + tinyRobotName + '@' + tinyRobot.version + '/')
    )
  } catch {
    return false
  }
}

async function componentImports({ js, dependencies, imports }: Output, signal: AbortSignal) {
  const url = imports[tinyRobotName]
  if (url !== tinyRobot.pinned && url !== tinyRobot.latest) return
  const references = dependencies.filter((dependency) => dependency.url === url)
  if (!references.length || references.some(({ name, staticImport }) => name !== tinyRobotName || !staticImport)) return

  const { babelParse } = await import('vue/compiler-sfc')
  const edits: { start: number; end: number; text: string }[] = []
  const entries = new Set<string>()
  for (const { ss, se, n } of parse(js)[0]) {
    if (n !== tinyRobotName) continue
    const [declaration] = babelParse(js.slice(ss, se), { sourceType: 'module' }).program.body
    if (declaration?.type !== 'ImportDeclaration' || !declaration.specifiers.length) return
    const groups = new Map<string, string[]>()
    for (const specifier of declaration.specifiers) {
      if (specifier.type !== 'ImportSpecifier') return
      const name = specifier.imported.type === 'Identifier' ? specifier.imported.name : specifier.imported.value
      if (!Object.hasOwn(tinyRobot.exports, name)) return
      const entry = tinyRobot.exports[name]
      entries.add(entry)
      const group = groups.get(entry) ?? []
      group.push(name + ' as ' + specifier.local.name)
      groups.set(entry, group)
    }
    const text = [...groups]
      .map(([entry, names]) => 'import { ' + names.join(', ') + ' } from ' + JSON.stringify(entry) + ';')
      .join('\n')
    edits.push({ start: ss, end: se, text })
  }
  if (!edits.length || (url === tinyRobot.latest && !(await matchesPublishedVersion(signal)))) return
  let code = js
  for (const { start, end, text } of edits.reverse()) {
    code = code.slice(0, start) + text + code.slice(end)
  }
  return { entries, code, url }
}

export async function preparePreviewDependencies(output: Output, base: string, signal: AbortSignal) {
  const { imports, dependencies } = output
  const resolve = createImportResolver(imports)
  const embedded: Record<string, string> = {}
  const preparedURLs = new Set<string>()
  const external = new Map<string, Output['dependencies'][number]>()
  let js = output.js

  // Build the complete closure before substituting any original module.
  async function embed(entries: Iterable<string>) {
    const assets = new Map<string, Asset>()
    const externals = new Map<string, string>()
    function visit(name: string): boolean {
      if (assets.has(name) || Object.hasOwn(embedded, name)) return true
      if (name.startsWith(modulePrefix)) {
        const asset = modules[name]
        if (!asset || resolve(name)) return false
        assets.set(name, asset)
        return asset.imports.every(visit)
      }
      const url = resolve(name)
      if (!url) return false
      externals.set(name, url)
      return true
    }

    if (![...entries].every(visit)) return false
    try {
      const files = await Promise.all(
        [...assets].map(async ([name, asset]) => {
          const source = await readAsset(asset, base, signal)
          return [name, 'data:text/javascript;charset=utf-8,' + encodeURIComponent(source)] as const
        }),
      )
      signal.throwIfAborted()
      Object.assign(embedded, Object.fromEntries(files))
      for (const [name, url] of externals) external.set(name, { name, url, staticImport: true })
      return true
    } catch {
      return false
    }
  }

  const component = await componentImports(output, signal)
  if (component && (await embed(component.entries))) {
    js = component.code
    preparedURLs.add(component.url)
  }

  const active = [...dependencies.filter(({ url }) => !preparedURLs.has(url)), ...external.values()]
  const runtimes = new Set(usesTinyVueRuntime(active) ? ['tiny-vue'] : [])
  for (const url of new Set(Object.values(imports))) {
    if (!Object.hasOwn(aliases, url)) continue
    const { module, runtime } = aliases[url]
    if (!active.some((dependency) => dependency.url === url) && !(runtime && runtimes.has(runtime))) continue
    if (await embed([module])) {
      for (const [alias, target] of Object.entries(imports)) {
        if (target === url) embedded[alias] = embedded[module]
      }
      preparedURLs.add(url)
    }
  }
  return { js, embedded, active, preparedURLs }
}
