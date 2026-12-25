import { ImportMapError } from './import-map'
import type { compileExample } from './compile'
import { bundledModuleURLs } from './runtime-presets'

export async function resolvePreviewImports(
  output: Awaited<ReturnType<typeof compileExample>>,
  base: string,
  load: (url: string) => Promise<Response>,
) {
  const { imports } = output
  const presetURLs = bundledModuleURLs(base)
  const embedded = new Map<string, Promise<string>>()
  const dataURL = (source: string) => 'data:text/javascript;charset=utf-8,' + encodeURIComponent(source)

  function resolve(url: string) {
    if (!presetURLs.has(url) || url.endsWith('.css')) return url
    let module = embedded.get(url)
    if (!module) {
      module = load(url).then(async (response) => {
        if (!response.ok) throw new ImportMapError(`无法加载运行模块（${response.status}）：${url}`)
        return dataURL(await response.text())
      })
      embedded.set(url, module)
    }
    return module
  }

  const resolved = Object.fromEntries(
    await Promise.all(Object.entries(imports).map(async ([name, url]) => [name, await resolve(url)] as const)),
  )
  return resolved
}
