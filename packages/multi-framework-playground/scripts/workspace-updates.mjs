import { createHash } from 'node:crypto'
import { watch } from 'node:fs'
import { buildWorkspace, prepareComponentAssets, root } from './workspace-assets.mjs'

function assetVersions(assets) {
  return Object.fromEntries(
    Array.from(assets, ([name, source]) => [name, createHash('sha256').update(source).digest('hex').slice(0, 16)]),
  )
}

/** @returns {import('vite').Plugin} */
export function workspaceUpdates({ docs, initialAssets = undefined }) {
  return {
    name: 'playground-workspace-updates',
    apply: 'serve',
    async configureServer(server) {
      const base = server.config.base + (docs ? 'demo-playground/' : '')
      let assets = initialAssets ?? new Map(await prepareComponentAssets(true))
      let versions = assetVersions(assets)
      server.middlewares.use((request, response, next) => {
        const path = request.url.split('?')[0]
        if (!path.startsWith(base)) return next()
        const file = path.slice(base.length)
        if (file === 'workspace-updates') {
          response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
          response.end(JSON.stringify(versions))
          return
        }
        if (!assets.has(file)) return next()
        response.setHeader('ETag', `"${versions[file]}"`)
        response.setHeader('Cache-Control', 'no-store')
        response.setHeader('Content-Type', file.endsWith('.css') ? 'text/css' : 'text/javascript; charset=utf-8')
        response.end(assets.get(file))
      })

      const pending = new Set()
      let timer
      let retry = []
      let busy = false
      let closed = false
      async function rebuild() {
        if (busy || closed || !pending.size) return
        busy = true
        const packages = [...new Set([...retry, ...pending])]
        pending.clear()
        try {
          await buildWorkspace(packages)
          assets = new Map(await prepareComponentAssets(true))
          versions = assetVersions(assets)
          retry = []
          server.config.logger.info('[playground] updated ' + packages.join(', '))
        } catch (error) {
          // pnpm can stop before building dependents. Retry the entire batch on the next edit.
          retry = packages
          server.config.logger.error('[playground] ' + error.message + (error.stdout ?? ''))
        } finally {
          busy = false
          if (pending.size) void rebuild()
        }
      }

      const names = ['components', 'kit', 'chat', 'styles', 'core', 'svgs', 'react', 'angular']
      const watchers = names.map((name) => {
        const dir = root + 'packages/' + name + (name === 'svgs' ? '/src/assets' : '/src')
        return watch(dir, { recursive: true }, () => {
          pending.add(name)
          // The Vue distribution also embeds the shared component styles.
          if (name === 'styles') pending.add('components')
          clearTimeout(timer)
          timer = setTimeout(rebuild, 250)
        })
      })
      server.httpServer?.once('close', () => {
        closed = true
        clearTimeout(timer)
        for (const watcher of watchers) watcher.close()
      })
    },
  }
}
