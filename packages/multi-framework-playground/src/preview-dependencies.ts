import { ImportMapError } from './import-map'
import { bundledRuntimeAssets } from './runtime-presets'

export async function resolvePreviewImports(imports: Record<string, string>, base: string, signal: AbortSignal) {
  const presetURLs = new Set(Object.keys(bundledRuntimeAssets).map((asset) => new URL(asset, base).href))
  const presets = new Map<string, Promise<string>>()
  const resolve = (url: string) => {
    if (!presetURLs.has(url)) return url
    let module = presets.get(url)
    if (!module) {
      module = fetch(url, { signal }).then(async (response) => {
        if (!response.ok) throw new ImportMapError(`无法加载运行模块（${response.status}）：${url}`)
        return 'data:text/javascript;charset=utf-8,' + encodeURIComponent(await response.text())
      })
      presets.set(url, module)
    }
    return module
  }
  return Object.fromEntries(
    await Promise.all(Object.entries(imports).map(async ([name, url]) => [name, await resolve(url)])),
  )
}
