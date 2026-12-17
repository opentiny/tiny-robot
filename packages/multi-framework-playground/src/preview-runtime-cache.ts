const cacheName = 'tinyrobot-playground-runtime-v1'
const runtimePattern =
  /^https:\/\/cdn\.jsdelivr\.net\/npm\/@opentiny\/vue-runtime@3\/dist3\/tiny-vue-(?:pc|common|icon|locale)\.mjs$/
const maxAgeSeconds = 15 * 60
const maxCharacters = 8 * 1024 * 1024
const expiryHeader = 'x-tinyrobot-preview-runtime-expiry'

export function isCacheablePreviewRuntime(url: string) {
  return runtimePattern.test(url)
}

export function usesTinyVueRuntime(dependencies: readonly { url: string }[]) {
  return dependencies.some(
    ({ url }) =>
      isCacheablePreviewRuntime(url) || /^https:\/\/esm\.sh\/@opentiny\/tiny-robot(?:-chat)?@[^/?]+(?:\?|$)/.test(url),
  )
}

export async function readCachedPreviewRuntime(url: string) {
  if (!isCacheablePreviewRuntime(url)) return

  try {
    const cache = await caches.open(cacheName)
    const response = await cache.match(url)
    if (response && Number(response.headers.get(expiryHeader)) > Date.now()) return await response.text()
  } catch {
    // The sandbox can load the original module when browser storage is unavailable.
  }
}

export async function cachePreviewRuntime(url: string, source: string, cacheControl: string) {
  if (!isCacheablePreviewRuntime(url) || source.length > maxCharacters) return
  if (/\b(?:private|no-cache|no-store)\b/i.test(cacheControl)) return
  const maxAge = /(?:^|,)\s*max-age=(\d+)/i.exec(cacheControl)?.[1]
  if (!maxAge || Number(maxAge) === 0) return

  try {
    const cache = await caches.open(cacheName)
    const maxLifetime = Math.min(Number(maxAge), maxAgeSeconds) * 1000
    await cache.put(url, new Response(source, { headers: { [expiryHeader]: String(Date.now() + maxLifetime) } }))
  } catch {
    // Browser storage is an optional optimization.
  }
}
