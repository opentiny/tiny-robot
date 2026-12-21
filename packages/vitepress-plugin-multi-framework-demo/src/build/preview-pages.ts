import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'
import { previewPagePath } from '../preview-page.js'

type PreviewPage = { id: string; source: 'registry' | 'vue' }

export function createPreviewPages(registryIds: Iterable<string>, vueIds: Iterable<string>, onlyPage?: string) {
  const pages = new Map<string, PreviewPage>()
  for (const [source, ids] of [
    ['registry', registryIds],
    ['vue', vueIds],
  ] as const) {
    for (const id of ids) {
      const page = previewPagePath(id)
      if (!page || (onlyPage && onlyPage !== page)) continue
      const previous = pages.get(page)
      if (previous && (previous.id !== id || previous.source !== source)) {
        throw new Error(`示例页面路径重复：${previous.id}（${previous.source}）、${id}（${source}）`)
      }
      pages.set(page, { id, source })
    }
  }
  return pages
}

export function getPreviewPagePath(url: string, base: string) {
  const path = url.split(/[?#]/, 1)[0]
  if (!path.startsWith(base)) return
  const page = path.slice(base.length).replace(/index\.html$/, '')
  if (page.endsWith('/') && previewPagePath(page.slice(0, -1)) === page) return page
}

function pageHtml(shell: string, page: string, { id, source }: PreviewPage) {
  const base = '../'.repeat(page.split('/').length - 1)
  return shell
    .replace('<html ', `<html data-example="${id}" data-example-source="${source}" `)
    .replace('<head>', `<head><base href="${base}">`)
}

export function writePreviewPages(output: string, pages: ReadonlyMap<string, PreviewPage>) {
  const shell = readFileSync(join(output, 'index.html'), 'utf8')
  for (const [page, entry] of pages) {
    const path = join(output, page, 'index.html')
    if (existsSync(path)) throw new Error(`示例页面路径已被占用：${page}`)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, pageHtml(shell, page, entry))
  }
}

export function previewPageMiddleware(getPages: (page: string) => ReadonlyMap<string, PreviewPage>): Plugin {
  return {
    name: 'multi-framework-demo:preview-pages',
    configureServer(server) {
      const base = server.config.base
      const shell = readFileSync(join(server.config.root, 'index.html'), 'utf8')
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) return next()
        const page = getPreviewPagePath(req.url, base)
        if (!page) return next()
        try {
          const entry = getPages(page).get(page)
          if (!entry) return next()
          const html = await server.transformIndexHtml(base + 'index.html', shell, req.url)
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(req.method === 'HEAD' ? undefined : pageHtml(html, page, entry))
        } catch (error) {
          next(error)
        }
      })
    },
  }
}
