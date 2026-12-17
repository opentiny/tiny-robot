import { parse, type ImportSpecifier } from 'es-module-lexer/js'
import { createImportResolver } from './import-map'
import { cachePreviewRuntime, isCacheablePreviewRuntime, readCachedPreviewRuntime } from './preview-runtime-cache'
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

// These bare imports keep using the project's import map when the runtime comes from a data URL.
const portableRuntimeImports = new Set([
  'vue',
  '@opentiny/vue-common',
  '@opentiny/vue-icon',
  '@opentiny/vue-locale',
  'echarts',
])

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
    let source = await readCachedPreviewRuntime(url)
    let response: Response | undefined
    if (source === undefined) {
      response = await fetch(url, {
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        priority: 'low',
        signal,
      })
      if (!response.ok) return
      source = await readSource(response, (preamble) => {
        try {
          onSpecifiers(moduleSpecifiers(parse(preamble, url)[0]))
        } catch {
          // An incomplete preamble will be parsed with the full module.
        }
      })
    }
    const sourceMap =
      response?.headers.get('SourceMap') ?? response?.headers.get('X-SourceMap') ?? mapAnnotation(source)
    const [imports] = parse(source, url)
    const info = { specifiers: moduleSpecifiers(imports), sourceMap }
    if (
      response &&
      !sourceMap &&
      isCacheablePreviewRuntime(url) &&
      /^(?:text|application)\/(?:javascript|ecmascript)(?:;|$)/i.test(response.headers.get('Content-Type') ?? '') &&
      imports.every(({ n, d, at }) => n && d === -1 && !at && portableRuntimeImports.has(n))
    ) {
      void cachePreviewRuntime(url, source, response.headers.get('Cache-Control') ?? '')
    }
    moduleCache.delete(url)
    if (moduleCache.size >= maxModules) moduleCache.delete(moduleCache.keys().next().value!)
    moduleCache.set(url, { info, expires: Date.now() + cacheDuration })
    return info
  } catch {
    // Source map discovery is optional. The iframe still loads the original module.
  }
}

export function prepareSourceMaps(
  dependencies: readonly { url: string }[],
  imports: Record<string, string>,
  base: string,
  preparedURLs: ReadonlySet<string>,
) {
  const origins = new Set(Object.values(imports).map((url) => new URL(url).origin))
  const bundled = new Set(Object.keys(bundledRuntimeAssets).map((asset) => new URL(asset, base).href))
  const resolveImport = createImportResolver(imports)
  const maps = new Set<string>()
  const scheduled = new Set<string>()
  let queue: string[] = []

  function approvedURL(value: string, referrer?: string) {
    if (!URL.canParse(value, referrer)) return
    const url = new URL(value, referrer)
    if (url.protocol === 'https:' && !url.username && !url.password && origins.has(url.origin)) return url
  }

  function enqueue(value: string) {
    if (scheduled.size >= maxModules) return
    const url = approvedURL(value)
    if (!url) return
    url.hash = ''
    if (bundled.has(url.href) || preparedURLs.has(url.href) || scheduled.has(url.href)) return
    scheduled.add(url.href)
    queue.push(url.href)
  }

  function visitSpecifiers(specifiers: string[], referrer: string) {
    for (const specifier of specifiers) {
      const urlLike = /^(?:\.{1,2})?\//.test(specifier) || URL.canParse(specifier)
      if (urlLike && !URL.canParse(specifier, referrer)) continue
      const name = urlLike ? new URL(specifier, referrer).href : specifier
      const target = resolveImport(name) ?? (urlLike ? name : undefined)
      if (target) enqueue(target)
    }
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

  return {
    get paths() {
      return [...maps].sort()
    },
    discover,
  }
}
