import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { previewPagePath } from '../dist/preview-page.js'
import {
  createPreviewPages,
  getPreviewPageId,
  previewPageMiddleware,
  writePreviewPages,
} from '../dist/build/preview-pages.js'

const pages = new Map([
  ['bubble/basic/', 'bubble/basic.vue'],
  ['model-selector-basic/', 'model-selector-basic'],
])

test('selects independent pages for Vue demos and framework-switchable examples', () => {
  assert.equal(previewPagePath('bubble/basic.vue'), 'bubble/basic/')
  assert.equal(previewPagePath('model-selector-basic'), 'model-selector-basic/')
  assert.equal(previewPagePath('../basic'), undefined)
  assert.equal(previewPagePath('assets/basic'), undefined)
  assert.equal(previewPagePath('angular-assets/basic'), undefined)
})

test('serves only registered pages under the development site base', () => {
  const id = (url) => getPreviewPageId(url, '/review/demos/', pages)
  assert.equal(id('/review/demos/bubble/basic/?framework=vue'), 'bubble/basic.vue')
  assert.equal(id('/review/demos/model-selector-basic/index.html?framework=angular'), 'model-selector-basic')
  assert.equal(id('/review/demos/missing/'), undefined)
  assert.equal(id('/unrelated/demos/bubble/basic/'), undefined)
})

test('forwards a preview page collision to the development server error handler', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'tiny-robot-preview-middleware-'))
  t.after(() => rmSync(root, { recursive: true }))
  writeFileSync(join(root, 'index.html'), '<html lang="zh"><head></head></html>')
  let middleware
  previewPageMiddleware(() => createPreviewPages(['button-basic', 'button-basic.vue'])).configureServer({
    config: { root, base: '/demos/' },
    middlewares: { use: (handler) => (middleware = handler) },
  })

  let reportedError
  await middleware({ url: '/demos/button-basic/', method: 'GET' }, {}, (error) => (reportedError = error))
  assert.match(reportedError?.message ?? '', /示例页面路径重复：button-basic、button-basic\.vue/)
})

test('nested static pages reuse the shared shell and resolve assets at the preview root', (t) => {
  const output = mkdtempSync(join(tmpdir(), 'tiny-robot-preview-pages-'))
  t.after(() => rmSync(output, { recursive: true }))
  const shell = '<html lang="zh-CN"><head><script type="module" src="./assets/index-123.js"></script></head></html>'
  writeFileSync(join(output, 'index.html'), shell)
  writePreviewPages(output, pages)

  const html = readFileSync(join(output, 'bubble/basic/index.html'), 'utf8')
  assert.match(html, /data-example="bubble\/basic\.vue"/)
  assert.ok(html.includes('<head><base href="../../">'))
  assert.match(html, /src="\.\/assets\/index-123\.js"/)
  const nestedUrl = 'https://preview.example.test/review/demos/bubble/basic/'
  assert.equal(
    new URL('./angular-assets/test.svg', new URL('../../', nestedUrl)).pathname,
    '/review/demos/angular-assets/test.svg',
  )
  assert.match(readFileSync(join(output, 'model-selector-basic/index.html'), 'utf8'), /<base href="\.\.\/">/)
  assert.equal(readFileSync(join(output, 'index.html'), 'utf8'), shell)
})
