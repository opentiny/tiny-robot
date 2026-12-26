// Run after building the four examples with empty VITE_* model settings.
const { chromium } = require(process.env.PW || '../packages/test/node_modules/@playwright/test')
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const base = process.argv[2] || path.join(__dirname, '..')
const apps = process.argv.length > 3 ? process.argv.slice(3) : ['js', 'react', 'angular', 'vue']
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
}
async function run(browser, framework) {
  const root = path.join(base, 'examples', 'tr-chat-app-' + framework, 'dist', framework === 'angular' ? 'browser' : '')
  const server = http.createServer((req, res) => {
    const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://localhost').pathname))
    const f =
      p.startsWith(root + path.sep) && fs.existsSync(p) && fs.statSync(p).isFile() ? p : path.join(root, 'index.html')
    res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream')
    fs.createReadStream(f).pipe(res)
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const url = 'http://127.0.0.1:' + server.address().port
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
  let external = 0
  let errors = 0
  await context.route('**/*', (route) =>
    route
      .request()
      .url()
      .startsWith(url + '/')
      ? route.continue()
      : (external++, route.abort()),
  )
  const page = await context.newPage()
  page.on('pageerror', () => errors++)
  // Test-only stabilization for the local providers’ 24/26 ms chunks.
  // Assertions require a nonempty first partial reply and an aborted first turn.
  await page.addInitScript(() => {
    const original = window.setTimeout
    window.setTimeout = function (fn, ms, ...args) {
      return original.call(this, fn, ms === 24 || ms === 26 ? 180 : ms, ...args)
    }
  })
  try {
    await page.goto(url + (framework === 'vue' ? '/' : '/workspace'))
    const first = page.locator('p').filter({ hasText: '竞价计费' }).first()
    const second = page.locator('p').filter({ hasText: '最小权限原则' }).first()
    await first.waitFor()
    await page.waitForFunction(() => customElements.get('tr-chat') && document.querySelector('tr-chat'))
    if (framework === 'vue') await page.getByRole('button', { name: '收起 AI 助手', exact: true }).click()
    async function select(locator) {
      await locator.scrollIntoViewIfNeeded()
      await locator.evaluate((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        const sel = window.getSelection()
        sel.removeAllRanges()
        sel.addRange(range)
        document.dispatchEvent(new Event('selectionchange'))
      })
      await page.getByRole('button', { name: '智能帮助', exact: true }).click()
      const pop = page.locator('.tr-quick-assist__popover')
      await pop.locator('textarea').fill('请分析选中文本')
      await pop.locator('textarea').press('Enter')
    }
    await select(first)
    await page.waitForFunction(() => {
      const c = document.querySelector('tr-chat')?.runtime?.activeConversation?.value
      return (
        c?.requestState === 'processing' &&
        c.messages.some((m) => m.role === 'assistant' && typeof m.content === 'string' && m.content.length > 0)
      )
    })
    const started = Date.now()
    await select(second)
    const state = await page.evaluate(
      () => document.querySelector('tr-chat')?.runtime?.activeConversation?.value?.requestState,
    )
    await page.waitForFunction(
      () => document.querySelector('tr-chat')?.runtime?.activeConversation?.value?.requestState === 'completed',
      {},
      { timeout: 30000 },
    )

    const snapshot = await page.evaluate(() => {
      const c = document.querySelector('tr-chat')?.runtime?.activeConversation?.value
      return {
        state: c?.requestState,
        messages: JSON.stringify(c?.messages ?? c?.messageManager?.messages ?? []),
      }
    })
    const messages = JSON.parse(snapshot.messages)
    const users = messages.filter((m) => m.role === 'user')
    const assistants = messages.filter((m) => m.role === 'assistant')
    const turns = messages.map((m) => m.metadata?.chat_action_metadata?.turnState)
    const ok =
      external === 0 &&
      errors === 0 &&
      snapshot.state === 'completed' &&
      users.length === 2 &&
      assistants.length === 2 &&
      turns.join(',') === 'aborted,aborted,completed,completed' &&
      users[0].content.includes('竞价') &&
      users[1].content.includes('最小权限') &&
      assistants[1].content.includes('最小权限') &&
      users.every((m) => !m.content.includes('tenant-demo-4812'))
    console.log(
      JSON.stringify({
        framework,
        ok,
        state,
        elapsed: Date.now() - started,
        external,
        errors,
        turns,
        users: users.length,
        assistants: assistants.length,
      }),
    )
    if (!ok) throw new Error('offline/errors/content assertion failed')
  } finally {
    await context.close()
    await new Promise((r) => server.close(r))
  }
}
;(async () => {
  const browser = await chromium.launch({ headless: true })
  let failed = false
  try {
    for (const f of apps) {
      try {
        await run(browser, f)
      } catch (e) {
        console.error(f, String(e))
        failed = true
      }
    }
  } finally {
    await browser.close()
  }
  if (failed) process.exitCode = 1
})()
