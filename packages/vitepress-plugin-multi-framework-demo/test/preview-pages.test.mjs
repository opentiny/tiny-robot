import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { previewPagePath } from '../dist/preview-page.js'
import {
  createPreviewPages,
  getPreviewPagePath,
  previewPageMiddleware,
  writePreviewPages,
} from '../dist/build/preview-pages.js'
import { collectVueDemos } from '../dist/build/vue-demos.js'

const pages = createPreviewPages(['model-selector-basic'], ['bubble/basic.vue'])

test('selects independent pages for Vue demos and framework-switchable examples', () => {
  assert.equal(previewPagePath('bubble/basic.vue'), 'bubble/basic/')
  assert.equal(previewPagePath('model-selector-basic'), 'model-selector-basic/')
  assert.equal(previewPagePath('../basic'), undefined)
  assert.equal(previewPagePath('assets/basic'), undefined)
  assert.equal(previewPagePath('angular-assets/basic'), undefined)
})

test('recognizes standalone page requests under the development site base', () => {
  const path = (url) => getPreviewPagePath(url, '/review/demos/')
  assert.equal(path('/review/demos/bubble/basic/?framework=vue'), 'bubble/basic/')
  assert.equal(path('/review/demos/model-selector-basic/index.html?framework=angular'), 'model-selector-basic/')
  assert.equal(path('/review/demos/index.html?example=bubble/basic.vue'), undefined)
  assert.equal(path('/review/demos/assets/preview.js'), undefined)
  assert.equal(path('/unrelated/demos/bubble/basic/'), undefined)
})

test('forwards a preview page collision to the development server error handler', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'tiny-robot-preview-middleware-'))
  t.after(() => rmSync(root, { recursive: true }))
  writeFileSync(join(root, 'index.html'), '<html lang="zh"><head></head></html>')
  let middleware
  const getPages = (page) => createPreviewPages(['button-basic'], ['button-basic.vue'], page)
  previewPageMiddleware(getPages).configureServer({
    config: { root, base: '/demos/' },
    middlewares: { use: (handler) => (middleware = handler) },
  })

  let reportedError
  await middleware({ url: '/demos/button-basic/', method: 'GET' }, {}, (error) => (reportedError = error))
  assert.match(reportedError?.message ?? '', /示例页面路径重复：button-basic（registry）、button-basic\.vue（vue）/)
})

test('keeps the query entry, assets and unrelated pages usable during a standalone page collision', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'tiny-robot-preview-middleware-'))
  t.after(() => rmSync(root, { recursive: true }))
  writeFileSync(join(root, 'index.html'), '<html lang="zh"><head></head></html>')
  let middleware
  const getPages = (page) => createPreviewPages(['button-basic', 'sender-basic'], ['button-basic.vue'], page)
  previewPageMiddleware(getPages).configureServer({
    config: { root, base: '/demos/' },
    middlewares: { use: (handler) => (middleware = handler) },
    transformIndexHtml: (_url, html) => html,
  })

  for (const url of ['/demos/index.html?example=sender-basic', '/demos/assets/preview.js']) {
    const calls = []
    await middleware({ url, method: 'GET' }, {}, (error) => calls.push(error))
    assert.deepEqual(calls, [undefined])
  }

  let html
  const response = { setHeader() {}, end: (value) => (html = value) }
  await middleware({ url: '/demos/sender-basic/', method: 'GET' }, response, assert.fail)
  assert.match(html, /data-example="sender-basic"/)
})

test('keeps the source of standalone pages and rejects overlaps between owners', () => {
  const pages = createPreviewPages(['button-basic.vue'], ['sender/basic.vue'])
  assert.deepEqual(pages.get('button-basic/'), { id: 'button-basic.vue', source: 'registry' })
  assert.deepEqual(pages.get('sender/basic/'), { id: 'sender/basic.vue', source: 'vue' })
  assert.throws(() => createPreviewPages(['button-basic.vue'], ['button-basic.vue']), /示例页面路径重复/)
})

test('skips the automatically registered tree when collecting existing Vue demos', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'tiny-robot-vue-demos-'))
  t.after(() => rmSync(root, { recursive: true }))
  for (const dir of ['bubble', 'multi-framework/button/basic', 'multi-framework-extra']) {
    mkdirSync(join(root, dir), { recursive: true })
    writeFileSync(join(root, dir, 'Demo.vue'), '<template><button>Demo</button></template>')
  }
  assert.deepEqual([...collectVueDemos(root, join(root, 'multi-framework')).keys()].sort(), [
    'bubble/Demo.vue',
    'multi-framework-extra/Demo.vue',
  ])
})

test('nested static pages reuse the shared shell and resolve assets at the preview root', (t) => {
  const output = mkdtempSync(join(tmpdir(), 'tiny-robot-preview-pages-'))
  t.after(() => rmSync(output, { recursive: true }))
  const shell = '<html lang="zh-CN"><head><script type="module" src="./assets/index-123.js"></script></head></html>'
  writeFileSync(join(output, 'index.html'), shell)
  writePreviewPages(output, pages)

  const html = readFileSync(join(output, 'bubble/basic/index.html'), 'utf8')
  assert.match(html, /data-example="bubble\/basic\.vue" data-example-source="vue"/)
  assert.ok(html.includes('<head><base href="../../">'))
  assert.match(html, /src="\.\/assets\/index-123\.js"/)
  const nestedUrl = 'https://preview.example.test/review/demos/bubble/basic/'
  assert.equal(
    new URL('./angular-assets/test.svg', new URL('../../', nestedUrl)).pathname,
    '/review/demos/angular-assets/test.svg',
  )
  const registered = readFileSync(join(output, 'model-selector-basic/index.html'), 'utf8')
  assert.match(registered, /data-example="model-selector-basic" data-example-source="registry"/)
  assert.match(registered, /<base href="\.\.\/">/)
  assert.equal(readFileSync(join(output, 'index.html'), 'utf8'), shell)
})
