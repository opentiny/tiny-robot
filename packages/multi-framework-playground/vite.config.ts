import vue from '@vitejs/plugin-vue'
import { defineConfig, type ViteDevServer } from 'vite'
import { prepareRuntimes } from './scripts/prepare-assets.mjs'
import { bundledRuntimes, runtimeAssetManifest, runtimeModules, runtimeVersions } from './scripts/runtime-assets.mjs'
import { createStarterLinks } from './scripts/starter-projects.mjs'

export default defineConfig(async ({ isPreview, mode }) => {
  const entries = Object.fromEntries(
    Object.entries(runtimeAssetManifest).map(([asset, { entry }]) => [asset.slice(7, -3), entry]),
  )
  const assets = new Map(isPreview ? [] : await prepareRuntimes(entries))

  if (!isPreview && mode === 'docs') {
    const { componentPeers, docsEntries } = await import('../../docs/.vitepress/playground/assets.mjs')
    const external = [...Object.values(runtimeModules).flat(), ...Object.values(componentPeers)]
    for (const [path, source] of await prepareRuntimes(docsEntries, external)) assets.set(path, source)
  }

  return {
    base: './',
    define: {
      __PLAYGROUND_MODULE_PATHS__: JSON.stringify([...assets.keys()]),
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
        configureServer(server: ViteDevServer) {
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
