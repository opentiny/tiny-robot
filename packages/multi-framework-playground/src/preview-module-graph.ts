import { parse, type ImportSpecifier } from 'es-module-lexer/js'
import { createImportResolver } from './import-map'
import {
  previewResourceExpiry,
  readCachedPreviewModule,
  storePreviewModule,
  type PreviewModule,
} from './preview-resource-cache'
import { normalizeModuleSpecifier, portableModuleSource } from './preview-module-source'
import { bundledRuntimeAssets } from './runtime-presets'

const maxModules = 1024
const maxConcurrentRequests = 24
const discoveryTimeout = 12_000
const cacheDuration = 5 * 60 * 1000
const importPreambleSize = 8192

type ModuleInfo = { specifiers: string[]; sourceMap?: string }
const moduleCache = new Map<string, { info: ModuleInfo; expires: number }>()

function mapAnnotation(source: string) {
  return (
    /(?:^|[\r\n])[\t ]*\/\/[#@][\t ]*sourceMappingURL=([^\s]+)\s*$/.exec(source)?.[1] ??
    /\/\*[#@]\s*sourceMappingURL=([^\s*]+)\s*\*\/\s*$/.exec(source)?.[1]
  )
}

function moduleSpecifiers(imports: readonly ImportSpecifier[]) {
  return imports.flatMap(({ n, at }) => (n && !at?.some(([key]) => key === 'type') ? [n] : []))
}

async function readSource(response: Response, onPreamble: (source: string) => void) {
  if (!response.body) return response.text()
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  const chunks: string[] = []
  let preamble: string | undefined = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) return chunks.join('')
      chunks.push(value)
      if (preamble === undefined) continue

      preamble += value
      if (preamble.length >= importPreambleSize) {
        // Start leading static imports while the rest of a large module is downloading.
        const imports = /^(?:[\t ]*import\b[^\r\n]*;\r?\n)+/.exec(preamble.slice(0, importPreambleSize))?.[0]
        if (imports) onPreamble(imports)
        preamble = undefined
      }
    }
  } finally {
    reader.releaseLock()
  }
}

function cachedModule(url: string) {
  const cached = moduleCache.get(url)
  if (cached && cached.expires > Date.now()) return cached.info
}

async function readModule(
  url: string,
  signal: AbortSignal,
  onSpecifiers: (specifiers: string[]) => void,
): Promise<ModuleInfo | undefined> {
  const cached = cachedModule(url)
  if (cached) return cached

  try {
    const stored = await readCachedPreviewModule(url)
    if (stored) return stored
    const response = await fetch(url, {
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      priority: 'low',
      signal,
    })
    if (!response.ok) return
    const expires = previewResourceExpiry(response)
    const source = await readSource(response, (preamble) => {
      try {
        onSpecifiers(moduleSpecifiers(parse(preamble, url)[0]))
      } catch {
        // An incomplete preamble will be parsed with the full module.
      }
    })
    const sourceMap = response.headers.get('SourceMap') ?? response.headers.get('X-SourceMap') ?? mapAnnotation(source)
    const [imports] = parse(source, url)
    const info = { specifiers: moduleSpecifiers(imports), sourceMap }
    if (expires) {
      void storePreviewModule(url, info, response, expires, () => portableModuleSource(source, url, imports, sourceMap))
    }
    moduleCache.delete(url)
    if (moduleCache.size >= maxModules) moduleCache.delete(moduleCache.keys().next().value!)
    moduleCache.set(url, { info, expires: Date.now() + cacheDuration })
    return info
  } catch {
    // Source map discovery is optional. The iframe still loads the original module.
  }
}

export function preparePreviewModuleGraph(
  dependencies: readonly { name: string; url: string }[],
  imports: Record<string, string>,
  base: string,
) {
  const bundled = new Set(Object.keys(bundledRuntimeAssets).map((asset) => new URL(asset, base).href))
  const origins = new Set(
    Object.values(imports)
      .filter((url) => !bundled.has(url))
      .map((url) => new URL(url).origin),
  )
  const resolveImport = createImportResolver(imports)
  const maps = new Set<string>()
  const scheduled = new Set<string>()
  let queue: string[] = []

  function approvedURL(value: string, referrer?: string) {
    if (!URL.canParse(value, referrer)) return
    const url = new URL(value, referrer)
    if (url.protocol === 'https:' && !url.username && !url.password && origins.has(url.origin)) return url
  }

  function moduleURL(value: string) {
    const url = approvedURL(value)
    if (url && !bundled.has(url.href)) return url.href
  }

  function enqueue(value: string) {
    if (scheduled.size >= maxModules) return
    const url = moduleURL(value)
    if (!url || scheduled.has(url)) return
    scheduled.add(url)
    queue.push(url)
  }

  function moduleImports(specifiers: string[], referrer: string) {
    return specifiers.flatMap((specifier) => {
      const name = normalizeModuleSpecifier(specifier, referrer)
      if (name === undefined) return []
      const target = resolveImport(name) ?? (URL.canParse(name) ? name : undefined)
      return target ? [{ name, url: target }] : []
    })
  }

  function visitSpecifiers(specifiers: string[], referrer: string) {
    for (const { url } of moduleImports(specifiers, referrer)) enqueue(url)
  }

  function visitModule(info: ModuleInfo, url: string) {
    const map = info.sourceMap && approvedURL(info.sourceMap, url)
    // CSP matches the file path and ignores the query. Only exact .map paths are permitted.
    if (map && /^[\w%./~!$&'()*+,=:@-]+\.map$/.test(map.pathname)) {
      maps.add(map.origin + map.pathname)
    }
    visitSpecifiers(info.specifiers, url)
  }

  for (const { url } of dependencies) enqueue(url)
  const uncached: string[] = []
  for (const url of queue) {
    const cached = cachedModule(url)
    if (cached) visitModule(cached, url)
    else uncached.push(url)
  }
  queue = uncached

  async function discover(signal: AbortSignal) {
    if (!queue.length || signal.aborted) return
    const discovery = AbortSignal.any([signal, AbortSignal.timeout(discoveryTimeout)])
    let cursor = 0
    let active = 0

    await new Promise<void>((resolve) => {
      function advance() {
        while (!discovery.aborted && cursor < queue.length && active < maxConcurrentRequests) {
          const url = queue[cursor++]
          active++
          void readModule(url, discovery, (specifiers) => {
            visitSpecifiers(specifiers, url)
            advance()
          }).then((info) => {
            if (info) visitModule(info, url)
            active--
            advance()
          })
        }
        if (active === 0) resolve()
      }
      advance()
    })
  }

  async function restore(resolvedImports: Record<string, string>, signal: AbortSignal) {
    const aliases = new Map(Object.entries(resolvedImports))
    const restored = new Map<string, string>()
    const visited = new Set<string>()
    // A new or uncacheable parent can still import an unchanged dependency from the project map.
    const mapped = Object.entries(imports).flatMap(([name, url]) => (name.endsWith('/') ? [] : [{ name, url }]))
    let frontier = [...dependencies, ...mapped]
    let characters = 0
    while (frontier.length && !signal.aborted) {
      const batch = new Set<string>()
      for (const { name, url } of frontier) {
        const target = moduleURL(url)
        if (!target) continue
        if (!aliases.has(name)) aliases.set(name, target)
        if (!resolveImport(target)) aliases.set(target, target)
        if (!visited.has(target) && visited.size < maxModules) {
          visited.add(target)
          batch.add(target)
        }
      }
      frontier = []
      const urls = [...batch]
      for (let index = 0; index < urls.length && !signal.aborted; index += maxConcurrentRequests) {
        const group = urls.slice(index, index + maxConcurrentRequests)
        const stored = await Promise.all(group.map(readCachedPreviewModule))
        for (const [offset, url] of group.entries()) {
          const module: PreviewModule | undefined = stored[offset]
          const info = module ?? cachedModule(url)
          if (!info) continue
          // Import map entries can seed cache restoration without granting source map access.
          if (scheduled.has(url)) visitModule(info, url)
          frontier.push(...moduleImports(info.specifiers, url))
          if (module?.source && characters + module.source.length <= 24 * 1024 * 1024) {
            characters += module.source.length
            restored.set(url, 'data:text/javascript;charset=utf-8,' + encodeURIComponent(module.source))
          }
        }
      }
    }
    return Object.fromEntries([...aliases].map(([name, url]) => [name, restored.get(url) ?? url]))
  }

  return {
    restore,
    get paths() {
      return [...maps].sort()
    },
    discover,
  }
}
