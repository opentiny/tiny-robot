import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parse } from 'es-module-lexer/js'
import { portableModuleSource } from '../src/preview-module-source.ts'
import { previewResourceExpiry, storePreviewResource } from '../src/preview-resource-cache.ts'

test('缓存截止时间从收取响应头时计算，已过期资源不会写入缓存', async ({ mock }) => {
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-01-01T00:00:00Z') })
  const received = Date.now()
  const response = new Response(null, { headers: { 'Cache-Control': 'public, max-age=4', Age: '1' } })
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
