import { build } from 'esbuild-wasm'
import { previewResourceExpiry, readCachedPreviewResource, storePreviewResource } from './preview-resource-cache'

const maxStylesheets = 48
const maxDepth = 6
const maxStylesheetBytes = 2 * 1024 * 1024
const maxEmbeddedLength = 4 * 1024 * 1024
const defaultEncoding = 'utf-8'
type CachedStylesheet = { css: string; imports: string[]; encoding: string; inheritedEncoding?: string }

async function readStylesheet(url: string, inheritedEncoding: string) {
  const stylesheet = await readCachedPreviewResource<CachedStylesheet>('stylesheet', url)
  if (stylesheet?.encoding && (!stylesheet.inheritedEncoding || stylesheet.inheritedEncoding === inheritedEncoding)) {
    return stylesheet
  }
}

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

async function readBody(response: Response, inheritedEncoding: string) {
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
    const charset = /;\s*charset\s*=\s*(?:"([^"]+)"|([^;\s]+))/i.exec(header)
    const bom =
      body[0] === 0xef && body[1] === 0xbb && body[2] === 0xbf
        ? defaultEncoding
        : body[0] === 0xfe && body[1] === 0xff
          ? 'utf-16be'
          : body[0] === 0xff && body[1] === 0xfe
            ? 'utf-16le'
            : undefined
    const explicitEncoding = bom ?? charset?.[1] ?? charset?.[2]
    const declaration = /^@charset "([\x00-\x21\x23-\x7f]+)";/.exec(new TextDecoder().decode(body.subarray(0, 1024)))
    const declaredEncoding = !explicitEncoding && declaration ? new TextDecoder(declaration[1]).encoding : undefined
    const decoder = new TextDecoder(
      explicitEncoding ??
        (declaredEncoding?.startsWith('utf-16') ? defaultEncoding : declaredEncoding) ??
        inheritedEncoding,
    )
    return {
      source: decoder.decode(body),
      encoding: decoder.encoding,
      inheritedEncoding: explicitEncoding || declaredEncoding ? undefined : inheritedEncoding,
    }
  } finally {
    reader.releaseLock()
  }
}

export async function discoverPreviewStyles(stylesheets: string[], signal: AbortSignal) {
  const origins = new Set(stylesheets.map((url) => new URL(url).origin))
  const seen = new Set<string>()
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(12_000)])
  async function visit(url: string, depth: number, inheritedEncoding: string) {
    const key = JSON.stringify([url, inheritedEncoding])
    if (
      !URL.canParse(url) ||
      !allowedStylesheet(url, origins) ||
      seen.has(key) ||
      seen.size >= maxStylesheets ||
      depth > maxDepth ||
      deadline.aborted
    )
      return

    seen.add(key)
    try {
      let stylesheet = await readStylesheet(url, inheritedEncoding)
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
        const body = await readBody(response, inheritedEncoding)
        if (!body || deadline.aborted) return
        const { source, ...encoding } = body
        stylesheet = { ...(await rewriteStylesheet(source, response.url || url)), ...encoding }
        await storePreviewResource('stylesheet', url, expires, stylesheet)
      }
      await Promise.all(stylesheet.imports.map((child) => visit(child, depth + 1, stylesheet.encoding)))
    } catch {
      // The iframe can load the original stylesheet.
    }
  }
  await Promise.all(stylesheets.map((url) => visit(url, 0, defaultEncoding)))
}

// Resolve only manifest-listed workspace styles in the host. A failed iframe @import
// cannot tell us whether the unavailable resource was local or a third-party stylesheet.
export async function loadWorkspaceStyles(css: string, urls: string[], signal: AbortSignal) {
  const styles = new Map(
    await Promise.all(
      [...new Set(urls)].map(async (url) => {
        const response = await fetch(url, { signal, redirect: 'error' })
        if (!response.ok || !/^text\/css(?:;|$)/i.test(response.headers.get('Content-Type') ?? '')) {
          throw new Error(`无法加载预览样式（${response.status}）：${url}`)
        }
        const source = await rewriteStylesheet(await response.text(), url)
        return [url, 'data:text/css;charset=utf-8,' + encodeURIComponent(source.css)] as const
      }),
    ),
  )
  return (await rewriteStylesheet(css, undefined, async (url) => styles.get(url) ?? url)).css
}

export async function restorePreviewStyles(css: string, stylesheets: string[]) {
  const original = { css, restored: false }
  if (!stylesheets.length) return original

  try {
    const roots = new Map(
      await Promise.all(stylesheets.map(async (url) => [url, await readStylesheet(url, defaultEncoding)] as const)),
    )
    if (![...roots.values()].some(Boolean)) return original

    const origins = new Set(stylesheets.map((url) => new URL(url).origin))
    let count = 0
    let length = 0
    let restored = false
    async function restore(url: string, parents: string[], inheritedEncoding: string): Promise<string> {
      if (
        !URL.canParse(url) ||
        !allowedStylesheet(url, origins) ||
        parents.includes(url) ||
        parents.length > maxDepth ||
        count >= maxStylesheets
      )
        return url
      count++
      const stylesheet = parents.length ? await readStylesheet(url, inheritedEncoding) : roots.get(url)
      if (!stylesheet) return url

      let encodedChildren = true
      let text = stylesheet.css
      if (stylesheet.imports.length) {
        text = (
          await rewriteStylesheet(text, undefined, async (child) => {
            const restoredChild = await restore(child, [...parents, url], stylesheet.encoding)
            if (restoredChild === child && stylesheet.encoding !== defaultEncoding) encodedChildren = false
            return restoredChild
          })
        ).css
      }
      // A network child would inherit UTF-8 from the data URL instead of its original parent.
      if (!encodedChildren) return url
      const data = 'data:text/css;charset=utf-8,' + encodeURIComponent(text)
      if (length + data.length > maxEmbeddedLength) return url
      length += data.length
      return data
    }

    const result = await rewriteStylesheet(css, undefined, async (url) => {
      const data = await restore(url, [], defaultEncoding)
      if (data !== url) restored = true
      return data
    })
    return restored ? { css: result.css, restored } : original
  } catch {
    return original
  }
}
