import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_LOCALE,
  DEFAULT_LOCALE_VIEW,
  composeLocalePacks,
  createI18nStore,
  deriveLocaleView,
  resetDevWarnings,
  withFallbackLocalePack,
  type I18nSnapshot,
  type I18nStore,
  type LocalePack,
} from '../src/i18n'
import enUS from '../src/locales/en-US'
import zhCN from '../src/locales/zh-CN'
import { assertCoreStoreInvariants } from './helpers/storeContract'

const sampleZhCN: LocalePack = Object.freeze({
  locale: 'zh-CN',
  messages: Object.freeze({
    sample: Object.freeze({
      placeholder: '选择模型',
      searchPlaceholder: '搜索模型',
      emptyText: '暂无可用模型',
    }),
  }),
})

const sampleEnUS: LocalePack = Object.freeze({
  locale: 'en-US',
  messages: Object.freeze({
    sample: Object.freeze({
      placeholder: 'Select model',
      searchPlaceholder: 'Search models',
      emptyText: 'No available models',
    }),
  }),
})

afterEach(() => {
  resetDevWarnings()
  vi.restoreAllMocks()
})

describe('@opentiny/tiny-robot-core/i18n', () => {
  it('rejects missing, malformed and transplanted snapshot metadata', () => {
    const snapshot = createI18nStore().getSnapshot()
    const key = Symbol.for('@opentiny/tiny-robot-core/i18n/snapshot-meta/v1')
    const copy = Object.create(null, Object.getOwnPropertyDescriptors(snapshot))
    const malformed = { ...snapshot, [key]: {} }
    const forged = {}
    const rebound = { ...snapshot }
    const fake = Object.freeze({ scopes: [], builtInPacks: new Map() })
    for (const owner of [forged, rebound]) {
      const meta = owner === forged ? fake : (Reflect.get(snapshot, key)?.meta ?? fake)
      Object.defineProperty(owner, key, { value: Object.freeze({ owner, meta }) })
    }
    for (const invalid of [
      { ...snapshot },
      copy,
      malformed,
      Object.create(snapshot),
      forged,
      rebound,
      new Proxy(snapshot, {}),
    ]) {
      Object.freeze(invalid)
      expect(() => deriveLocaleView(invalid, {})).toThrow(/Invalid I18nSnapshot/)
      expect(() => withFallbackLocalePack(invalid, zhCN)).toThrow(/Invalid I18nSnapshot/)
    }
  })

  it('keeps scope maps private across stores and historical views', () => {
    const first = deriveLocaleView(createI18nStore().getSnapshot(), { messages: { title: 'first' } })
    const store = createI18nStore()
    const second = deriveLocaleView(store.getSnapshot(), { messages: { title: 'second' } })
    const key = Symbol.for('@opentiny/tiny-robot-core/i18n/snapshot-meta/v1')
    Reflect.get(first, key)?.meta.scopes[0].basePacks.set('zh-CN', { leaked: 'polluted' })
    store.setMessages('zh-CN', { title: 'updated' })
    expect(second.hasMessage('leaked')).toBe(false)
    expect(second.t('title')).toBe('second')
    for (const view of [first, second, store.getSnapshot(), withFallbackLocalePack(second, zhCN)]) {
      expect(Object.getOwnPropertySymbols(view)).toEqual([])
    }
  })

  it('runs cleanly in pure Node no-DOM environment', () => {
    expect(typeof globalThis.window).toBe('undefined')
    expect(typeof globalThis.document).toBe('undefined')
    expect(DEFAULT_LOCALE).toBe('zh-CN')
    expect(DEFAULT_LOCALE_VIEW.locale).toBe('zh-CN')
    expect(DEFAULT_LOCALE_VIEW.dir).toBe('inherit')
    expect(DEFAULT_LOCALE_VIEW.hasExplicitLocale).toBe(false)
    expect(DEFAULT_LOCALE_VIEW.domLang).toBeUndefined()
    expect(DEFAULT_LOCALE_VIEW.domDir).toBeUndefined()
    expect(zhCN.locale).toBe('zh-CN')
    expect(enUS.locale).toBe('en-US')
    expect(Object.isFrozen(zhCN.messages)).toBe(true)
    expect(Object.isFrozen(enUS.messages)).toBe(true)
    expect(DEFAULT_LOCALE_VIEW.hasMessage('nonexistent.key')).toBe(false)
    expect(DEFAULT_LOCALE_VIEW.t('nonexistent.key')).toBe('nonexistent.key')
  })

  it('satisfies shared Core Store invariants (Object.is stability, frozen history, subscription safety)', () => {
    assertCoreStoreInvariants<I18nSnapshot, I18nStore>({
      createUncontrolled: () => createI18nStore({ locale: 'zh-CN', locales: [sampleZhCN, sampleEnUS] }),
      triggerNoop: (store) => {
        store.setLocale('zh-CN')
        store.registerLocale(sampleZhCN)
        store.clearMessages()
        store.setFormats({})
      },
      triggerChange: (store) => {
        store.setLocale('en-US')
      },
      triggerSecondChange: (store) => {
        store.setLocale('zh-CN')
      },
      readValue: (snapshot) => ({
        locale: snapshot.locale,
        placeholder: snapshot.t('sample.placeholder'),
      }),
    })
  })

  it('emits a new snapshot when dictionary changes under the same locale and keeps historical snapshots immutable (I18N-01, I18N-02)', () => {
    const mutablePack = {
      locale: 'en-US',
      messages: {
        modelSelector: {
          placeholder: 'Select model v1',
          searchPlaceholder: 'Search models',
          emptyText: 'No models',
        },
      },
    }

    const store = createI18nStore({ locale: mutablePack })
    const snap1 = store.getSnapshot()
    expect(snap1.locale).toBe('en-US')
    expect(snap1.t('modelSelector.placeholder')).toBe('Select model v1')

    // Host mutates original input object in place -> MUST NOT pollute published snapshot
    mutablePack.messages.modelSelector.placeholder = 'MUTATED'
    expect(snap1.t('modelSelector.placeholder')).toBe('Select model v1')
    expect(store.getSnapshot().t('modelSelector.placeholder')).toBe('Select model v1')

    let notifyCount = 0
    store.subscribe(() => {
      notifyCount += 1
    })

    // Same locale, updated pack via registerLocale -> MUST emit a new snapshot
    store.registerLocale({
      locale: 'en-US',
      messages: {
        modelSelector: {
          placeholder: 'Select model v2',
        },
      },
    })
    const snap2 = store.getSnapshot()
    expect(Object.is(snap2, snap1)).toBe(false)
    expect(notifyCount).toBe(1)
    expect(snap2.locale).toBe('en-US')
    expect(snap2.t('modelSelector.placeholder')).toBe('Select model v2')
    // Historical snapshot remains completely immutable
    expect(snap1.t('modelSelector.placeholder')).toBe('Select model v1')

    // Same locale, setMessages override -> MUST emit a new snapshot and keep old snapshots immutable
    const mutableOverride = { modelSelector: { placeholder: 'Override v3' } }
    store.setMessages('en-US', mutableOverride)
    mutableOverride.modelSelector.placeholder = 'MUTATED_OVERRIDE'
    const snap3 = store.getSnapshot()
    expect(Object.is(snap3, snap2)).toBe(false)
    expect(notifyCount).toBe(2)
    expect(snap3.t('modelSelector.placeholder')).toBe('Override v3')
    expect(snap2.t('modelSelector.placeholder')).toBe('Select model v2')
    expect(snap1.t('modelSelector.placeholder')).toBe('Select model v1')

    // Redundant identical override is a no-op
    store.setMessages('en-US', { modelSelector: { placeholder: 'Override v3' } })
    expect(Object.is(store.getSnapshot(), snap3)).toBe(true)
    expect(notifyCount).toBe(2)
  })

  it('supports layered registerLocale / setMessages leaf deep merge & undefined deletion / clearMessages', () => {
    const store = createI18nStore({ locale: 'en-US', locales: [sampleZhCN, sampleEnUS] })

    // Consecutive setMessages across different namespaces do not clobber each other
    store.setMessages('en-US', { sample: { placeholder: 'Pick a model' } })
    store.setMessages('en-US', { custom: { greeting: 'Hello {name}' } })

    expect(store.getSnapshot().t('sample.placeholder')).toBe('Pick a model')
    expect(store.getSnapshot().t('sample.searchPlaceholder')).toBe('Search models')
    expect(store.getSnapshot().t('custom.greeting', { name: 'World' })).toBe('Hello World')

    // Updating base pack does NOT erase overrides layer
    store.registerLocale({
      locale: 'en-US',
      messages: {
        sample: {
          placeholder: 'Base Placeholder',
          searchPlaceholder: 'Base Search',
          emptyText: 'Base Empty',
        },
      },
    })
    expect(store.getSnapshot().t('sample.placeholder')).toBe('Pick a model')
    expect(store.getSnapshot().t('sample.searchPlaceholder')).toBe('Base Search')

    // Setting a leaf to undefined deletes that override and falls back to base pack
    store.setMessages('en-US', { sample: { placeholder: undefined } })
    expect(store.getSnapshot().t('sample.placeholder')).toBe('Base Placeholder')
    expect(store.getSnapshot().t('custom.greeting', { name: 'World' })).toBe('Hello World')

    // Add zh-CN override and verify clearMessages(locale) only clears specified locale
    store.setMessages('zh-CN', { sample: { placeholder: '自定义中文' } })
    store.clearMessages('en-US')
    expect(store.getSnapshot().hasMessage('custom.greeting')).toBe(false)
    store.setLocale('zh-CN')
    expect(store.getSnapshot().t('sample.placeholder')).toBe('自定义中文')

    // clearMessages() without arguments clears all overrides
    store.clearMessages()
    expect(store.getSnapshot().t('sample.placeholder')).toBe('选择模型')

    // Cross-representation updates & undefined deletions in setMessages (dotted vs nested)
    const crossStore = createI18nStore({
      locale: 'en-US',
      locales: [{ locale: 'en-US', messages: { ui: { title: { short: 'base' }, keep: 'base-keep' } } }],
    })
    crossStore.setMessages('en-US', { ui: { 'title.short': 'A', sibling: 'S' } })
    const snapA = crossStore.getSnapshot()
    expect(snapA.t('ui.title.short')).toBe('A')
    expect(snapA.t('ui.sibling')).toBe('S')

    crossStore.setMessages('en-US', { ui: { title: { short: 'B' } } })
    const snapB = crossStore.getSnapshot()
    expect(snapB.t('ui.title.short')).toBe('B')
    expect(snapB.t('ui.sibling')).toBe('S')
    // Historical snapshot remains immutable
    expect(snapA.t('ui.title.short')).toBe('A')

    crossStore.setMessages('en-US', { ui: { title: { short: undefined } } })
    expect(crossStore.getSnapshot().t('ui.title.short')).toBe('base')
    expect(crossStore.getSnapshot().t('ui.sibling')).toBe('S')

    // Reverse direction: nested -> dotted -> dotted undefined
    crossStore.setMessages('en-US', { ui: { title: { short: 'N1' } } })
    expect(crossStore.getSnapshot().t('ui.title.short')).toBe('N1')
    crossStore.setMessages('en-US', { ui: { 'title.short': 'D2' } })
    expect(crossStore.getSnapshot().t('ui.title.short')).toBe('D2')
    crossStore.setMessages('en-US', { ui: { 'title.short': undefined } })
    expect(crossStore.getSnapshot().t('ui.title.short')).toBe('base')
    expect(crossStore.getSnapshot().t('ui.sibling')).toBe('S')
    // Parameterized check across all dotted/nested segment groupings for ui.title.short
    const groupings: Array<{
      readonly label: string
      readonly make: (val: string | undefined) => Record<string, unknown>
    }> = [
      { label: 'full-nested', make: (val) => ({ ui: { title: { short: val } } }) },
      { label: 'full-flat', make: (val) => ({ 'ui.title.short': val }) },
      { label: 'dotted-prefix', make: (val) => ({ 'ui.title': { short: val } }) },
      { label: 'dotted-suffix', make: (val) => ({ ui: { 'title.short': val } }) },
    ]
    for (const first of groupings) {
      for (const second of groupings) {
        crossStore.clearMessages()
        crossStore.setMessages('en-US', first.make('A') as Parameters<typeof crossStore.setMessages>[1])
        expect(crossStore.getSnapshot().hasMessage('ui.title.short'), `${first.label}->${second.label} init`).toBe(true)
        expect(crossStore.getSnapshot().t('ui.title.short')).toBe('A')

        crossStore.setMessages('en-US', second.make('B') as Parameters<typeof crossStore.setMessages>[1])
        expect(crossStore.getSnapshot().hasMessage('ui.title.short'), `${first.label}->${second.label} update`).toBe(
          true,
        )
        expect(crossStore.getSnapshot().t('ui.title.short')).toBe('B')

        crossStore.setMessages('en-US', second.make('') as Parameters<typeof crossStore.setMessages>[1])
        expect(crossStore.getSnapshot().t('ui.title.short')).toBe('')

        crossStore.setMessages('en-US', second.make(undefined) as Parameters<typeof crossStore.setMessages>[1])
        expect(crossStore.getSnapshot().t('ui.title.short')).toBe('base')
      }
    }
    crossStore.dispose()
  })

  it('composeLocalePacks throws on duplicate namespace/key in dev and merges deterministically with deduped warning in prod', () => {
    const packA: LocalePack = {
      locale: 'en-US',
      messages: {
        modelSelector: { placeholder: 'From A', emptyText: 'Empty A' },
      },
    }
    const packB: LocalePack = {
      locale: 'en-US',
      messages: {
        modelSelector: { placeholder: 'From B', searchPlaceholder: 'Search B' },
      },
    }
    const packC: LocalePack = {
      locale: 'en-US',
      messages: {
        extra: { title: 'Extra' },
      },
    }

    // Disjoint namespaces succeed in dev
    const combined = composeLocalePacks('en-US', [packA, packC], { dev: true })
    expect(Object.isFrozen(combined)).toBe(true)
    expect(Object.isFrozen(combined.messages)).toBe(true)
    expect((combined.messages.extra as Record<string, string>).title).toBe('Extra')

    // Duplicate namespace/key throws in dev
    expect(() => composeLocalePacks('en-US', [packA, packB], { dev: true })).toThrow(/Duplicate locale/)

    // Production merges deterministically in order and deduplicates warnings
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const prod1 = composeLocalePacks('en-US', [packA, packB], { dev: false })
    const prod2 = composeLocalePacks('en-US', [packA, packB], { dev: false })

    const msMessages = prod1.messages.modelSelector as Record<string, string>
    expect(msMessages.placeholder).toBe('From B')
    expect(msMessages.emptyText).toBe('Empty A')
    expect(msMessages.searchPlaceholder).toBe('Search B')
    expect(prod2).toEqual(prod1)
    // Duplicate namespace warning emitted once per unique key
    const dupWarnings = warnSpy.mock.calls.filter((args) => String(args[0]).includes('Duplicate locale'))
    expect(dupWarnings.length).toBe(2) // namespace "modelSelector" + key "modelSelector.placeholder", not doubled on prod2
  })
})
