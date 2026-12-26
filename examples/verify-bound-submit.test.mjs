import { test } from 'node:test'
import assert from 'node:assert/strict'
const app = process.env.APP || 'js'
const helper = app === 'vue' ? 'src/bound-submit.ts' : 'src/chat/bound-submit.ts'
const { submitToBoundConversation, createSubmitFeedback } = await import(
  new URL('./tr-chat-app-' + app + '/' + helper, import.meta.url)
)
function fixture(stage, back = false) {
  let aborted = 0,
    sent = 0
  const a = { id: 'a', requestState: 'processing' },
    b = { id: 'b', requestState: 'processing' }
  const revision = { value: 0 },
    active = { value: a }
  const switchAway = () => {
    active.value = b
    revision.value++
    if (back) {
      active.value = a
      revision.value++
    }
  }
  const runtime = {
    activeConversation: active,
    conversationNavigationRevision: revision,
    actions: {
      abort: async () => {
        aborted++
        if (stage === 'abort') switchAway()
      },
      createConversation: () => {
        active.value = { id: 'new', requestState: 'idle' }
        revision.value++
      },
    },
  }
  const chat = {
    runtime,
    send: async () => {
      sent++
      return true
    },
    focusInput() {},
  }
  const options = {
    getRuntime: () => runtime,
    getChatElement: () => chat,
    openPanel: async () => {
      if (stage === 'panel') switchAway()
    },
    waitForElement: async () => chat,
    ready: async () => {
      if (stage === 'ready') switchAway()
    },
    beforeSend: () => {},
    text: 'synthetic',
  }
  return {
    options,
    get counts() {
      return { aborted, sent }
    },
  }
}
for (const stage of ['panel', 'ready', 'abort'])
  for (const back of [false, true])
    test(stage + ' switch' + (back ? ' back' : ''), async () => {
      const f = fixture(stage, back)
      await assert.rejects(submitToBoundConversation(f.options))
      assert.deepEqual(f.counts, { aborted: stage === 'abort' ? 1 : 0, sent: 0 })
    })
test('unchanged target', async () => {
  const f = fixture('')
  await submitToBoundConversation(f.options)
  assert.deepEqual(f.counts, { aborted: 1, sent: 1 })
})
test('runtime replacement during ready', async () => {
  const f = fixture('')
  const replacement = fixture('').options.getRuntime()
  f.options.ready = async () => {
    f.options.getRuntime = () => replacement
  }
  await assert.rejects(submitToBoundConversation(f.options))
  assert.deepEqual(f.counts, { aborted: 0, sent: 0 })
})
test('element replacement during wait', async () => {
  const f = fixture('')
  f.options.waitForElement = async () => {
    const replacement = { ...f.options.getChatElement() }
    f.options.getChatElement = () => replacement
    return replacement
  }
  await assert.rejects(submitToBoundConversation(f.options))
  assert.deepEqual(f.counts, { aborted: 0, sent: 0 })
})
test('disposed during wait', async () => {
  const f = fixture('')
  f.options.ready = async () => {
    f.options.isDisposed = () => true
  }
  await assert.rejects(submitToBoundConversation(f.options))
  assert.deepEqual(f.counts, { aborted: 0, sent: 0 })
})
test('explicit new conversation strategy', async () => {
  const f = fixture('')
  f.options.busyStrategy = 'new-conversation'
  await submitToBoundConversation(f.options)
  assert.deepEqual(f.counts, { aborted: 0, sent: 1 })
})
test('session history is local to the current runtime, even if conversation ids coincide', async () => {
  const name = app === 'vue' ? 'src/session-storage.ts' : 'src/chat/session-storage.ts'
  const { createSessionStorage } = await import(new URL('./tr-chat-app-' + app + '/' + name, import.meta.url))
  const a = createSessionStorage()
  const b = createSessionStorage()
  a.saveConversation({ id: 'same-id', title: 'old account' })
  a.saveMessages('same-id', [{ role: 'user', content: 'synthetic old account context' }])
  assert.equal(a.loadMessages('same-id').length, 1)
  assert.deepEqual(b.loadConversations(), [])
  assert.deepEqual(b.loadMessages('same-id'), [])
  a.deleteConversation('same-id')
  assert.deepEqual(a.loadConversations(), [])
})

test('superseded submissions cannot publish or replace visible feedback', (t) => {
  const alerts = new Set()
  const original = globalThis.document
  t.after(() => {
    if (original === undefined) delete globalThis.document
    else globalThis.document = original
  })
  globalThis.document = {
    body: { append: (element) => alerts.add(element) },
    createElement: () => {
      const element = { style: {}, setAttribute() {}, remove: () => alerts.delete(element) }
      return element
    },
  }
  const feedback = createSubmitFeedback()
  const older = feedback.clear()
  const newer = feedback.clear()
  feedback.show(older)
  assert.equal(alerts.size, 0, 'older failure must not appear after a new submission starts')
  feedback.show(newer)
  assert.equal(alerts.size, 1)
  const current = [...alerts][0]
  feedback.show(older)
  assert.deepEqual([...alerts], [current], 'older failure must not replace the latest one')
  feedback.clear()
  feedback.show(newer)
  assert.equal(alerts.size, 0, 'destroying or starting another submission invalidates pending feedback')
})

test('cold-mounted chat uses the host-owned runtime before opening', async () => {
  const f = fixture('')
  const chat = f.options.getChatElement()
  f.options.getChatElement = () => null
  f.options.openPanel = async () => {
    f.options.getChatElement = () => chat
  }
  await submitToBoundConversation(f.options)
  assert.deepEqual(f.counts, { aborted: 1, sent: 1 })
})

test('cold-mounted chat without a host runtime cannot open or send', async () => {
  const f = fixture('')
  let opened = 0
  f.options.getRuntime = () => undefined
  f.options.getChatElement = () => null
  f.options.openPanel = async () => {
    opened++
  }
  await assert.rejects(submitToBoundConversation(f.options), /对话未就绪/)
  assert.equal(opened, 0)
  assert.deepEqual(f.counts, { aborted: 0, sent: 0 })
})

test('custom runtime without a valid navigation revision fails with an integration diagnostic before any side effect', async () => {
  for (const navigationRevision of [undefined, { value: undefined }, { value: NaN }]) {
    const f = fixture('')
    f.options.getRuntime().conversationNavigationRevision = navigationRevision
    let opened = 0
    f.options.openPanel = async () => {
      opened++
    }
    await assert.rejects(submitToBoundConversation(f.options), /conversationNavigationRevision/)
    assert.equal(opened, 0)
    assert.deepEqual(f.counts, { aborted: 0, sent: 0 })
  }
})

test('current integration failure has a specific alert without exposing arbitrary provider errors', async (t) => {
  const alerts = new Set()
  const original = globalThis.document
  t.after(() => {
    if (original === undefined) delete globalThis.document
    else globalThis.document = original
  })
  globalThis.document = {
    body: { append: (element) => alerts.add(element) },
    createElement: () => {
      const element = { style: {}, setAttribute() {}, remove: () => alerts.delete(element) }
      return element
    },
  }
  const f = fixture('')
  delete f.options.getRuntime().conversationNavigationRevision
  const feedback = createSubmitFeedback()
  const attempt = feedback.clear()
  await assert.rejects(submitToBoundConversation(f.options), (error) => {
    feedback.show(attempt, error)
    return true
  })
  assert.match([...alerts][0].textContent, /conversationNavigationRevision/)
  feedback.show(feedback.clear(), new Error('synthetic secret'))
  assert.doesNotMatch([...alerts][0].textContent, /synthetic secret/)
})
