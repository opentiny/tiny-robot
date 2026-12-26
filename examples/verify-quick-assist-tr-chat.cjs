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
  await new Promise((r, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', r)
  })
  let context
  try {
    const url = 'http://127.0.0.1:' + server.address().port
    context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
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
      localStorage.setItem(
        'tiny-robot-ai-conversations',
        JSON.stringify([
          { id: 'old-mixed', title: '旧混合历史', messages: [{ role: 'user', content: 'old-history-sentinel' }] },
        ]),
      )
      const original = window.setTimeout
      window.setTimeout = function (fn, ms, ...args) {
        return original.call(this, fn, ms === 24 || ms === 26 ? 180 : ms, ...args)
      }
    })
    await page.goto(url + (framework === 'vue' ? '/' : '/workspace'))
    const first = page.locator('p').filter({ hasText: '竞价计费' }).first()
    const second = page.locator('p').filter({ hasText: '最小权限原则' }).first()
    await first.waitFor()
    await page.waitForFunction(() => customElements.get('tr-chat') && document.querySelector('tr-chat')?.runtime)
    if (
      await page.evaluate(() =>
        document.querySelector('tr-chat').runtime.conversations.value.some((c) => c.id === 'old-mixed'),
      )
    )
      throw new Error('old mixed history imported')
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
      await pop.locator('textarea').fill('请分析选中文本 sk-demo-test-redact')
      await pop.locator('textarea').press('Enter')
    }
    await select(first)
    await page.waitForFunction(() => {
      const c = document.querySelector('tr-chat')?.runtime?.activeConversation?.value
      return (
        c?.requestState === 'processing' &&
        c.messages.some((m) => m.role === 'assistant' && typeof m.content === 'string' && m.content.includes('计费'))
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
      assistants[0].content.includes('计费') &&
      users.every((m) => !m.content.includes('tenant-demo-4812') && !m.content.includes('sk-demo-test-redact')) &&
      !(await page.locator('body').innerText()).includes('sk-demo-test-redact')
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
    // Seed a second empty conversation, then force A -> B -> A during
    // the actual runtime's awaited abort. A stale QuickAssist submit must
    // not append its prompt to either conversation.
    await page.evaluate(async () => {
      const runtime = document.querySelector('tr-chat').runtime
      const a = runtime.activeConversation.value.id
      await runtime.actions.createConversation({ title: '隔离目标' })
      const b = runtime.activeConversation.value.id
      await runtime.actions.switchConversation(a)
      window.__qaRace = { a, b }
    })
    await select(first)
    await page.waitForFunction(
      () => document.querySelector('tr-chat').runtime.activeConversation.value?.requestState === 'processing',
    )
    await page.evaluate(() => {
      const runtime = document.querySelector('tr-chat').runtime
      const original = runtime.actions.abort
      window.__qaRace.originalAbort = original
      const { a, b } = window.__qaRace
      runtime.actions.abort = async () => {
        await original()
        await runtime.actions.switchConversation(b)
        await runtime.actions.switchConversation(a)
        window.__qaRace.switched = true
      }
    })
    await select(second)
    await page.waitForFunction(() => window.__qaRace.switched)
    // QuickAssist displays adapter error and keeps input available for retry.
    await page
      .getByText('对话目标已变化或发送未成功，请在当前会话重新提交。', { exact: false })
      .first()
      .waitFor({ timeout: 10000 })
    const race = await page.evaluate(async () => {
      const runtime = document.querySelector('tr-chat').runtime
      const { a, b } = window.__qaRace
      const aMessages = runtime.activeConversation.value.messages.length
      await runtime.actions.switchConversation(b)
      const bMessages = runtime.activeConversation.value.messages.length
      return { aMessages, bMessages }
    })
    if (race.aMessages !== 6 || race.bMessages !== 0 || external !== 0 || errors !== 0) {
      throw new Error('conversation navigation race sent to unexpected target')
    }
    console.log(JSON.stringify({ framework, navigationRace: 'passed', ...race }))
    // B starts a new turn; suspend the next B submission at its actual awaited abort.
    // Complete a newer submission in A before the stale B submission resumes.
    await page.evaluate(() => {
      const runtime = document.querySelector('tr-chat').runtime
      runtime.actions.abort = window.__qaRace.originalAbort
    })
    await select(first)
    await page.waitForFunction(() => {
      const c = document.querySelector('tr-chat').runtime.activeConversation.value
      return c?.requestState === 'processing' && c.messages.length === 2
    })
    await page.evaluate(() => {
      const runtime = document.querySelector('tr-chat').runtime
      const original = runtime.actions.abort
      window.__qaFeedbackRace = {}
      runtime.actions.abort = async () => {
        await original()
        await new Promise((resolve) => {
          window.__qaFeedbackRace.release = resolve
        })
        window.__qaFeedbackRace.resumed = true
      }
    })
    await select(second)
    await page.waitForFunction(() => typeof window.__qaFeedbackRace.release === 'function')
    await page.evaluate(async () => {
      const runtime = document.querySelector('tr-chat').runtime
      await runtime.actions.switchConversation(window.__qaRace.a)
      runtime.actions.abort = window.__qaRace.originalAbort
    })
    await select(first)
    await page.waitForFunction(
      () => {
        const c = document.querySelector('tr-chat').runtime.activeConversation.value
        return c?.id === window.__qaRace.a && c.requestState === 'completed' && c.messages.length === 8
      },
      {},
      { timeout: 30000 },
    )
    await page.evaluate(() => window.__qaFeedbackRace.release())
    await page.waitForFunction(() => window.__qaFeedbackRace.resumed)
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    if (
      await page.getByRole('alert').filter({ hasText: '对话目标已变化或发送未成功，请在当前会话重新提交。' }).count()
    ) {
      throw new Error('superseded submission displayed stale failure feedback')
    }
    const feedbackRace = await page.evaluate(async () => {
      const runtime = document.querySelector('tr-chat').runtime
      const aMessages = runtime.activeConversation.value.messages.length
      await runtime.actions.switchConversation(window.__qaRace.b)
      return { aMessages, bMessages: runtime.activeConversation.value.messages.length }
    })
    if (feedbackRace.aMessages !== 8 || feedbackRace.bMessages !== 2 || external !== 0 || errors !== 0) {
      throw new Error('superseded submission mutated the wrong conversation')
    }
    console.log(JSON.stringify({ framework, feedbackRace: 'passed', ...feedbackRace }))
  } finally {
    try {
      await context?.close()
    } finally {
      await new Promise((r) => server.close(r))
    }
  }
}
;(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.QA_CHROME_PATH || undefined })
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
