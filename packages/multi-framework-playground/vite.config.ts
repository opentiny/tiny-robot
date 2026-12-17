import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { prepareDependencies } from './scripts/prepare-dependencies.mjs'
import { prepareRuntimes } from './scripts/prepare-assets.mjs'
import { bundledRuntimes, runtimeAssetManifest, runtimeVersions } from './scripts/runtime-assets.mjs'
import { createStarterLinks } from './scripts/starter-projects.mjs'

export default defineConfig(async ({ isPreview, mode }) => {
  const entries = Object.fromEntries(
    Object.entries(runtimeAssetManifest).map(([asset, { entry }]) => [asset.slice(7, -3), entry]),
  )
  const [runtimeAssets, dependencies] = isPreview
    ? ([[], undefined] as const)
    : await Promise.all([prepareRuntimes(entries), prepareDependencies()])
  const assets = new Map<string, string>([...runtimeAssets, ...(dependencies?.assets ?? [])])

  return {
    base: './',
    define: {
      __PLAYGROUND_PREPARED_DEPENDENCIES__: JSON.stringify(dependencies?.manifest ?? {}),
      __PLAYGROUND_BUNDLED_RUNTIMES__: JSON.stringify(bundledRuntimes),
      __PLAYGROUND_RUNTIME_ASSETS__: JSON.stringify(
        Object.fromEntries(
          Object.entries(runtimeAssetManifest).map(([path, { framework, version }]) => [path, { framework, version }]),
        ),
      ),
      __PLAYGROUND_VUE_VERSION__: JSON.stringify(runtimeVersions.vue),
      __PLAYGROUND_STARTER_LINKS__: JSON.stringify(await createStarterLinks()),
      __PLAYGROUND_DOCS_BASE__: JSON.stringify(mode === 'docs' ? process.env.VITEPRESS_BASE || '/' : null),
    },
    plugins: [
      vue(),
      {
        name: 'playground-runtime-assets',
        configureServer(server) {
          server.middlewares.use((request, response, next) => {
            const path = request.url?.split('?')[0].slice(1) ?? ''
            const asset = assets.get(path)
            if (asset === undefined) return next()
            response.setHeader('Content-Type', 'text/javascript; charset=utf-8')
            response.end(asset)
          })
        },
        generateBundle() {
          for (const [fileName, source] of assets) this.emitFile({ type: 'asset', fileName, source })
        },
      },
    ],
    build: { target: 'es2022' },
    server: { host: '127.0.0.1', port: 4320, strictPort: true },
    preview: { host: '127.0.0.1', port: 4320, strictPort: true },
  }
})
