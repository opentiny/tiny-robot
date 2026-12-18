import { build } from 'esbuild-wasm'
import { previewResourceExpiry, readCachedPreviewResource, storePreviewResource } from './preview-resource-cache'

const maxStylesheets = 48
const maxDepth = 6
const maxStylesheetBytes = 2 * 1024 * 1024
const maxEmbeddedLength = 4 * 1024 * 1024
type CachedStylesheet = { css: string; imports: string[] }

const readStylesheet = (url: string) => readCachedPreviewResource<CachedStylesheet>('stylesheet', url)

function allowedStylesheet(url: string, origins: ReadonlySet<string>) {
  const parsed = new URL(url)
  return parsed.protocol === 'https:' && !parsed.username && !parsed.password && origins.has(parsed.origin)
}

// Use esbuild's CSS parser to preserve @import qualifiers and distinguish URLs from CSS strings.
async function rewriteStylesheet(source: string, base?: string, resolveImport?: (url: string) => Promise<string>) {
  const { outputFiles, metafile } = await build({
    stdin: { contents: source, loader: 'css' },
    bundle: true,
    write: false,
    metafile: true,
    minifyWhitespace: true,
    logLevel: 'silent',
    plugins: [
      {
        name: 'preview-style-urls',
        setup({ onResolve }) {
          onResolve({ filter: /.*/ }, async ({ kind, path }) => {
            const url = base && !path.startsWith('#') && URL.canParse(path, base) ? new URL(path, base).href : path
            return { path: kind === 'import-rule' && resolveImport ? await resolveImport(url) : url, external: true }
          })
        },
      },
    ],
  })
  return {
    css: outputFiles[0].text,
    imports: Object.values(metafile.outputs).flatMap(({ imports }) =>
      imports.filter(({ kind }) => kind === 'import-rule').map(({ path }) => path),
    ),
  }
}

async function readBody(response: Response) {
  if (!response.body) return
  const reader = response.body.getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let bytes = 0
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      bytes += chunk.value.byteLength
      if (bytes > maxStylesheetBytes) {
        await reader.cancel()
        return
      }
      chunks.push(chunk.value)
    }
    const body = new Uint8Array(await new Blob(chunks).arrayBuffer())
    const header = response.headers.get('Content-Type') ?? ''
    if (body[0] === 0xef && body[1] === 0xbb && body[2] === 0xbf) return new TextDecoder().decode(body)
    if (body[0] === 0xfe && body[1] === 0xff) return new TextDecoder('utf-16be').decode(body)
    if (body[0] === 0xff && body[1] === 0xfe) return new TextDecoder('utf-16le').decode(body)
    const charset = /;\s*charset\s*=\s*(?:"([^"]+)"|([^;\s]+))/i.exec(header)
    const headerEncoding = charset?.[1] ?? charset?.[2]
    if (headerEncoding) return new TextDecoder(headerEncoding).decode(body)
    const declaration = /^@charset "([\x00-\x21\x23-\x7f]+)";/.exec(new TextDecoder().decode(body.subarray(0, 1024)))
    const decoder = new TextDecoder(declaration?.[1])
    return (decoder.encoding.startsWith('utf-16') ? new TextDecoder() : decoder).decode(body)
  } finally {
    reader.releaseLock()
  }
}

export async function discoverPreviewStyles(stylesheets: string[], signal: AbortSignal) {
  const origins = new Set(stylesheets.map((url) => new URL(url).origin))
  const seen = new Set<string>()
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(12_000)])
  async function visit(url: string, depth: number) {
    if (
      !URL.canParse(url) ||
      !allowedStylesheet(url, origins) ||
      seen.has(url) ||
      seen.size >= maxStylesheets ||
      depth > maxDepth ||
      deadline.aborted
    )
      return

    seen.add(url)
    try {
      let stylesheet = await readStylesheet(url)
      if (!stylesheet) {
        const response = await fetch(url, {
          credentials: 'omit',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          priority: 'low',
          signal: deadline,
        })
        const expires = previewResourceExpiry(response)
        if (
          !response.ok ||
          !allowedStylesheet(response.url || url, origins) ||
          !/^text\/css(?:;|$)/i.test(response.headers.get('Content-Type') ?? '') ||
          !expires
        )
          return
        const source = await readBody(response)
        if (source === undefined || deadline.aborted) return
        stylesheet = await rewriteStylesheet(source, response.url || url)
        await storePreviewResource('stylesheet', url, expires, stylesheet)
      }
      await Promise.all(stylesheet.imports.map((child) => visit(child, depth + 1)))
    } catch {
      // The iframe can load the original stylesheet.
    }
  }
  await Promise.all(stylesheets.map((url) => visit(url, 0)))
}

export async function restorePreviewStyles(css: string, stylesheets: string[]) {
  const original = { css, restored: false }
  if (!stylesheets.length) return original

  try {
    const roots = new Map(await Promise.all(stylesheets.map(async (url) => [url, await readStylesheet(url)] as const)))
    if (![...roots.values()].some(Boolean)) return original

    const origins = new Set(stylesheets.map((url) => new URL(url).origin))
    let count = 0
    let length = 0
    let restored = false
    async function restore(url: string, parents: string[]): Promise<string> {
      if (
        !URL.canParse(url) ||
        !allowedStylesheet(url, origins) ||
        parents.includes(url) ||
        parents.length > maxDepth ||
        count >= maxStylesheets
      )
        return url
      count++
      const stylesheet = roots.has(url) ? roots.get(url) : await readStylesheet(url)
      if (!stylesheet) return url
      const text = stylesheet.imports.length
        ? (await rewriteStylesheet(stylesheet.css, undefined, (child) => restore(child, [...parents, url]))).css
        : stylesheet.css
      const data = 'data:text/css;charset=utf-8,' + encodeURIComponent(text)
      if (length + data.length > maxEmbeddedLength) return url
      length += data.length
      restored = true
      return data
    }

    const result = await rewriteStylesheet(css, undefined, (url) => restore(url, []))
    return restored ? { css: result.css, restored } : original
  } catch {
    return original
  }
}
