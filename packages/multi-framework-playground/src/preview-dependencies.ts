import { ImportMapError } from './import-map'
import type { compileExample } from './compile'
import { preparePreviewDependencies } from './prepared-dependencies'
import { bundledRuntimeAssets } from './runtime-presets'

export async function resolvePreviewImports(
  output: Awaited<ReturnType<typeof compileExample>>,
  base: string,
  signal: AbortSignal,
) {
  const { imports } = output
  const { js, embedded: prepared, active, preparedURLs } = await preparePreviewDependencies(output, base, signal)
  const dependencies = active.filter(({ url }) => !preparedURLs.has(url))
  const presetURLs = new Set(Object.keys(bundledRuntimeAssets).map((asset) => new URL(asset, base).href))
  const embedded = new Map<string, Promise<string>>()
  const dataURL = (source: string) => 'data:text/javascript;charset=utf-8,' + encodeURIComponent(source)

  function resolve(url: string) {
    if (!presetURLs.has(url)) return url
    let module = embedded.get(url)
    if (!module) {
      module = fetch(url, { signal }).then(async (response) => {
        if (!response.ok) throw new ImportMapError(`无法加载运行模块（${response.status}）：${url}`)
        return dataURL(await response.text())
      })
      embedded.set(url, module)
    }
    return module
  }

  const resolved = Object.fromEntries(
    await Promise.all(
      Object.entries(imports).map(async ([name, url]) => [name, prepared[name] ?? (await resolve(url))] as const),
    ),
  )
  return { js, imports: { ...resolved, ...prepared }, dependencies, preparedURLs }
}
