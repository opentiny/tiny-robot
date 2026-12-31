import { expect, test } from '@playwright/test'

type GlobalTestHandles = {
  qa?: ReturnType<Window['localeFixture']['create']>
  stopEn?: () => void
  stopZh?: () => void
  stopDoc?: () => void
  providerSignal?: AbortSignal
  resolveSuggestions?: (items: Array<{ id: string; label: string; prompt: string }>) => void
  providerStarted?: Promise<void>
}

for (const entry of ['esm', 'umd'] as const) {
  test.describe(`Vanilla locale & QuickAssist i18n (${entry})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/vanilla-locale/index.html?entry=${entry}`)
      await page.waitForFunction(() => !!window.localeFixture)
    })

    test('defaults to zh-CN with zero lang/dir attributes, zero html observers, and zero-side-effect UMD locale script', async ({
      page,
    }) => {
      const host = page.locator('[data-tr-quick-assist]')
      const trigger = host.getByRole('button')

      const observers = await page.evaluate(() => {
        const state = (window as unknown as { __qaTest?: GlobalTestHandles }).__qaTest ?? {}
        ;(window as unknown as { __qaTest?: GlobalTestHandles }).__qaTest = state
        state.qa = window.localeFixture.create()
        state.qa.activate({ anchor: document.getElementById('anchor-a')!, text: 'hello', open: 'trigger' })
        return window.localeFixture.htmlLangObservers()
      })

      expect(observers).toBe(0)
      await expect(trigger).toHaveText('智能帮助')
      await expect(trigger).toHaveAttribute('aria-label', '智能帮助')
      await expect(host).not.toHaveAttribute('lang')
      await expect(host).not.toHaveAttribute('dir')

      // Loading en-US.global.js mounts frozen read-only pack with ZERO side effects on running instance
      const packInfo = await page.evaluate(async () => {
        const loadedPack = await window.localeFixture.loadGlobalEnUS()
        return {
          packLocale: loadedPack?.locale,
          packFrozen: Object.isFrozen(loadedPack),
        }
      })

      expect(packInfo).toEqual({
        packLocale: 'en-US',
        packFrozen: true,
      })
      await expect(trigger).toHaveText('智能帮助')
      await expect(host).not.toHaveAttribute('lang')

      await page.evaluate(() => {
        const state = (window as unknown as { __qaTest?: GlobalTestHandles }).__qaTest
        state?.qa?.destroy()
      })
    })

    test('I18N-07: switches locale in-place while popover is open without losing draft, selection, focus, sessionId, in-flight request, or submitTitle recovery', async ({
      page,
    }) => {
      const host = page.locator('[data-tr-quick-assist]')
      const dialog = page.getByRole('dialog')
      const textbox = dialog.getByRole('textbox')
      const label = dialog.locator('label')
      const submit = dialog.locator('button[type="submit"]')
      const suggestionsGroup = dialog.locator('[role="group"]')
      const status = dialog.getByRole('status')
      const limitTooltip = host.locator('[role="tooltip"]')

      const { initialSessionId, eventsCountBeforeSwitch } = await page.evaluate(async () => {
        const state: GlobalTestHandles = {}
        ;(window as unknown as { __qaTest?: GlobalTestHandles }).__qaTest = state

        let markStarted!: () => void
        state.providerStarted = new Promise<void>((resolve) => {
          markStarted = resolve
        })
        const suggestionsPromise = new Promise<Array<{ id: string; label: string; prompt: string }>>((resolve) => {
          state.resolveSuggestions = resolve
        })

        state.qa = window.localeFixture.create({
          input: { maxLength: 5 },
          getSuggestions: (_ctx, signal) => {
            state.providerSignal = signal
            markStarted()
            return suggestionsPromise
          },
        })
        state.qa.activate({ anchor: document.getElementById('anchor-a')!, text: 'selected text', open: 'popover' })

        // Wait until the remote suggestions provider has actually started before switching locales!
        await state.providerStarted

        const inputEl = document.querySelector<HTMLTextAreaElement>('[role="dialog"] textarea')!
        inputEl.value = 'draft'
        inputEl.dispatchEvent(new Event('input'))
        inputEl.focus()
        inputEl.setSelectionRange(1, 4)

        return {
          initialSessionId: window.localeFixture.events[0]?.sessionId,
          eventsCountBeforeSwitch: window.localeFixture.events.length,
        }
      })

      expect(initialSessionId).toBe(1)

      // Configure en-US + dir="rtl" AFTER createQuickAssist while popover is open & provider is in-flight
      const afterEnMeta = await page.evaluate(() => {
        const state = (window as unknown as { __qaTest: GlobalTestHandles }).__qaTest
        state.stopEn = window.localeFixture.configure({
          locale: window.localeFixture.enUS,
          dir: 'rtl',
        })
        const inputEl = document.querySelector<HTMLTextAreaElement>('[role="dialog"] textarea')!
        return {
          sameSessionEvents: window.localeFixture.events.length,
          hasCloseEvent: window.localeFixture.events.some((e) => e.type === 'close'),
          selStart: inputEl.selectionStart,
          selEnd: inputEl.selectionEnd,
          focused: document.activeElement === inputEl,
          signalAborted: state.providerSignal?.aborted ?? true,
        }
      })

      expect(afterEnMeta).toEqual({
        sameSessionEvents: eventsCountBeforeSwitch,
        hasCloseEvent: false,
        selStart: 1,
        selEnd: 4,
        focused: true,
        signalAborted: false,
      })
      await expect(textbox).toHaveValue('draft')
      await expect(host).toHaveAttribute('lang', 'en-US')
      await expect(host).toHaveAttribute('dir', 'rtl')
      await expect(dialog).toHaveAttribute('aria-label', 'AI Quick Assist')
      await expect(label).toHaveText('Enter your question')
      await expect(textbox).toHaveAttribute('placeholder', 'Tell AI what you want to do')
      await expect(textbox).toHaveAttribute('aria-label', 'Enter your question')
      await expect(submit).toHaveAttribute('aria-label', 'Send question')
      await expect(submit).toHaveAttribute('title', 'Send question')
      await expect(suggestionsGroup).toHaveAttribute('aria-label', 'Suggested questions')
      await expect(status).toHaveText('Loading suggestions…')
      await expect(limitTooltip).toHaveText('Character limit exceeded')

      // Trigger maxLength exceeded (tooLong=true), switch locale to zh-CN with distinct triggerLabel while over limit, then recover
      await textbox.fill('123456')
      await expect(submit).toHaveAttribute('title', '')

      const signalAbortedAfterSecondSwitch = await page.evaluate(() => {
        const state = (window as unknown as { __qaTest: GlobalTestHandles }).__qaTest
        state.stopZh = window.localeFixture.configure({
          locale: window.localeFixture.zhCN,
          messages: { quickAssist: { triggerLabel: '新版中文帮助' } },
          dir: 'inherit',
        })
        return state.providerSignal?.aborted ?? true
      })

      expect(signalAbortedAfterSecondSwitch).toBe(false)
      await expect(limitTooltip).toHaveText('字数超出限制')

      await textbox.fill('123')
      await expect(submit).toHaveAttribute('title', '发送问题')
      await expect(submit).toHaveAttribute('aria-label', '发送问题')
      await expect(host).toHaveAttribute('lang', 'zh-CN')
      await expect(host).not.toHaveAttribute('dir')

      // In-flight recommendation promise still resolves into the exact same session
      await page.evaluate(() => {
        const state = (window as unknown as { __qaTest: GlobalTestHandles }).__qaTest
        state.resolveSuggestions?.([{ id: 's1', label: 'Explain', prompt: 'Explain it' }])
      })
      await expect(suggestionsGroup.getByRole('button', { name: 'Explain' })).toBeVisible()

      // Stale cleanup handle (stopEn) must NOT clear newer stopZh configuration!
      await page.evaluate(() => {
        const state = (window as unknown as { __qaTest: GlobalTestHandles }).__qaTest
        state.stopEn?.()
      })
      await expect(dialog).toHaveAttribute('aria-label', '新版中文帮助')
      await expect(host).toHaveAttribute('lang', 'zh-CN')

      await page.evaluate(() => {
        const state = (window as unknown as { __qaTest: GlobalTestHandles }).__qaTest
        state.stopZh?.()
        state.qa?.destroy()
      })
    })

    test('preserves host safe attrs (including lang/dir, input, submit) and explicit text options over locale updates', async ({
      page,
    }) => {
      const host = page.locator('[data-tr-quick-assist]')
      const dialog = page.getByRole('dialog')
      const textbox = dialog.getByRole('textbox')
      const submit = dialog.locator('button[type="submit"]')

      await page.evaluate(() => {
        const state: GlobalTestHandles = {}
        ;(window as unknown as { __qaTest?: GlobalTestHandles }).__qaTest = state
        state.qa = window.localeFixture.create({
          input: { maxLength: 5, ariaLabel: '' },
          attrs: {
            root: { lang: 'fr-FR', dir: 'ltr' },
            input: { placeholder: 'Host Attr Placeholder' },
            submit: { title: 'Host Attr Send' },
          },
        })
        state.qa.activate({ anchor: document.getElementById('anchor-a')!, text: 'hello', open: 'popover' })
        state.stopDoc = window.localeFixture.configure({
          locale: window.localeFixture.enUS,
          dir: 'rtl',
        })
      })

      // Exceed limit and recover to verify attrs.submit.title still wins
      await textbox.fill('123456')
      await textbox.fill('ok')

      await expect(host).toHaveAttribute('lang', 'fr-FR')
      await expect(host).toHaveAttribute('dir', 'ltr')
      await expect(textbox).toHaveAttribute('placeholder', 'Host Attr Placeholder')
      await expect(textbox).toHaveAttribute('aria-label', '')
      await expect(submit).toHaveAttribute('title', 'Host Attr Send')
      await expect(dialog).toHaveAttribute('aria-label', 'AI Quick Assist')

      await page.evaluate(() => {
        const state = (window as unknown as { __qaTest: GlobalTestHandles }).__qaTest
        state.stopDoc?.()
        state.qa?.destroy()
      })
    })

    test('source: "document" observes <html lang/dir> read-only, handles invalid lang silently, and tears down observer after last consumer unmounts', async ({
      page,
    }) => {
      const host = page.locator('[data-tr-quick-assist]')
      const trigger = host.getByRole('button')

      const observerCounts = await page.evaluate(() => {
        const state: GlobalTestHandles = {}
        ;(window as unknown as { __qaTest?: GlobalTestHandles }).__qaTest = state
        state.stopDoc = window.localeFixture.configure({
          source: 'document',
          locales: [window.localeFixture.enUS],
        })
        const beforeConsumer = window.localeFixture.htmlLangObservers()
        state.qa = window.localeFixture.create()
        const withConsumer = window.localeFixture.htmlLangObservers()
        state.qa.activate({ anchor: document.getElementById('anchor-a')!, text: 'hello', open: 'trigger' })
        return { beforeConsumer, withConsumer }
      })

      expect(observerCounts).toEqual({ beforeConsumer: 0, withConsumer: 1 })
      await expect(trigger).toHaveText('智能帮助')

      // Mutate <html lang="en-US"> -> automatically switches to English without touching <html>
      await page.evaluate(() => {
        document.documentElement.setAttribute('lang', 'en-US')
      })
      await expect(trigger).toHaveText('AI Quick Assist')
      await expect(host).toHaveAttribute('lang', 'en-US')
      await expect(host).not.toHaveAttribute('dir')
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')

      // Invalid <html lang> falls back silently to zh-CN and removes host lang
      await page.evaluate(() => {
        document.documentElement.setAttribute('lang', 'bad!!!lang')
      })
      await expect(trigger).toHaveText('智能帮助')
      await expect(host).not.toHaveAttribute('lang')

      // Destroy last consumer -> MutationObserver disconnects cleanly
      const observersAfterDestroy = await page.evaluate(() => {
        const state = (window as unknown as { __qaTest: GlobalTestHandles }).__qaTest
        state.qa?.destroy()
        const count = window.localeFixture.htmlLangObservers()
        state.stopDoc?.()
        document.documentElement.setAttribute('lang', 'zh-CN')
        return count
      })

      expect(observersAfterDestroy).toBe(0)
    })

    test('isolates instance i18n (including cross-bundle Core store), multi-iframe documents, and rejects invalid configs without corrupting state', async ({
      page,
    }) => {
      const triggerA = page.locator('[data-which="instance-a"]').getByRole('button')
      const triggerB = page.locator('[data-which="instance-b"]').getByRole('button')

      await page.evaluate(() => {
        const coreStore = window.localeFixture.createCoreStore({
          locale: window.localeFixture.enUS,
        })
        const qaInstance = window.localeFixture.create({
          i18n: coreStore,
          attrs: { root: { 'data-which': 'instance-a' } },
        })
        const qaDocument = window.localeFixture.create({
          attrs: { root: { 'data-which': 'instance-b' } },
        })
        const stopDoc = window.localeFixture.configure({ locale: window.localeFixture.zhCN })

        qaInstance.activate({ anchor: document.getElementById('anchor-a')!, text: 'A', open: 'trigger' })
        qaDocument.activate({ anchor: document.getElementById('anchor-b')!, text: 'B', open: 'trigger' })
        ;(window as unknown as Record<string, unknown>).__isolationState = {
          coreStore,
          qaInstance,
          qaDocument,
          stopDoc,
        }
      })

      await expect(triggerA).toHaveText('AI Quick Assist')
      await expect(triggerB).toHaveText('智能帮助')

      const result = await page.evaluate(() => {
        const s = (window as unknown as Record<string, unknown>).__isolationState as {
          coreStore: ReturnType<Window['localeFixture']['createCoreStore']>
          qaInstance: ReturnType<Window['localeFixture']['create']>
          qaDocument: ReturnType<Window['localeFixture']['create']>
          stopDoc: () => void
        }

        // Destroying qaInstance must NOT dispose external coreStore
        s.qaInstance.destroy()
        s.coreStore.setLocale('zh-CN')
        const storeStillAlive = s.coreStore.getSnapshot().locale === 'zh-CN'
        s.coreStore.dispose()

        // Multi-iframe Document isolation
        const iframe = document.createElement('iframe')
        document.body.append(iframe)
        const iframeDoc = iframe.contentDocument!
        iframeDoc.body.innerHTML = '<p id="iframe-anchor">Iframe anchor</p>'
        const qaIframe = window.localeFixture.create({ root: iframeDoc, include: [] })
        const stopIframe = window.localeFixture.configure({ locale: window.localeFixture.enUS }, iframeDoc)

        qaIframe.activate({ anchor: iframeDoc.getElementById('iframe-anchor')!, text: 'I', open: 'trigger' })
        const iframeTrigger = iframeDoc.querySelector<HTMLButtonElement>('[data-tr-quick-assist] button')!
        const iframeText = iframeTrigger.textContent?.trim()

        // Invalid configs throw and preserve existing config
        const invalidConfigs: unknown[] = [
          {},
          { locale: 'en-US', source: 'document' },
          { source: 'invalid' },
          { i18n: {}, locales: [window.localeFixture.enUS] },
          { locale: 'en-US', dir: 'sideways' },
        ]
        const allThrew = invalidConfigs.every((cfg) => {
          try {
            window.localeFixture.configure(cfg as Parameters<typeof window.localeFixture.configure>[0])
            return false
          } catch {
            return true
          }
        })

        stopIframe()
        s.stopDoc()
        qaIframe.destroy()
        s.qaDocument.destroy()
        iframe.remove()

        return { storeStillAlive, iframeText, allThrew }
      })

      expect(result).toEqual({
        storeStillAlive: true,
        iframeText: 'AI Quick Assist',
        allThrew: true,
      })
    })

    test('discards a staged observer when subscribe destroys the last consumer', async ({ page }) => {
      const result = await page.evaluate(() => {
        const { configure, create, createStore, trackedStore } = window.localeFixture
        const a = trackedStore(createStore(), {})
        configure({ i18n: a })
        const qa = create()
        const b = trackedStore(createStore(), { subscribe: () => qa.destroy() })
        const stop = configure({ i18n: b })
        const empty = [a.count(), b.count()]
        const next = create()
        const rebound = b.count()
        next.destroy()
        stop()
        return { empty, rebound, final: b.count() }
      })
      expect(result).toEqual({ empty: [0, 0], rebound: 1, final: 0 })
    })

    test('keeps the nested configuration and only its cleanup handle live during subscribe', async ({ page }) => {
      const result = await page.evaluate(() => {
        const { configure, create, createStore, trackedStore, enUS } = window.localeFixture
        const qa = create()
        qa.activate({ anchor: document.getElementById('anchor-a')!, text: 'hello', open: 'trigger' })
        const c = trackedStore(createStore({ locale: enUS }), {})
        let stopC: () => void
        const b = trackedStore(createStore(), {
          subscribe: () => {
            stopC = configure({ i18n: c })
          },
        })
        const stopB = configure({ i18n: b })
        const counts = [b.count(), c.count()]
        stopB()
        const label = document.querySelector('[data-tr-quick-assist] button')?.getAttribute('aria-label')
        stopC!()
        qa.destroy()
        return { counts, label, final: [b.count(), c.count()] }
      })
      expect(result).toEqual({ counts: [0, 1], label: 'AI Quick Assist', final: [0, 0] })
    })

    test('preserves a replacement observer bound during last-consumer cleanup', async ({ page }) => {
      const result = await page.evaluate(() => {
        const { configure, create, createStore, trackedStore } = window.localeFixture
        let next: ReturnType<typeof create> | undefined
        const a = trackedStore(createStore(), {
          unsubscribe: () => {
            next ??= create()
          },
        })
        const stop = configure({ i18n: a })
        create().destroy()
        const rebound = a.count()
        next?.destroy()
        stop()
        return [rebound, a.count()]
      })
      expect(result).toEqual([1, 0])
    })

    test('isolates a throwing unsubscribe from publication, cleanup and destroy', async ({ page }) => {
      const result = await page.evaluate(() => {
        const { configure, create, createStore, trackedStore, enUS } = window.localeFixture
        const hooks = {
          unsubscribe() {
            throw new Error('cleanup failed')
          },
        }
        const a = trackedStore(createStore(), hooks)
        const b = trackedStore(createStore({ locale: enUS }), hooks)
        const stopA = configure({ i18n: a })
        const input = { anchor: document.getElementById('anchor-a')!, text: 'hello', open: 'trigger' as const }
        const qa = create()
        qa.activate(input)
        const stopB = configure({ i18n: b })
        stopA()
        const label = () => document.querySelector('[data-tr-quick-assist] button')?.getAttribute('aria-label')
        const switched = label()
        stopB()
        const reset = label()
        qa.destroy()
        configure({ i18n: a })
        create().destroy()
        return { switched, reset, final: [a.count(), b.count()] }
      })
      expect(result).toEqual({ switched: 'AI Quick Assist', reset: '智能帮助', final: [0, 0] })
    })

    for (const rollback of [false, true]) {
      test(`keeps Escape and outside dismissal when deactivate calls enable (rollback=${rollback})`, async ({
        page,
      }) => {
        const result = await page.evaluate((rollback) => {
          const { create, createStore, trackedStore, enUS } = window.localeFixture
          const a = trackedStore(createStore(), {})
          const b = trackedStore(createStore({ locale: enUS }), {})
          const qa = create({ i18n: a })
          let once = true
          qa.registerSource({
            name: 'reentrant',
            activate() {},
            deactivate() {
              if (!once) return
              once = false
              qa.enable()
              if (rollback) {
                b.store.setMessages('en-US', {
                  quickAssist: {
                    triggerLabel() {
                      throw new Error('deactivation failure')
                    },
                  },
                })
              }
            },
          })
          let failure = ''
          try {
            qa.updateOptions({ i18n: b })
          } catch (error) {
            failure = String(error)
          }
          return { failure, counts: [a.count(), b.count()] }
        }, rollback)
        expect(result).toEqual(
          rollback ? { failure: 'Error: deactivation failure', counts: [1, 0] } : { failure: '', counts: [0, 1] },
        )
        const trigger = page.getByRole('button')
        const show = async () => {
          await page.evaluate(() => {
            const [qa] = window.localeFixture.instances
            qa.close()
            qa.activate({ anchor: document.getElementById('anchor-a')!, text: 'hello', open: 'trigger' })
          })
          await expect(trigger).toHaveText(rollback ? '智能帮助' : 'AI Quick Assist')
        }
        await show()
        await page.keyboard.press('Escape')
        expect.soft(await trigger.count()).toBe(0)
        await show()
        await page.locator('#anchor-b').click()
        expect.soft(await trigger.count()).toBe(0)
        await page.evaluate(() => window.localeFixture.instances[0].destroy())
      })
    }

    test('rejects a Document translation atomically and respects explicit labels', async ({ page }) => {
      const result = await page.evaluate(() => {
        const { create, configure, createStore, trackedStore } = window.localeFixture
        const a = trackedStore(createStore({ messages: { quickAssist: { triggerLabel: 'A' } } }), {})
        const b = trackedStore(createStore({ dir: 'rtl' }), {})
        let calls = 0
        b.store.setMessages('zh-CN', {
          quickAssist: {
            triggerLabel() {
              calls++
              throw new Error('bad translation')
            },
          },
        })
        const clearA = configure({ i18n: a })
        const input = { anchor: document.getElementById('anchor-a')!, text: 'hello', open: 'trigger' as const }
        const masked = create({ trigger: { label: 'custom' } })
        const qa = create()
        masked.activate(input)
        qa.activate(input)
        const counts = () => [a.count(), b.count()]
        const labels = () =>
          Array.from(document.querySelectorAll('[data-tr-quick-assist] button'), (el) => el.getAttribute('aria-label'))
        let failure = ''
        try {
          configure({ i18n: b })
        } catch (error) {
          failure = String(error)
        }
        const rejected = {
          counts: counts(),
          labels: labels(),
          rtl: document.querySelectorAll('[data-tr-quick-assist][dir="rtl"]').length,
        }
        a.store.setMessages('zh-CN', { quickAssist: { triggerLabel: 'A2' } })
        let next: ReturnType<typeof create>
        try {
          next = create()
          next.activate(input)
        } catch (error) {
          return { failure, rejected, updated: labels(), creationError: String(error) }
        }
        const updated = labels()
        clearA()
        const cleared = { counts: counts(), labels: labels() }
        qa.destroy()
        next.destroy()
        const clearB = configure({ i18n: b })
        const accepted = { counts: counts(), labels: labels(), calls }
        masked.destroy()
        clearB()
        return { failure, rejected, updated, cleared, accepted, final: counts() }
      })
      expect(result).toEqual({
        failure: 'Error: bad translation',
        rejected: { counts: [1, 0], labels: ['custom', 'A'], rtl: 0 },
        updated: ['custom', 'A2', 'A2'],
        cleared: { counts: [0, 0], labels: ['custom', '智能帮助', '智能帮助'] },
        accepted: { counts: [0, 1], labels: ['custom'], calls: 1 },
        final: [0, 0],
      })
    })

    for (const phase of ['subscribe', 'unsubscribe'] as const) {
      test(`keeps a nested consumer live after the first binding snapshot fails (${phase})`, async ({ page }) => {
        const result = await page.evaluate((phase) => {
          const { create, configure, createStore, trackedStore } = window.localeFixture
          let nested: ReturnType<typeof create> | undefined
          let firstRead = true
          const mount = () => {
            if (nested) return
            nested = create()
            nested.activate({ anchor: document.getElementById('anchor-a')!, text: 'hello', open: 'trigger' })
          }
          const c = trackedStore(createStore({ messages: { quickAssist: { triggerLabel: 'C' } } }), {
            [phase]: mount,
          })
          const stop = configure({
            i18n: {
              subscribe: c.subscribe,
              getSnapshot() {
                if (!c.count() || !firstRead) return c.getSnapshot()
                firstRead = false
                throw new Error('first read failed')
              },
            },
          })
          let failure = ''
          try {
            create()
          } catch (error) {
            failure = String(error)
          }
          c.store.setMessages('zh-CN', { quickAssist: { triggerLabel: 'C2' } })
          const live = c.count()
          const label = document.querySelector('[data-tr-quick-assist] button')?.getAttribute('aria-label')
          nested?.destroy()
          const remaining = c.count()
          stop()
          return { failure, live, label, remaining }
        }, phase)
        expect(result).toEqual({ failure: 'Error: first read failed', live: 1, label: 'C2', remaining: 0 })
      })
    }

    test('rolls back a candidate whose translation fails after close', async ({ page }) => {
      const result = await page.evaluate(() => {
        const { create, createStore, trackedStore, enUS } = window.localeFixture
        const a = trackedStore(createStore({ locales: [enUS] }), {})
        const b = trackedStore(createStore({ locale: enUS }), {})
        const qa = create({
          i18n: a,
          onEvent(event) {
            if (event.type === 'close' && event.reason === 'update') {
              b.store.setMessages('en-US', {
                quickAssist: {
                  triggerLabel: () => {
                    throw new Error('bad translation')
                  },
                },
              })
            }
          },
        })
        const input = { anchor: document.getElementById('anchor-a')!, text: 'hello', open: 'trigger' as const }
        qa.activate(input)
        let failure = ''
        try {
          qa.updateOptions({ i18n: b })
        } catch (error) {
          failure = String(error)
        }
        const counts = [a.count(), b.count()]
        qa.activate(input)
        const label = () => document.querySelector('[data-tr-quick-assist] button')?.getAttribute('aria-label')
        const restored = label()
        a.store.setLocale('en-US')
        const updated = label()
        qa.destroy()
        return { failure, counts, restored, updated, final: [a.count(), b.count()] }
      })
      expect(result).toEqual({
        failure: 'Error: bad translation',
        counts: [1, 0],
        restored: '智能帮助',
        updated: 'AI Quick Assist',
        final: [0, 0],
      })
    })

    test('handles transactional locale failures, lazy subscribe snapshots, candidate updateOptions rollback, close-callback locale change, and invalid-trigger attrs', async ({
      page,
    }) => {
      const outcome = await page.evaluate(() => {
        const anchor = document.getElementById('anchor-a')!

        // 1. Source that initializes locale during subscribe() before registering listener
        const lazyInner = window.localeFixture.createStore({
          locale: 'zh-CN',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        const lazySource = {
          getSnapshot: () => lazyInner.getSnapshot(),
          subscribe: (listener: () => void) => {
            lazyInner.setLocale('en-US')
            return lazyInner.subscribe(listener)
          },
        }
        const qaLazy = window.localeFixture.create({ i18n: lazySource })
        qaLazy.activate({ anchor, text: 'hello', open: 'trigger' })
        const lazyText = document.querySelector<HTMLButtonElement>('[data-tr-quick-assist] button')!.textContent?.trim()
        qaLazy.destroy()
        lazyInner.dispose()

        // 2. configureVanillaLocale preserves previous config & cleanup handle when replacement subscribe/getSnapshot throws
        const storeGood = window.localeFixture.createStore({
          locale: 'zh-CN',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        const stopGood = window.localeFixture.configure({ i18n: storeGood })
        const qaDoc = window.localeFixture.create()
        qaDoc.activate({ anchor, text: 'hello', open: 'trigger' })
        const triggerDoc = document.querySelector<HTMLButtonElement>('[data-tr-quick-assist] button')!

        let failingUnsubscribed = false
        let replacementThrew = false
        try {
          let readCount = 0
          window.localeFixture.configure({
            i18n: {
              subscribe: () => () => {
                failingUnsubscribed = true
              },
              getSnapshot: () => {
                readCount += 1
                if (readCount >= 1) throw new Error('boom replacement')
                return storeGood.getSnapshot()
              },
            },
          })
        } catch {
          replacementThrew = true
        }
        // Previous store still drives updates, and previous cleanup handle still works!
        storeGood.setLocale('en-US')
        const afterFailedReplacementText = triggerDoc.textContent?.trim()
        stopGood()
        const afterPreviousStopText = triggerDoc.textContent?.trim()
        qaDoc.destroy()
        storeGood.dispose()

        // 3. bindVanillaLocale rolls back listener & subscription if initial binding throws
        let bindSubActive = false
        let bindCalls = 0
        const flakyStore = window.localeFixture.createStore({ locale: 'en-US', locales: [window.localeFixture.enUS] })
        let throwOnSecondSnapshot = false
        const stopFlaky = window.localeFixture.configure({
          i18n: {
            subscribe: () => {
              bindSubActive = true
              return () => {
                bindSubActive = false
              }
            },
            getSnapshot: () => {
              bindCalls += 1
              if (throwOnSecondSnapshot) throw new Error('boom bind')
              return flakyStore.getSnapshot()
            },
          },
        })
        throwOnSecondSnapshot = true
        let bindThrew = false
        try {
          window.localeFixture.create()
        } catch {
          bindThrew = true
        }
        const bindSubCleanedUp = !bindSubActive
        throwOnSecondSnapshot = false
        stopFlaky()
        flakyStore.dispose()

        // 4. Candidate source notifying synchronously during updateOptions does NOT mutate UI when selector validation fails
        const storeA = window.localeFixture.createStore({
          locale: 'zh-CN',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        const storeB = window.localeFixture.createStore({
          locale: 'en-US',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        const syncSourceB = {
          getSnapshot: () => storeB.getSnapshot(),
          subscribe: (listener: () => void) => {
            const unsub = storeB.subscribe(listener)
            listener()
            return unsub
          },
        }
        const qaRollback = window.localeFixture.create({ i18n: storeA })
        qaRollback.activate({ anchor, text: 'hello', open: 'trigger' })
        const rollbackTrigger = document.querySelector<HTMLButtonElement>('[data-tr-quick-assist] button')!
        let invalidSelectorThrew = false
        try {
          qaRollback.updateOptions({ i18n: syncSourceB, include: ['['] })
        } catch {
          invalidSelectorThrew = true
        }
        const rollbackTextStillZh = rollbackTrigger.textContent?.trim()
        // When updateOptions succeeds with a synchronously notifying candidate source, its update applies on commit
        qaRollback.updateOptions({ i18n: syncSourceB })
        qaRollback.activate({ anchor, text: 'hello', open: 'trigger' })
        const committedCandidateText = document
          .querySelector<HTMLButtonElement>('[data-tr-quick-assist] button')!
          .textContent?.trim()
        qaRollback.destroy()
        storeA.dispose()
        storeB.dispose()

        // 5. onEvent close callback changing locale during updateOptions refreshes replacement UI
        const storeClose = window.localeFixture.createStore({
          locale: 'zh-CN',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        const qaClose = window.localeFixture.create({
          i18n: storeClose,
          onEvent: (event) => {
            if (event.type === 'close' && event.reason === 'update') {
              storeClose.setLocale('en-US')
            }
          },
        })
        qaClose.activate({ anchor, text: 'hello', open: 'trigger' })
        qaClose.updateOptions({ maxSuggestions: 3 })
        qaClose.activate({ anchor, text: 'hello', open: 'trigger' })
        const closeCallbackNextText = document
          .querySelector<HTMLButtonElement>('[data-tr-quick-assist] button')!
          .textContent?.trim()
        qaClose.destroy()
        storeClose.dispose()

        // 6. Invalid (over-limit) trigger preserves aria-disabled, aria-describedby, and no title across locale refresh
        const storeInvalid = window.localeFixture.createStore({
          locale: 'zh-CN',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        const qaInvalid = window.localeFixture.create({
          i18n: storeInvalid,
          selection: { maxTextLength: 3 },
          attrs: {
            trigger: {
              'aria-disabled': 'false',
              'aria-describedby': 'host-custom-desc',
              title: 'Host Trigger Title',
            },
          },
        })
        qaInvalid.activate({ anchor, text: 'abcdef', open: 'trigger' })
        const invalidTrigger = document.querySelector<HTMLButtonElement>('[data-tr-quick-assist] button')!
        const tooltipEl = document.querySelector<HTMLElement>('[data-tr-quick-assist] [role="tooltip"]')!
        const expectedTooltipId = tooltipEl.id
        storeInvalid.setLocale('en-US')
        const invalidAttrsAfterRefresh = {
          ariaDisabled: invalidTrigger.getAttribute('aria-disabled'),
          ariaDescribedby: invalidTrigger.getAttribute('aria-describedby'),
          expectedTooltipId,
          hasTitle: invalidTrigger.hasAttribute('title'),
          tooltipText: tooltipEl.textContent,
        }
        qaInvalid.destroy()
        storeInvalid.dispose()

        // 7. Vanilla locale replacement: prevStop cleanup mutating replacement source keeps newer snapshot
        const storePrev = window.localeFixture.createStore({
          locale: 'zh-CN',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        const storeNext = window.localeFixture.createStore({
          locale: 'zh-CN',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        const prevMutatingSource = {
          getSnapshot: () => storePrev.getSnapshot(),
          subscribe: (listener: () => void) => {
            const unsub = storePrev.subscribe(listener)
            return () => {
              unsub()
              // Mutate replacement source during old source's unsubscribe cleanup
              storeNext.setLocale('en-US')
            }
          },
        }
        const stopPrevMut = window.localeFixture.configure({ i18n: prevMutatingSource })
        const qaCleanupOrder = window.localeFixture.create()
        qaCleanupOrder.activate({ anchor, text: 'hello', open: 'trigger' })
        const cleanupOrderTrigger = document.querySelector<HTMLButtonElement>('[data-tr-quick-assist] button')!
        const stopNextMut = window.localeFixture.configure({ i18n: storeNext })
        const afterCleanupMutationText = cleanupOrderTrigger.textContent?.trim()
        stopNextMut()
        stopPrevMut()
        qaCleanupOrder.destroy()
        storePrev.dispose()
        storeNext.dispose()

        // 8. QuickAssist: candidate source notifying synchronously while getSnapshot() throws does NOT leak listener
        const storeBase = window.localeFixture.createStore({
          locale: 'zh-CN',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        const leakedListeners = new Set<() => void>()
        const throwingSyncSource = {
          getSnapshot: () => {
            throw new Error('snapshot boom during subscribe')
          },
          subscribe: (listener: () => void) => {
            leakedListeners.add(listener)
            listener()
            return () => {
              leakedListeners.delete(listener)
            }
          },
        }
        const qaLeakCheck = window.localeFixture.create({ i18n: storeBase })
        let throwingSyncThrew = false
        try {
          qaLeakCheck.updateOptions({ i18n: throwingSyncSource })
        } catch {
          throwingSyncThrew = true
        }
        qaLeakCheck.destroy()
        storeBase.dispose()
        const leakedListenerCount = leakedListeners.size

        // 9. Superseded publication: instance 1 re-entering configureVanillaLocale during refresh stops obsolete delivery to instance 2
        const stopPubInit = window.localeFixture.configure({ locale: window.localeFixture.zhCN })
        let reentered = false
        let stopPubReentry: (() => void) | undefined
        const qaPub1 = window.localeFixture.create({
          attrs: { root: { 'data-which': 'pub-1' } },
        })
        const qaPub2 = window.localeFixture.create({
          attrs: { root: { 'data-which': 'pub-2' } },
        })
        qaPub1.activate({
          source: 'custom',
          text: 'hello',
          open: 'trigger',
          getRect: () => {
            if (!reentered && document.querySelector('[data-which="pub-1"]')?.getAttribute('lang') === 'en-US') {
              reentered = true
              stopPubReentry = window.localeFixture.configure({ locale: window.localeFixture.zhCN })
            }
            return anchor.getBoundingClientRect()
          },
        })
        qaPub2.activate({ anchor: document.getElementById('anchor-b')!, text: 'world', open: 'trigger' })
        const stopPubEn = window.localeFixture.configure({ locale: window.localeFixture.enUS })
        const pub1Text = document.querySelector<HTMLButtonElement>('[data-which="pub-1"] button')!.textContent?.trim()
        const pub2Text = document.querySelector<HTMLButtonElement>('[data-which="pub-2"] button')!.textContent?.trim()
        stopPubEn()
        stopPubReentry?.()
        stopPubInit()
        qaPub1.destroy()
        qaPub2.destroy()

        // 10. destroy() still completes local UI teardown when external unsubscribe throws
        const storeThrowDestroy = window.localeFixture.createStore({ locale: 'zh-CN' })
        const throwingUnsubSource = {
          getSnapshot: () => storeThrowDestroy.getSnapshot(),
          subscribe: () => () => {
            throw new Error('unsubscribe boom')
          },
        }
        const qaThrowDestroy = window.localeFixture.create({
          i18n: throwingUnsubSource,
          attrs: { root: { 'data-which': 'throw-destroy' } },
        })
        qaThrowDestroy.activate({ anchor, text: 'hello', open: 'trigger' })
        let destroyThrew = false
        try {
          qaThrowDestroy.destroy()
        } catch {
          destroyThrew = true
        }
        const hostRemovedAfterThrowingDestroy = document.querySelector('[data-which="throw-destroy"]') === null
        storeThrowDestroy.dispose()

        // 11. Re-entrant updateOptions inside candidate subscribe() is not overwritten by outer updateOptions
        const storeOuter = window.localeFixture.createStore({ locale: 'zh-CN' })
        const storeNested = window.localeFixture.createStore({ locale: 'zh-CN' })
        const qaReentrantUpdate = window.localeFixture.create({ i18n: storeOuter })
        const reentrantCandidateSource = {
          getSnapshot: () => storeNested.getSnapshot(),
          subscribe: (listener: () => void) => {
            const unsub = storeNested.subscribe(listener)
            qaReentrantUpdate.updateOptions({ trigger: { label: 'Nested Winner' } })
            return unsub
          },
        }
        qaReentrantUpdate.updateOptions({ i18n: reentrantCandidateSource, trigger: { label: 'Outer Stale' } })
        qaReentrantUpdate.activate({ anchor, text: 'hello', open: 'trigger' })
        const reentrantUpdateWinner = document
          .querySelector<HTMLButtonElement>('[data-tr-quick-assist] button')!
          .textContent?.trim()
        qaReentrantUpdate.destroy()
        storeOuter.dispose()
        storeNested.dispose()

        // 12. Re-entrant destroy() inside previous source unsubscribe discards candidate subscription & modules
        const storeOld = window.localeFixture.createStore({ locale: 'zh-CN' })
        const storeCand = window.localeFixture.createStore({ locale: 'en-US', locales: [window.localeFixture.enUS] })
        const candListeners = new Set<() => void>()
        const trackedCandSource = {
          getSnapshot: () => storeCand.getSnapshot(),
          subscribe: (listener: () => void) => {
            candListeners.add(listener)
            return () => {
              candListeners.delete(listener)
            }
          },
        }
        const destroyingOldRef: { instance?: ReturnType<Window['localeFixture']['create']> } = {}
        const destroyingOldSource = {
          getSnapshot: () => storeOld.getSnapshot(),
          subscribe: () => () => {
            destroyingOldRef.instance?.destroy()
          },
        }
        destroyingOldRef.instance = window.localeFixture.create({ i18n: destroyingOldSource })
        destroyingOldRef.instance.updateOptions({ i18n: trackedCandSource })
        const candListenersAfterReentrantDestroy = candListeners.size
        storeOld.dispose()
        storeCand.dispose()

        // 13. Re-entrant updateOptions and throwing unsubscribe in previous source cleanup keep replacement live
        const storePrevRe = window.localeFixture.createStore({ locale: 'zh-CN' })
        const storeNextRe = window.localeFixture.createStore({
          locale: 'zh-CN',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        const reenterRef: { instance?: ReturnType<Window['localeFixture']['create']> } = {}
        const reenteringPrevSource = {
          getSnapshot: () => storePrevRe.getSnapshot(),
          subscribe: () => () => {
            reenterRef.instance?.updateOptions({ maxSuggestions: 2 })
          },
        }
        reenterRef.instance = window.localeFixture.create({ i18n: reenteringPrevSource })
        reenterRef.instance.updateOptions({ i18n: storeNextRe })
        reenterRef.instance.activate({ anchor, text: 'hello', open: 'trigger' })
        storeNextRe.setLocale('en-US')
        const reenterReleaseLiveText = document
          .querySelector<HTMLButtonElement>('[data-tr-quick-assist] button')!
          .textContent?.trim()
        reenterRef.instance.destroy()
        storePrevRe.dispose()
        storeNextRe.dispose()

        const storePrevThrow = window.localeFixture.createStore({ locale: 'zh-CN' })
        const storeNextThrow = window.localeFixture.createStore({
          locale: 'zh-CN',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        const throwingPrevSource = {
          getSnapshot: () => storePrevThrow.getSnapshot(),
          subscribe: () => () => {
            throw new Error('prev release boom')
          },
        }
        const qaThrowRelease = window.localeFixture.create({ i18n: throwingPrevSource })
        let prevReleaseThrew = false
        try {
          qaThrowRelease.updateOptions({ i18n: storeNextThrow })
        } catch {
          prevReleaseThrew = true
        }
        qaThrowRelease.activate({ anchor, text: 'hello', open: 'trigger' })
        storeNextThrow.setLocale('en-US')
        const throwReleaseLiveText = document
          .querySelector<HTMLButtonElement>('[data-tr-quick-assist] button')!
          .textContent?.trim()
        qaThrowRelease.destroy()
        storePrevThrow.dispose()
        storeNextThrow.dispose()

        // 11. Registered source deactivate() calling destroy() during updateOptions() discards candidate cleanly
        const storeDeactA = window.localeFixture.createStore({ locale: 'zh-CN' })
        const storeDeactB = window.localeFixture.createStore({ locale: 'en-US', locales: [window.localeFixture.enUS] })
        let deactBListeners = 0
        const trackedDeactB = {
          getSnapshot: () => storeDeactB.getSnapshot(),
          subscribe: (listener: () => void) => {
            deactBListeners += 1
            const unsub = storeDeactB.subscribe(listener)
            return () => {
              deactBListeners -= 1
              unsub()
            }
          },
        }
        const qaDeactDestroy = window.localeFixture.create({ i18n: storeDeactA })
        qaDeactDestroy.registerSource({
          name: 'destroy-on-deactivate',
          activate() {},
          deactivate() {
            qaDeactDestroy.destroy()
          },
        })
        qaDeactDestroy.updateOptions({ i18n: trackedDeactB })
        qaDeactDestroy.destroy()
        const deactDestroyRetainedListeners = deactBListeners
        storeDeactA.dispose()
        storeDeactB.dispose()

        // 12. Registered source activate() mutating old source A during enable() cannot overwrite committed source B
        const storeHandoffA = window.localeFixture.createStore({
          locale: 'zh-CN',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        const storeHandoffB = window.localeFixture.createStore({
          locale: 'en-US',
          locales: [window.localeFixture.zhCN, window.localeFixture.enUS],
        })
        let handoffAListeners = 0
        const trackedHandoffA = {
          getSnapshot: () => storeHandoffA.getSnapshot(),
          subscribe: (listener: () => void) => {
            handoffAListeners += 1
            const unsub = storeHandoffA.subscribe(listener)
            return () => {
              handoffAListeners -= 1
              unsub()
            }
          },
        }
        const qaHandoff = window.localeFixture.create({ i18n: trackedHandoffA })
        let mutateAOnNextActivate = false
        qaHandoff.registerSource({
          name: 'mutate-old-source-on-activate',
          activate() {
            if (mutateAOnNextActivate) {
              mutateAOnNextActivate = false
              storeHandoffA.setMessages('zh-CN', { quickAssist: { triggerLabel: 'STALE_SOURCE_A' } })
            }
          },
          deactivate() {},
        })
        mutateAOnNextActivate = true
        qaHandoff.updateOptions({ i18n: storeHandoffB })
        qaHandoff.activate({ anchor, text: 'hello', open: 'trigger' })
        const handoffCopyText = document
          .querySelector<HTMLButtonElement>('[data-tr-quick-assist] button')!
          .textContent?.trim()
        const handoffARetainedListeners = handoffAListeners
        qaHandoff.destroy()
        storeHandoffA.dispose()
        storeHandoffB.dispose()

        return {
          lazyText,
          replacementThrew,
          failingUnsubscribed,
          afterFailedReplacementText,
          afterPreviousStopText,
          bindThrew,
          bindSubCleanedUp,
          bindCallsGt1: bindCalls >= 2,
          invalidSelectorThrew,
          rollbackTextStillZh,
          committedCandidateText,
          closeCallbackNextText,
          invalidAttrsAfterRefresh,
          afterCleanupMutationText,
          throwingSyncThrew,
          leakedListenerCount,
          pub1Text,
          pub2Text,
          destroyThrew,
          hostRemovedAfterThrowingDestroy,
          reentrantUpdateWinner,
          candListenersAfterReentrantDestroy,
          reenterReleaseLiveText,
          prevReleaseThrew,
          throwReleaseLiveText,
          deactDestroyRetainedListeners,
          handoffCopyText,
          handoffARetainedListeners,
        }
      })

      expect(outcome.lazyText).toBe('AI Quick Assist')
      expect(outcome.replacementThrew).toBe(true)
      expect(outcome.failingUnsubscribed).toBe(true)
      expect(outcome.afterFailedReplacementText).toBe('AI Quick Assist')
      expect(outcome.afterPreviousStopText).toBe('智能帮助')
      expect(outcome.bindThrew).toBe(true)
      expect(outcome.bindSubCleanedUp).toBe(true)
      expect(outcome.bindCallsGt1).toBe(true)
      expect(outcome.invalidSelectorThrew).toBe(true)
      expect(outcome.rollbackTextStillZh).toBe('智能帮助')
      expect(outcome.committedCandidateText).toBe('AI Quick Assist')
      expect(outcome.closeCallbackNextText).toBe('AI Quick Assist')
      expect(outcome.invalidAttrsAfterRefresh).toEqual({
        ariaDisabled: 'true',
        ariaDescribedby: outcome.invalidAttrsAfterRefresh.expectedTooltipId,
        expectedTooltipId: outcome.invalidAttrsAfterRefresh.expectedTooltipId,
        hasTitle: false,
        tooltipText: 'Selected text exceeds limit 6/3',
      })
      expect(outcome.afterCleanupMutationText).toBe('AI Quick Assist')
      expect(outcome.throwingSyncThrew).toBe(true)
      expect(outcome.leakedListenerCount).toBe(0)
      expect(outcome.pub1Text).toBe('智能帮助')
      expect(outcome.pub2Text).toBe('智能帮助')
      expect(outcome.destroyThrew).toBe(true)
      expect(outcome.hostRemovedAfterThrowingDestroy).toBe(true)
      expect(outcome.reentrantUpdateWinner).toBe('Nested Winner')
      expect(outcome.candListenersAfterReentrantDestroy).toBe(0)
      expect(outcome.reenterReleaseLiveText).toBe('AI Quick Assist')
      expect(outcome.prevReleaseThrew).toBe(true)
      expect(outcome.throwReleaseLiveText).toBe('AI Quick Assist')
      expect(outcome.deactDestroyRetainedListeners).toBe(0)
      expect(outcome.handoffCopyText).toBe('AI Quick Assist')
      expect(outcome.handoffARetainedListeners).toBe(0)
    })
  })
}
