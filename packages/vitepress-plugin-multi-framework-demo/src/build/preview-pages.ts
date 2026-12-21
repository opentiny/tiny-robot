import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'
import { previewPagePath } from '../preview-page.js'

export function createPreviewPages(ids: Iterable<string>) {
  const pages = new Map<string, string>()
  for (const id of ids) {
    const page = previewPagePath(id)
    if (!page) continue
    const previous = pages.get(page)
    if (previous && previous !== id) throw new Error(`示例页面路径重复：${previous}、${id}`)
    pages.set(page, id)
  }
  return pages
}

export function getPreviewPageId(url: string, base: string, pages: ReadonlyMap<string, string>) {
  const path = url.split(/[?#]/, 1)[0]
  if (!path.startsWith(base)) return
  return pages.get(path.slice(base.length).replace(/index\.html$/, ''))
}

function pageHtml(shell: string, page: string, id: string) {
  const base = '../'.repeat(page.split('/').length - 1)
  return shell.replace('<html ', `<html data-example="${id}" `).replace('<head>', `<head><base href="${base}">`)
}

export function writePreviewPages(output: string, pages: ReadonlyMap<string, string>) {
  const shell = readFileSync(join(output, 'index.html'), 'utf8')
  for (const [page, id] of pages) {
    const path = join(output, page, 'index.html')
    if (existsSync(path)) throw new Error(`示例页面路径已被占用：${page}`)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, pageHtml(shell, page, id))
  }
}

export function previewPageMiddleware(getPages: () => ReadonlyMap<string, string>): Plugin {
  return {
    name: 'multi-framework-demo:preview-pages',
    configureServer(server) {
      const base = server.config.base
      const shell = readFileSync(join(server.config.root, 'index.html'), 'utf8')
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) return next()
        try {
          const id = getPreviewPageId(req.url, base, getPages())
          if (!id) return next()
          const html = await server.transformIndexHtml(base + 'index.html', shell, req.url)
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(req.method === 'HEAD' ? undefined : pageHtml(html, previewPagePath(id)!, id))
        } catch (error) {
          next(error)
        }
      })
    },
  }
}
