import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parse } from 'es-module-lexer/js'
import { portableModuleSource } from '../src/preview-module-source.ts'
import { previewResourceExpiry, storePreviewResource } from '../src/preview-resource-cache.ts'

test('缓存截止时间从收取响应头时计算，已过期资源不会写入缓存', async ({ mock }) => {
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-01-01T00:00:00Z') })
  const received = Date.now()
  const response = new Response(null, {
    headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=4', Age: '1' },
  })
  const expiry = previewResourceExpiry(response)
  assert.equal(expiry, received + 3000)
  mock.timers.setTime(received + 4000)
  assert.equal(
    storePreviewResource('module', 'https://modules.example/app.js', expiry, { source: 'export {}' }),
    undefined,
  )
})

test('可移植模块保留 import.meta.url 读取，含写入的模块沿用原地址', async () => {
  const url = 'https://modules.example/app.js'
  const source = 'export const label = new URL(import.meta.url).pathname'
  assert.match(
    await portableModuleSource(source, url, parse(source)[0]),
    /new URL\("https:\/\/modules.example\/app.js"\)/,
  )
  for (const write of ['import.meta.url ||= "fallback"', 'delete import.meta.url', '[import.meta.url] = ["new"]']) {
    assert.equal(await portableModuleSource(write, url, parse(write)[0]), undefined)
  }
})

test('Expires 按响应已在上游缓存中的时间扣减可复用时长', ({ mock }) => {
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-01-01T12:00:00Z') })
  const expiry = (age) =>
    previewResourceExpiry(
      new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          Date: 'Thu, 01 Jan 2026 11:00:00 GMT',
          Expires: 'Thu, 01 Jan 2026 12:30:00 GMT',
          Age: age,
        },
      }),
    )
  assert.equal(expiry('0'), Date.parse('2026-01-01T12:30:00Z'))
  assert.equal(expiry('4200'), Date.parse('2026-01-01T12:20:00Z'))
  assert.equal(expiry('7200'), undefined)
})

test('仅复用对沙箱公开且可核验缓存元数据的 HTTP 响应', ({ mock }) => {
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-01-01T12:00:00Z') })
  const expiry = (headers) => {
    const response = new Response(null, { headers: { 'Cache-Control': 'public, max-age=120', ...headers } })
    Object.defineProperty(response, 'type', { value: 'cors' })
    return previewResourceExpiry(response)
  }
  const exposed = { 'Access-Control-Expose-Headers': '*' }
  assert.equal(
    expiry({ ...exposed, 'Access-Control-Allow-Origin': '*', Vary: 'Accept-Encoding' }),
    Date.now() + 120_000,
  )
  assert.equal(expiry({ ...exposed, 'Access-Control-Allow-Origin': 'https://editor.example' }), undefined)
  assert.equal(expiry({ 'Access-Control-Allow-Origin': '*' }), undefined)
  assert.equal(expiry({ ...exposed, 'Access-Control-Allow-Origin': '*', Vary: 'Origin' }), undefined)
})
