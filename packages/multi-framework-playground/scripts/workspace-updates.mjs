import { watch } from 'node:fs'
import { buildWorkspace, prepareComponentAssets, root } from './workspace-assets.mjs'

/** @returns {import('vite').Plugin} */
export function workspaceUpdates({ docs }) {
  return {
    name: 'playground-workspace-updates',
    apply: 'serve',
    configureServer(server) {
      const base = server.config.base + (docs ? 'demo-playground/' : '')
      const clients = new Set()
      let assets = new Map()
      server.middlewares.use((request, response, next) => {
        const path = request.url.split('?')[0]
        if (!path.startsWith(base)) return next()
        const file = path.slice(base.length)
        if (file === 'workspace-updates') {
          response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
          response.write(': connected\n\n')
          clients.add(response)
          response.on('close', () => clients.delete(response))
          return
        }
        if (!assets.has(file)) return next()
        response.setHeader('Cache-Control', 'no-store')
        response.setHeader('Content-Type', file.endsWith('.css') ? 'text/css' : 'text/javascript; charset=utf-8')
        response.end(assets.get(file))
      })

      const pending = new Set()
      let timer
      let busy = false
      let closed = false
      async function rebuild() {
        if (busy || closed || !pending.size) return
        busy = true
        const packages = [...pending]
        pending.clear()
        try {
          await buildWorkspace(packages)
          const next = new Map(await prepareComponentAssets(true))
          const changed = [...next.keys()].filter((path) => next.get(path) !== assets.get(path))
          assets = next
          if (changed.length) {
            for (const client of clients) client.write(`data: ${JSON.stringify(changed)}\n\n`)
          }
          server.config.logger.info('[playground] updated ' + packages.join(', '))
        } catch (error) {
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
        for (const client of clients) client.end()
      })
    },
  }
}
