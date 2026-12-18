const cacheName = 'tinyrobot-playground-resources-v2'
const maxResourceBytes = 8 * 1024 * 1024
const maxCacheBytes = 32 * 1024 * 1024
const maxEntries = 384
const maxLifetime = 24 * 60 * 60 * 1000
// Entries from earlier policies do not carry this deadline header and will be pruned.
const expiryHeader = 'x-tinyrobot-resource-expiry'
let writes: Promise<void> = Promise.resolve()

export type PreviewModule = {
  specifiers: string[]
  sourceMap?: string
  source?: string
}

function cacheKey(kind: 'module' | 'stylesheet', url: string) {
  // Cache Storage ignores fragments, while a module's identity includes them.
  if (kind === 'module' && !new URL(url).hash) return url
  return 'https://playground.invalid/' + kind + '-cache/' + encodeURIComponent(url)
}

export async function readCachedPreviewResource<T>(kind: 'module' | 'stylesheet', url: string): Promise<T | undefined> {
  try {
    const cache = await globalThis.caches?.open(cacheName)
    const response = await cache?.match(cacheKey(kind, url))
    if (response && Number(response.headers.get(expiryHeader)) > Date.now()) return await response.json()
  } catch {
    // Browser storage is optional.
  }
}

export function readCachedPreviewModule(url: string) {
  return readCachedPreviewResource<PreviewModule>('module', url)
}

export function storePreviewModule(
  url: string,
  info: PreviewModule,
  response: Response,
  expires: number,
  portableSource: () => Promise<string | undefined>,
) {
  const type = response.headers.get('Content-Type') ?? ''
  if (!/^(?:text|application)\/(?:x-)?(?:javascript|ecmascript)(?:;|$)/i.test(type)) return
  return portableSource().then((source) => storePreviewResource('module', url, expires, { ...info, source }))
}

export function previewResourceExpiry(response: Response) {
  const { headers } = response
  // The host and the opaque preview have different origins. Only reuse origin-independent responses.
  if (headers.get('Access-Control-Allow-Origin') !== '*') return
  if (response.type === 'cors') {
    const exposed =
      headers
        .get('Access-Control-Expose-Headers')
        ?.toLowerCase()
        .split(',')
        .map((name) => name.trim()) ?? []
    if (!exposed.includes('*') && ['age', 'date', 'vary'].some((name) => !headers.has(name) && !exposed.includes(name)))
      return
  }
  const cacheControl = headers.get('Cache-Control') ?? ''
  const vary =
    headers
      .get('Vary')
      ?.toLowerCase()
      .split(',')
      .map((name) => name.trim()) ?? []
  if (
    /\b(?:private|no-cache|no-store)\b/i.test(cacheControl) ||
    vary.some((name) => name && name !== 'accept-encoding')
  )
    return

  const now = Date.now()
  const maxAge = /(?:^|,)\s*max-age\s*=\s*"?(\d+)/i.exec(cacheControl)?.[1]
  const date = Date.parse(headers.get('Date') ?? '')
  const responseDate = Number.isFinite(date) ? date : now
  const age = Math.max(0, (Number(headers.get('Age')) || 0) * 1000, now - responseDate)
  const lifetime =
    maxAge === undefined ? Date.parse(headers.get('Expires') ?? '') - responseDate : Number(maxAge) * 1000
  const expires = now + lifetime - age
  if (expires > now) return Math.min(expires, now + maxLifetime)
}

export function storePreviewResource(kind: 'module' | 'stylesheet', url: string, expires: number, content: unknown) {
  const now = Date.now()
  if (expires <= now) return
  const body = JSON.stringify(content)
  if (body.length > maxResourceBytes) return
  const bytes = new Blob([body]).size
  if (bytes > maxResourceBytes) return

  writes = writes
    .then(async () => {
      if (expires <= Date.now()) return
      const cache = await globalThis.caches?.open(cacheName)
      if (!cache) return
      const keys = await cache.keys()
      const entries = await Promise.all(
        keys.map(async (key) => {
          const saved = await cache.match(key)
          return {
            key,
            expires: Number(saved?.headers.get(expiryHeader)),
            size: Number(saved?.headers.get('Content-Length')),
          }
        }),
      )
      let size = entries.reduce((total, entry) => total + entry.size, bytes)
      let count = entries.length + 1
      for (const entry of entries) {
        if (entry.expires > now && size <= maxCacheBytes && count <= maxEntries) continue
        if (await cache.delete(entry.key)) {
          size -= entry.size
          count--
        }
      }
      await cache.put(
        cacheKey(kind, url),
        new Response(body, {
          headers: {
            [expiryHeader]: String(expires),
            'Content-Length': String(bytes),
          },
        }),
      )
    })
    .catch(() => {
      // The iframe can still use the original URL.
    })
  return writes
}
