const cacheName = 'tinyrobot-playground-modules-v1'
const maxModuleBytes = 8 * 1024 * 1024
const maxCacheBytes = 32 * 1024 * 1024
const maxEntries = 384
const maxLifetime = 24 * 60 * 60 * 1000
const expiryHeader = 'x-tinyrobot-module-expiry'
let writes: Promise<void> = Promise.resolve()

export type PreviewModule = {
  specifiers: string[]
  sourceMap?: string
  source?: string
}

function cacheKey(url: string) {
  // Cache Storage ignores fragments, while module identity and import.meta.url include them.
  return new URL(url).hash ? 'https://playground.invalid/module-cache/' + encodeURIComponent(url) : url
}

export async function readCachedPreviewResource<T>(key: string): Promise<T | undefined> {
  try {
    const cache = await globalThis.caches?.open(cacheName)
    const response = await cache?.match(key)
    if (response && Number(response.headers.get(expiryHeader)) > Date.now()) return await response.json()
  } catch {
    // Browser storage is optional.
  }
}

export function readCachedPreviewModule(url: string) {
  return readCachedPreviewResource<PreviewModule>(cacheKey(url))
}

export function storePreviewModule(
  url: string,
  info: PreviewModule,
  response: Response,
  portableSource: () => string | undefined,
) {
  const type = response.headers.get('Content-Type') ?? ''
  if (!/^(?:text|application)\/(?:x-)?(?:javascript|ecmascript)(?:;|$)/i.test(type)) return
  return storePreviewResource(cacheKey(url), response, () => ({ ...info, source: portableSource() }))
}

export function previewResourceExpiry(response: Response) {
  const cacheControl = response.headers.get('Cache-Control') ?? ''
  const vary =
    response.headers
      .get('Vary')
      ?.toLowerCase()
      .split(',')
      .map((name) => name.trim()) ?? []
  if (
    /\b(?:private|no-cache|no-store)\b/i.test(cacheControl) ||
    vary.some((name) => name !== 'origin' && name !== 'accept-encoding')
  )
    return

  const now = Date.now()
  const maxAge = /(?:^|,)\s*max-age\s*=\s*"?(\d+)/i.exec(cacheControl)?.[1]
  const age = Math.max(0, Number(response.headers.get('Age')) || 0)
  const expires =
    maxAge === undefined ? Date.parse(response.headers.get('Expires') ?? '') : now + (Number(maxAge) - age) * 1000
  if (expires > now) return Math.min(expires, now + maxLifetime)
}

export function storePreviewResource(key: string, response: Response, content: () => unknown) {
  const expires = previewResourceExpiry(response)
  if (!expires) return
  const now = Date.now()
  const body = JSON.stringify(content())
  if (body.length > maxModuleBytes) return
  const bytes = new Blob([body]).size
  if (bytes > maxModuleBytes) return

  writes = writes
    .then(async () => {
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
        key,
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
