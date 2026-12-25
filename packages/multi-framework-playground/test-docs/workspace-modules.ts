import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { BrowserContext } from '@playwright/test'
import { build } from 'esbuild'
import { tinyRobotImports } from '../scripts/dependency-presets.mjs'

const cdn = tinyRobotImports('latest')
const docsDirectory = fileURLToPath(new URL('../../../docs/', import.meta.url))

// Serve workspace implementations at the generated import-map URLs, without using a CDN.
export async function buildWorkspaceModules(
  modules: Readonly<Record<string, string>>,
  simulateCdn = process.env.PLAYGROUND_USE_WORKSPACE !== 'true',
) {
  if (!simulateCdn) return new Map<string, string>()
  const assets = new Map<string, string>(
    await Promise.all(
      Object.entries(modules).map(async ([name, exports]) => {
        const { outputFiles } = await build({
          stdin: { contents: `export { ${exports} } from '${name}'`, resolveDir: docsDirectory },
          bundle: true,
          external: ['vue'],
          format: 'esm',
          loader: { '.css': 'empty', '.jpg': 'dataurl' },
          target: 'es2022',
          minify: true,
          write: false,
        })
        return [cdn[name], outputFiles[0].text] as const
      }),
    ),
  )
  for (const [name, directory] of [
    ['@opentiny/tiny-robot', 'components'],
    ['@opentiny/tiny-robot-chat', 'chat'],
  ]) {
    if (!modules[name]) continue
    const css = await readFile(new URL(`../../${directory}/dist/style.css`, import.meta.url), 'utf8')
    assets.set(cdn[name + '/dist/style.css'], css)
  }
  return assets
}

export async function routeWorkspaceModules(context: BrowserContext, baseURL: string, modules: Map<string, string>) {
  const docsOrigin = new URL(baseURL).origin
  await context.route(
    (url) => url.origin !== docsOrigin,
    (route) => {
      const url = new URL(route.request().url())
      const module = modules.get(url.href)
      const headers = { 'Access-Control-Allow-Origin': '*' }
      if (module)
        return route.fulfill({
          headers,
          contentType: url.pathname.endsWith('.css') ? 'text/css' : 'text/javascript',
          body: module,
        })
      if (url.pathname.endsWith('.css')) return route.fulfill({ headers, contentType: 'text/css', body: '' })
      return route.abort('internetdisconnected')
    },
  )
}
