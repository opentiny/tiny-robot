import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { normalizePath, type Plugin } from 'vite'

export function collectVueDemos(root: string, automaticExamplesDir?: string) {
  const demos = new Map<string, string>()
  const automaticPrefix = automaticExamplesDir && normalizePath(automaticExamplesDir) + '/'
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.vue')) continue
    const file = join(entry.parentPath, entry.name)
    const source = normalizePath(file)
    if (automaticPrefix && source.startsWith(automaticPrefix)) continue
    const id = normalizePath(relative(root, file))
    if (id.split('/').some((segment) => segment.startsWith('.') || segment === 'node_modules')) continue
    demos.set(id, source)
  }
  return demos
}

export function vueDemoRegistry(getDemos: () => ReadonlyMap<string, string>, root?: string): Plugin {
  const name = '@multi-framework-demo/vue-demos'
  const id = '\0' + name

  return {
    name: 'multi-framework-demo:vue-demos',
    resolveId(source) {
      if (source === name) return id
    },
    load(source) {
      if (source !== id) return
      const entries = [...getDemos()].map(
        ([key, file]) => `  ${JSON.stringify(key)}: () => import(${JSON.stringify(file)}).then(m => m.default),`,
      )
      return `export const vueDemos = {\n${entries.join('\n')}\n}\n`
    },
    configureServer(server) {
      if (!root) return
      server.watcher.add(root)
      const prefix = normalizePath(root) + '/'
      const refresh = (file: string) => {
        if (!normalizePath(file).startsWith(prefix) || !file.endsWith('.vue')) return
        const module = server.moduleGraph.getModuleById(id)
        if (module) server.moduleGraph.invalidateModule(module)
        server.ws.send({ type: 'full-reload', path: '*' })
      }
      server.watcher.on('add', refresh).on('unlink', refresh)
      server.httpServer?.once('close', () => {
        server.watcher.off('add', refresh).off('unlink', refresh)
      })
    },
  }
}
