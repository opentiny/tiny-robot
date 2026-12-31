import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_LOCALE,
  DEFAULT_LOCALE_VIEW,
  buildLocaleFallbackChain,
  composeLocalePacks,
  createDefaultLocaleView,
  createI18nStore,
  createIntlFormatters,
  deriveLocaleView,
  inferLocaleDirection,
  loadAndActivateLocale,
  normalizeLocaleTag,
  resetDevWarnings,
  resolveEffectiveDirection,
  withFallbackLocalePack,
  type I18nSnapshot,
  type I18nStore,
  type LocalePack,
  type MessageKeyOf,
  type TranslatorSnapshot,
  type TranslatorSource,
} from '../src/i18n'
import enUS from '../src/locales/en-US'
import modelSelectorEnUS from '../src/locales/en-US/model-selector'
import modelSelectorZhCN from '../src/locales/zh-CN/model-selector'
import zhCN from '../src/locales/zh-CN'
import { MODEL_SELECTOR_DEFAULTS } from '../src/model-selector/types'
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

function createDeferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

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

  it('derives nested views purely without mutating parent store (I18N-03) and preserves DOM lang/dir contracts', () => {
    const parentStore = createI18nStore({
      locale: 'zh-CN',
      locales: [sampleZhCN, sampleEnUS],
      dir: 'ltr',
    })
    const parentSnap = parentStore.getSnapshot()
    expect(parentSnap.domLang).toBe('zh-CN')
    expect(parentSnap.domDir).toBe('ltr')

    // Child selects non-current registered locale from parent + adds local override
    const childSnap = deriveLocaleView(parentSnap, {
      locale: 'en-US',
      messages: { sample: { placeholder: 'Child Pick' } },
    })

    // Parent is untouched
    expect(parentStore.getSnapshot().locale).toBe('zh-CN')
    expect(parentStore.getSnapshot().t('sample.placeholder')).toBe('选择模型')

    // Child uses parent's en-US pack + local override, inherits parent dir when omitted
    expect(childSnap.locale).toBe('en-US')
    expect(childSnap.domLang).toBe('en-US')
    expect(childSnap.dir).toBe('ltr')
    expect(childSnap.domDir).toBe('ltr')
    expect(childSnap.t('sample.placeholder')).toBe('Child Pick')
    expect(childSnap.t('sample.searchPlaceholder')).toBe('Search models')

    // Parent updates en-US resource -> re-derived child receives update on un-overridden leaves
    parentStore.setMessages('en-US', { sample: { searchPlaceholder: 'Parent Updated Search' } })
    const updatedChildSnap = deriveLocaleView(parentStore.getSnapshot(), {
      locale: 'en-US',
      messages: { sample: { placeholder: 'Child Pick' } },
    })
    expect(updatedChildSnap.t('sample.placeholder')).toBe('Child Pick')
    expect(updatedChildSnap.t('sample.searchPlaceholder')).toBe('Parent Updated Search')

    // Explicit dir="inherit" omits domDir even under a parent with dir="ltr"
    const resetDirSnap = deriveLocaleView(parentSnap, { dir: 'inherit' })
    expect(resetDirSnap.dir).toBe('inherit')
    expect(resetDirSnap.domDir).toBeUndefined()

    // Scope with ONLY dir="rtl" or ONLY messages does NOT write domLang
    const dirOnlySnap = deriveLocaleView(DEFAULT_LOCALE_VIEW, { dir: 'rtl' })
    expect(dirOnlySnap.domLang).toBeUndefined()
    expect(dirOnlySnap.domDir).toBe('rtl')

    const messagesOnlySnap = deriveLocaleView(DEFAULT_LOCALE_VIEW, {
      messages: { sample: { placeholder: 'Custom' } },
    })
    expect(messagesOnlySnap.domLang).toBeUndefined()
    expect(messagesOnlySnap.domDir).toBeUndefined()
    expect(messagesOnlySnap.t('sample.placeholder')).toBe('Custom')

    // dir="auto" resolves rtl for Arabic and ltr for English
    const arAutoSnap = deriveLocaleView(DEFAULT_LOCALE_VIEW, { locale: 'ar-SA', dir: 'auto' })
    expect(arAutoSnap.domLang).toBe('ar-SA')
    expect(arAutoSnap.domDir).toBe('rtl')
    expect(inferLocaleDirection('he-IL')).toBe('rtl')
    expect(inferLocaleDirection('zh-Hans-CN')).toBe('ltr')
    expect(resolveEffectiveDirection('auto', 'en-US')).toBe('ltr')
    expect(resolveEffectiveDirection('inherit', 'ar-SA')).toBeUndefined()
  })

  it('normalizes BCP 47 tags tolerantly, preserves -u-* extensions, handles invalid tags safely, and builds script-aware cycle-safe fallback chains', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    expect(normalizeLocaleTag('en_us')).toEqual({ valid: true, baseLocale: 'en-US', formatLocale: 'en-US' })
    expect(normalizeLocaleTag('zh_hant')).toEqual({ valid: true, baseLocale: 'zh-Hant', formatLocale: 'zh-Hant' })
    expect(normalizeLocaleTag('en_us-u-ca-gregory')).toEqual({
      valid: true,
      baseLocale: 'en-US',
      formatLocale: 'en-US-u-ca-gregory',
    })

    // Explicit invalid locale warns once (deduped) and falls back safely
    expect(normalizeLocaleTag('not a locale!!', { devWarnings: true })).toEqual({
      valid: false,
      baseLocale: 'zh-CN',
      formatLocale: 'zh-CN',
    })
    expect(normalizeLocaleTag('not a locale!!', { devWarnings: true })).toEqual({
      valid: false,
      baseLocale: 'zh-CN',
      formatLocale: 'zh-CN',
    })
    expect(warnSpy).toHaveBeenCalledTimes(1)

    // DOM invalid locale falls back silently without warning
    warnSpy.mockClear()
    expect(normalizeLocaleTag('bad!!!dom', { source: 'dom', devWarnings: true })).toEqual({
      valid: false,
      baseLocale: 'zh-CN',
      formatLocale: 'zh-CN',
    })
    expect(warnSpy).not.toHaveBeenCalled()

    // Script-aware safe fallback chains
    expect(buildLocaleFallbackChain('en-GB')).toEqual(['en-GB', 'en', 'en-US', 'zh-CN'])
    expect(buildLocaleFallbackChain('zh-HK')).toEqual(['zh-HK', 'zh-Hant', 'zh-TW', 'zh-CN'])
    expect(buildLocaleFallbackChain('zh-MO')).toEqual(['zh-MO', 'zh-Hant', 'zh-TW', 'zh-CN'])
    expect(buildLocaleFallbackChain('zh-SG')).toEqual(['zh-SG', 'zh-Hans', 'zh-CN'])
    // Explicit Hant/Hans overrides region
    expect(buildLocaleFallbackChain('zh-Hant-SG')).toEqual(['zh-Hant-SG', 'zh-Hant', 'zh-TW', 'zh-CN'])
    expect(buildLocaleFallbackChain('zh-Hans-HK')).toEqual(['zh-Hans-HK', 'zh-Hans', 'zh-CN'])
    // Non-zh script does not cross script
    expect(buildLocaleFallbackChain('sr-Cyrl-RS')).toEqual(['sr-Cyrl-RS', 'sr-Cyrl', 'zh-CN'])

    // Cycle detection in fallbackMap
    expect(
      buildLocaleFallbackChain('fr-CA', {
        fallbackMap: {
          'fr-CA': 'fr-BE',
          'fr-BE': ['fr-CA', 'en-GB'],
        },
      }),
    ).toEqual(['fr-CA', 'fr-BE', 'en-GB', 'fr', 'en', 'en-US', 'zh-CN'])

    // Invalid explicit locale on store does not crash and does not write domLang
    const badStore = createI18nStore({ locale: 'invalid@@tag', devWarnings: true })
    expect(badStore.getSnapshot().locale).toBe('zh-CN')
    expect(badStore.getSnapshot().domLang).toBeUndefined()
  })

  it('returns raw key with deduped dev warning on missing key, or throws in strict mode', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const store = createI18nStore({ locale: 'en-US', locales: [enUS], devWarnings: true })

    expect(store.getSnapshot().t('missing.namespace.key')).toBe('missing.namespace.key')
    expect(store.getSnapshot().t('missing.namespace.key')).toBe('missing.namespace.key')
    expect(warnSpy).toHaveBeenCalledTimes(1)

    const strictStore = createI18nStore({
      locale: 'en-US',
      locales: [enUS],
      missingKeyBehavior: 'throw',
    })
    expect(() => strictStore.getSnapshot().t('missing.strict.key')).toThrow(/Missing translation key/)
  })

  it('separates pluralization locale (matched message locale) from formatLocale (I18N-05) and supports interpolation, ordinals, functions, and Intl formatters', () => {
    // In French (fr-FR), Intl.PluralRules selects 'one' for 0 and 1.
    // In English (en-US), Intl.PluralRules selects 'other' for 0 and 'one' for 1.
    // Here active locale is fr-FR (formatLocale de-DE), while the matched plural message comes from en-US!
    const enPluralPack: LocalePack = {
      locale: 'en-US',
      messages: {
        items: {
          count: {
            plural: 'count',
            forms: {
              one: '{count} item',
              other: '{count} items',
            },
          },
          withZero: {
            plural: 'count',
            forms: {
              zero: 'No items',
              one: '{count} item',
              other: '{count} items',
            },
          },
          rank: {
            plural: 'n',
            type: 'ordinal',
            forms: {
              one: '{n}st',
              two: '{n}nd',
              few: '{n}rd',
              other: '{n}th',
            },
          },
          dynamic: (params, ctx) => `${ctx.locale}|${ctx.formatLocale}|${ctx.formatNumber(Number(params.val))}`,
        },
      },
    }

    const fixedNow = () => Date.UTC(2026, 0, 15, 12, 30, 0)
    const store = createI18nStore({
      locale: 'fr-FR',
      fallbackLocale: 'en-US',
      locales: [enPluralPack],
      formats: {
        formatLocale: 'de-DE',
        timeZone: 'UTC',
        now: fixedNow,
      },
    })

    const snap = store.getSnapshot()
    // Matched message is in en-US -> 0 MUST use en-US plural category ('other' -> "0 items"), NOT fr-FR ('one' -> "0 item")!
    expect(snap.t('items.count', { count: 0 })).toBe('0 items')
    expect(snap.t('items.count', { count: 1 })).toBe('1 item')
    expect(snap.t('items.count', { count: 2 })).toBe('2 items')
    expect(snap.t('items.withZero', { count: 0 })).toBe('No items')
    expect(snap.t('items.rank', { n: 1 })).toBe('1st')
    expect(snap.t('items.rank', { n: 2 })).toBe('2nd')
    expect(snap.t('items.rank', { n: 3 })).toBe('3rd')
    expect(snap.t('items.rank', { n: 4 })).toBe('4th')

    // Function message receives matched locale + formatLocale (de-DE uses '.' for thousands separator)
    expect(snap.t('items.dynamic', { val: 1234.5 })).toBe(
      `en-US|de-DE|${new Intl.NumberFormat('de-DE').format(1234.5)}`,
    )

    // Formatters use formatLocale + injectable timeZone + now
    expect(snap.formatNumber(1234.5)).toBe(new Intl.NumberFormat('de-DE').format(1234.5))
    expect(snap.formatDate(fixedNow(), { hour: '2-digit', minute: '2-digit', hour12: false })).toBe('12:30')
    expect(snap.formatList(['A', 'B'], { type: 'conjunction' })).toBe(
      new Intl.ListFormat('de-DE', { type: 'conjunction' }).format(['A', 'B']),
    )
    expect(snap.now()).toBe(fixedNow())

    // setFormats publishes a new snapshot with updated timeZone
    store.setFormats({ formatLocale: 'en-US', timeZone: 'Asia/Shanghai', now: fixedNow })
    const nextSnap = store.getSnapshot()
    expect(Object.is(nextSnap, snap)).toBe(false)
    expect(nextSnap.formatDate(fixedNow(), { hour: '2-digit', minute: '2-digit', hour12: false })).toBe('20:30')
  })

  it('integrates Tier 2 versioned TranslatorSource without double-interpolating and preserves historical snapshots', () => {
    let currentTranslatorSnap: TranslatorSnapshot = Object.freeze({
      version: 1,
      resolve(key: string) {
        if (key === 'sample.placeholder') {
          // Literal braces returned by external translator MUST NOT be re-interpolated by Core
          return 'External {literal} v1'
        }
        return undefined
      },
    })
    const translatorListeners = new Set<() => void>()
    const translator: TranslatorSource = {
      getSnapshot: () => currentTranslatorSnap,
      subscribe(listener) {
        translatorListeners.add(listener)
        return () => translatorListeners.delete(listener)
      },
    }

    const store = createI18nStore({ locale: 'en-US', locales: [sampleEnUS], translator })
    const snap1 = store.getSnapshot()
    expect(snap1.t('sample.placeholder', { literal: 'SHOULD_NOT_REPLACE' })).toBe('External {literal} v1')
    // Returning undefined falls back to Core pack
    expect(snap1.t('sample.searchPlaceholder')).toBe('Search models')

    // Update translator version
    currentTranslatorSnap = Object.freeze({
      version: 2,
      resolve(key: string) {
        if (key === 'sample.placeholder') {
          return 'External v2'
        }
        return undefined
      },
    })
    for (const l of translatorListeners) l()

    const snap2 = store.getSnapshot()
    expect(Object.is(snap2, snap1)).toBe(false)
    expect(snap2.t('sample.placeholder')).toBe('External v2')
    // Historical snapshot still uses version 1 translator
    expect(snap1.t('sample.placeholder')).toBe('External {literal} v1')

    // Explicit scope override takes precedence over translator
    store.setMessages('en-US', { sample: { placeholder: 'Local Override' } })
    expect(store.getSnapshot().t('sample.placeholder')).toBe('Local Override')

    store.dispose()
    expect(translatorListeners.size).toBe(0)
  })

  it('scopes TranslatorSnapshot with declared locale to its normalized candidate locale across setLocale and derived child views', () => {
    const enTranslatorSnap: TranslatorSnapshot = Object.freeze({
      version: 1,
      locale: 'en_us',
      resolve(key: string) {
        if (key === 'sample.placeholder') return 'Translator English'
        return undefined
      },
    })
    const translator: TranslatorSource = {
      getSnapshot: () => enTranslatorSnap,
      subscribe: () => () => undefined,
    }

    const store = createI18nStore({
      locale: 'en-US',
      locales: [sampleZhCN, sampleEnUS],
      translator,
    })

    // Matches when active locale is en-US (normalized from en_us)
    expect(store.getSnapshot().t('sample.placeholder')).toBe('Translator English')

    // Child view locked to zh-CN must NOT be hijacked by parent's en-US translator
    const zhChild = deriveLocaleView(store.getSnapshot(), { locale: 'zh-CN' })
    expect(zhChild.t('sample.placeholder')).toBe('选择模型')

    // Direct setLocale('zh-CN') must resolve zh-CN dictionary instead of en-US translator
    store.setLocale('zh-CN')
    expect(store.getSnapshot().t('sample.placeholder')).toBe('选择模型')

    // Fallback chain matching en-US (e.g. en-GB -> en -> en-US) still uses en-US translator
    const gbChild = deriveLocaleView(store.getSnapshot(), { locale: 'en-GB' })
    expect(gbChild.t('sample.placeholder')).toBe('Translator English')

    store.dispose()
  })

  it('syncs TranslatorSource snapshots initialized silently during subscribe() without double-publishing', () => {
    const snapV1: TranslatorSnapshot = Object.freeze({
      version: 1,
      resolve: (key: string) => (key === 'ui.title' ? 'Title v1' : undefined),
    })
    const snapV2: TranslatorSnapshot = Object.freeze({
      version: 2,
      resolve: (key: string) => (key === 'ui.title' ? 'Title v2' : undefined),
    })
    const snapV3: TranslatorSnapshot = Object.freeze({
      version: 3,
      resolve: (key: string) => (key === 'ui.title' ? 'Title v3' : undefined),
    })

    // Silent update from v1 -> v2 inside subscribe() before registering listener
    let current = snapV1
    const listeners = new Set<() => void>()
    const silentSource: TranslatorSource = {
      getSnapshot: () => current,
      subscribe(listener) {
        current = snapV2
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
    }

    const store = createI18nStore({ locale: 'en-US', translator: silentSource })
    const initial = store.getSnapshot()
    expect(initial.t('ui.title')).toBe('Title v2')

    // Subsequent updates and dispose continue to work
    current = snapV3
    for (const l of listeners) l()
    expect(store.getSnapshot().t('ui.title')).toBe('Title v3')
    expect(initial.t('ui.title')).toBe('Title v2')

    store.dispose()
    expect(listeners.size).toBe(0)

    // Synchronous notification during subscribe() does not double-publish the same version
    let syncCurrent = snapV1
    const syncSource: TranslatorSource = {
      getSnapshot: () => syncCurrent,
      subscribe(listener) {
        syncCurrent = snapV2
        listener()
        return () => undefined
      },
    }
    const syncStore = createI18nStore({ locale: 'en-US', translator: syncSource })
    expect(syncStore.getSnapshot().t('ui.title')).toBe('Title v2')
    expect(syncStore.getSnapshot().version).toBe(initial.version)
    syncStore.dispose()

    // Failing post-subscribe getSnapshot() rolls back the translator subscription with 0 active listeners
    let failingListeners = 0
    let snapReads = 0
    const failingTranslator: TranslatorSource = {
      getSnapshot: () => {
        snapReads += 1
        if (snapReads >= 2) {
          throw new Error('translator snapshot failed after subscribe')
        }
        return snapV1
      },
      subscribe(listener) {
        failingListeners += 1
        // Synchronous notify before unsub is stored must not bypass rollback
        listener()
        return () => {
          failingListeners -= 1
        }
      },
    }
    expect(() => createI18nStore({ locale: 'en-US', translator: failingTranslator })).toThrow(
      'translator snapshot failed after subscribe',
    )
    expect(failingListeners).toBe(0)
  })

  it('aborts async commit when pack.messages getter re-entrantly calls setLocale or dispose', async () => {
    const store1 = createI18nStore({
      locale: 'zh-CN',
      locales: [sampleZhCN, { locale: 'ja-JP', messages: { sample: { placeholder: 'モデルを選択' } } }],
    })
    const reentrantSwitchPack: LocalePack = {
      locale: 'fr-FR',
      get messages() {
        store1.setLocale('ja-JP')
        return { sample: { placeholder: 'Choisir' } }
      },
    }
    expect(await loadAndActivateLocale(store1, 'fr-FR', async () => reentrantSwitchPack)).toBe(false)
    expect(store1.getSnapshot().locale).toBe('ja-JP')
    expect(store1.getSnapshot().t('sample.placeholder')).toBe('モデルを選択')
    // Stale fr-FR pack was NOT registered
    expect(deriveLocaleView(store1.getSnapshot(), { locale: 'fr-FR' }).t('sample.placeholder')).toBe('选择模型')
    store1.dispose()

    const store2 = createI18nStore({ locale: 'zh-CN', locales: [sampleZhCN] })
    const beforeDispose = store2.getSnapshot()
    const reentrantDisposePack: LocalePack = {
      locale: 'fr-FR',
      get messages() {
        store2.dispose()
        return { sample: { placeholder: 'Choisir' } }
      },
    }
    expect(await loadAndActivateLocale(store2, 'fr-FR', async () => reentrantDisposePack)).toBe(false)
    expect(Object.is(store2.getSnapshot(), beforeDispose)).toBe(true)
    expect(store2.getSnapshot().locale).toBe('zh-CN')
  })

  it('preserves explicit non-Han Chinese scripts (e.g. zh-Latn-HK / zh-Latn-CN) without cross-script Han fallback', () => {
    expect(buildLocaleFallbackChain('zh-Latn-HK', { fallbackLocale: 'en-US' })).toEqual([
      'zh-Latn-HK',
      'zh-Latn',
      'en-US',
      'en',
      'zh-CN',
    ])
    expect(buildLocaleFallbackChain('zh-Latn-CN', { fallbackLocale: 'en-US' })).toEqual([
      'zh-Latn-CN',
      'zh-Latn',
      'en-US',
      'en',
      'zh-CN',
    ])
    // Existing Hans/Hant and region rules remain intact
    expect(buildLocaleFallbackChain('zh-HK')).toEqual(['zh-HK', 'zh-Hant', 'zh-TW', 'zh-CN'])
    expect(buildLocaleFallbackChain('zh-Hans-HK')).toEqual(['zh-Hans-HK', 'zh-Hans', 'zh-CN'])

    const storeWithLatn = createI18nStore({
      locale: 'zh-Latn-HK',
      fallbackLocale: 'en-US',
      locales: [
        { locale: 'zh-Latn', messages: { ui: { title: 'Pinyin Title' } } },
        { locale: 'zh-Hant', messages: { ui: { title: '繁體標題' } } },
        { locale: 'en-US', messages: { ui: { title: 'English Title' } } },
      ],
    })
    expect(storeWithLatn.getSnapshot().t('ui.title')).toBe('Pinyin Title')
    storeWithLatn.dispose()

    const storeWithoutLatn = createI18nStore({
      locale: 'zh-Latn-HK',
      fallbackLocale: 'en-US',
      locales: [
        { locale: 'zh-Hant', messages: { ui: { title: '繁體標題' } } },
        { locale: 'en-US', messages: { ui: { title: 'English Title' } } },
      ],
    })
    expect(storeWithoutLatn.getSnapshot().t('ui.title')).toBe('English Title')
    storeWithoutLatn.dispose()
  })

  it('detects flat-vs-nested duplicate keys in composeLocalePacks in both orders', () => {
    const flatPack: LocalePack = { locale: 'en-US', messages: { 'ui.title': 'Flat A' } }
    const nestedPack: LocalePack = { locale: 'en-US', messages: { ui: { title: 'Nested B', sub: 'Keep' } } }

    // Development throws in both orders
    expect(() => composeLocalePacks('en-US', [flatPack, nestedPack], { dev: true })).toThrow(
      /Duplicate locale key "ui\.title"/,
    )
    expect(() => composeLocalePacks('en-US', [nestedPack, flatPack], { dev: true })).toThrow(
      /Duplicate locale key "ui\.title"/,
    )

    // Production warns and lets the later pack win deterministically in both orders
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const flatThenNested = composeLocalePacks('en-US', [flatPack, nestedPack], { dev: false })
    const store1 = createI18nStore({ locale: flatThenNested })
    expect(store1.getSnapshot().t('ui.title')).toBe('Nested B')
    expect(store1.getSnapshot().t('ui.sub')).toBe('Keep')
    store1.dispose()

    const nestedThenFlat = composeLocalePacks('en-US', [nestedPack, flatPack], { dev: false })
    const store2 = createI18nStore({ locale: nestedThenFlat })
    expect(store2.getSnapshot().t('ui.title')).toBe('Flat A')
    expect(store2.getSnapshot().t('ui.sub')).toBe('Keep')
    store2.dispose()

    // Single flat-key pack still resolves cleanly
    const soloFlat = composeLocalePacks('en-US', [flatPack], { dev: true })
    const store3 = createI18nStore({ locale: soloFlat })
    expect(store3.getSnapshot().t('ui.title')).toBe('Flat A')
    store3.dispose()

    expect(warnSpy).toHaveBeenCalledTimes(1)

    // Shared namespace with nested dotted collision must preserve sibling keys regardless of property order
    const baseNested: LocalePack = { locale: 'en-US', messages: { ui: { title: { short: 'A' } } } }
    const dottedFirst: LocalePack = {
      locale: 'en-US',
      messages: { ui: { 'title.short': 'B', cancel: 'Cancel' } },
    }
    const cancelFirst: LocalePack = {
      locale: 'en-US',
      messages: { ui: { cancel: 'Cancel', 'title.short': 'B' } },
    }

    for (const secondPack of [dottedFirst, cancelFirst]) {
      const mergedProd = composeLocalePacks('en-US', [baseNested, secondPack], { dev: false })
      const storeProd = createI18nStore({ locale: mergedProd })
      expect(storeProd.getSnapshot().t('ui.cancel')).toBe('Cancel')
      expect(storeProd.getSnapshot().t('ui.title.short')).toBe('B')
      storeProd.dispose()
    }

    // Replacing a leaf with a subtree must invalidate the old leaf index so a later flat key does not delete the subtree
    const p1: LocalePack = { locale: 'en-US', messages: { ui: { title: 'A' } } }
    const p2: LocalePack = { locale: 'en-US', messages: { ui: { title: { short: 'B', long: 'Long B' } } } }
    const p3: LocalePack = { locale: 'en-US', messages: { 'ui.title': 'C' } }

    const allAtOnce = composeLocalePacks('en-US', [p1, p2, p3], { dev: false })
    const twoStage = composeLocalePacks('en-US', [composeLocalePacks('en-US', [p1, p2], { dev: false }), p3], {
      dev: false,
    })
    for (const composed of [allAtOnce, twoStage]) {
      const storeComposed = createI18nStore({ locale: composed })
      expect(storeComposed.getSnapshot().t('ui.title')).toBe('C')
      expect(storeComposed.getSnapshot().t('ui.title.short')).toBe('B')
      expect(storeComposed.getSnapshot().t('ui.title.long')).toBe('Long B')
      storeComposed.dispose()
    }

    // Replacing a nested subtree with a leaf must NOT invalidate an unrelated root-level flat key's leaf index
    const q1: LocalePack = { locale: 'en-US', messages: { 'ui.title.short': 'old', ui: { title: { long: 'Long' } } } }
    const q2: LocalePack = { locale: 'en-US', messages: { ui: { title: 'Title' } } }
    const q3: LocalePack = { locale: 'en-US', messages: { ui: { title: { short: 'new' } } } }

    const qAllAtOnce = composeLocalePacks('en-US', [q1, q2, q3], { dev: false })
    const qTwoStage = composeLocalePacks('en-US', [composeLocalePacks('en-US', [q1, q2], { dev: false }), q3], {
      dev: false,
    })
    for (const composed of [qAllAtOnce, qTwoStage]) {
      const storeQ = createI18nStore({ locale: composed })
      expect(storeQ.getSnapshot().t('ui.title.short')).toBe('new')
      storeQ.dispose()
    }

    // Replacing a nested subtree with a leaf must also evict any coexisting flat leaf at the same path
    const r1: LocalePack = { locale: 'en-US', messages: { 'ui.title': 'old', ui: { title: { short: 'S' } } } }
    const r2: LocalePack = { locale: 'en-US', messages: { ui: { title: 'new' } } }
    const rMerged = composeLocalePacks('en-US', [r1, r2], { dev: false })
    const storeR = createI18nStore({ locale: rMerged })
    expect(storeR.getSnapshot().t('ui.title')).toBe('new')
    storeR.dispose()
  })

  it('handles async loadAndActivateLocale races (helper/helper, helper/direct-setLocale, helper/concurrent-setMessages, failure, dispose)', async () => {
    // 1. helper vs helper: slower earlier request resolves after newer request -> stale discarded
    const store1 = createI18nStore({ locale: 'zh-CN', locales: [sampleZhCN] })
    const slowEn = createDeferred<LocalePack>()
    const fastJa = createDeferred<LocalePack>()

    const pEn = loadAndActivateLocale(store1, 'en-US', () => slowEn.promise)
    const pJa = loadAndActivateLocale(store1, 'ja-JP', () => fastJa.promise)

    // While loading, old complete locale stays active
    expect(store1.getSnapshot().locale).toBe('zh-CN')
    expect(store1.getSnapshot().t('sample.placeholder')).toBe('选择模型')

    fastJa.resolve({
      locale: 'ja-JP',
      messages: { sample: { placeholder: 'モデルを選択' } },
    })
    expect(await pJa).toBe(true)
    expect(store1.getSnapshot().locale).toBe('ja-JP')
    expect(store1.getSnapshot().t('sample.placeholder')).toBe('モデルを選択')

    slowEn.resolve(sampleEnUS)
    expect(await pEn).toBe(false)
    expect(store1.getSnapshot().locale).toBe('ja-JP')
    expect(store1.getSnapshot().t('sample.placeholder')).toBe('モデルを選択')

    // 2. helper vs direct setLocale (even to the same active locale!)
    const store2 = createI18nStore({ locale: 'zh-CN', locales: [sampleZhCN] })
    const pendingEn = createDeferred<LocalePack>()
    const pPending = loadAndActivateLocale(store2, 'en-US', () => pendingEn.promise)
    // Direct setLocale advances activationGeneration even though locale is still 'zh-CN'
    store2.setLocale('zh-CN')
    pendingEn.resolve(sampleEnUS)
    expect(await pPending).toBe(false)
    expect(store2.getSnapshot().locale).toBe('zh-CN')

    // 3. helper vs concurrent setMessages -> overrides preserved when async pack commits into base layer
    const store3 = createI18nStore({ locale: 'zh-CN', locales: [sampleZhCN] })
    const deferredEn = createDeferred<LocalePack>()
    const pConcurrent = loadAndActivateLocale(store3, 'en-US', () => deferredEn.promise)
    store3.setMessages('en-US', { sample: { placeholder: 'Custom Concurrent Override' } })
    deferredEn.resolve(sampleEnUS)
    expect(await pConcurrent).toBe(true)
    expect(store3.getSnapshot().locale).toBe('en-US')
    expect(store3.getSnapshot().t('sample.placeholder')).toBe('Custom Concurrent Override')
    expect(store3.getSnapshot().t('sample.searchPlaceholder')).toBe('Search models')

    // 4. loader failure preserves previous locale and rethrows
    const store4 = createI18nStore({ locale: 'zh-CN', locales: [sampleZhCN] })
    await expect(
      loadAndActivateLocale(store4, 'en-US', async () => {
        throw new Error('network failed')
      }),
    ).rejects.toThrow('network failed')
    expect(store4.getSnapshot().locale).toBe('zh-CN')
    expect(store4.getSnapshot().t('sample.placeholder')).toBe('选择模型')

    // 5. dispose while async load in flight discards result
    const store5 = createI18nStore({ locale: 'zh-CN', locales: [sampleZhCN] })
    const deferredDispose = createDeferred<LocalePack>()
    const pDispose = loadAndActivateLocale(store5, 'en-US', () => deferredDispose.promise)
    store5.dispose()
    deferredDispose.resolve(sampleEnUS)
    expect(await pDispose).toBe(false)
    expect(store5.getSnapshot().locale).toBe('zh-CN')
    // Already disposed store immediately resolves false
    expect(await loadAndActivateLocale(store5, 'en-US', async () => sampleEnUS)).toBe(false)
  })

  it('keeps ModelSelector packs frozen and exposes the same defaults through the aggregate locales', () => {
    for (const [pack, aggregate] of [
      [modelSelectorZhCN, zhCN],
      [modelSelectorEnUS, enUS],
    ] as const) {
      expect(Object.isFrozen(pack.messages.modelSelector)).toBe(true)
      expect(aggregate.messages.modelSelector).toEqual(pack.messages.modelSelector)
    }
    expect(DEFAULT_LOCALE_VIEW.t('modelSelector.placeholder')).toBe('选择模型')
    expect({
      placeholder: MODEL_SELECTOR_DEFAULTS.placeholder,
      searchPlaceholder: MODEL_SELECTOR_DEFAULTS.searchPlaceholder,
      emptyText: MODEL_SELECTOR_DEFAULTS.emptyText,
    }).toEqual(modelSelectorZhCN.messages.modelSelector)
    const store = createI18nStore({ locale: enUS })
    const before = store.getSnapshot()
    store.setMessages('en-US', { modelSelector: { placeholder: '' } })
    expect(store.getSnapshot().t('modelSelector.placeholder')).toBe('')
    expect(store.getSnapshot().t('modelSelector.searchPlaceholder')).toBe('Search models')
    expect(before.t('modelSelector.placeholder')).toBe('Select model')
  })

  it('memoizes withFallbackLocalePack and exposes base locale packs', () => {
    expect(zhCN.locale).toBe('zh-CN')
    expect(enUS.locale).toBe('en-US')

    const extraFallback: LocalePack = {
      locale: 'zh-CN',
      messages: {
        extraComponent: { label: '额外默认中文' },
      },
    }
    const baseView = createDefaultLocaleView(sampleZhCN)
    const wrapped1 = withFallbackLocalePack(baseView, extraFallback)
    const wrapped2 = withFallbackLocalePack(baseView, extraFallback)
    expect(Object.is(wrapped1, wrapped2)).toBe(true)
    expect(wrapped1.t('extraComponent.label')).toBe('额外默认中文')
    expect(wrapped1.t('sample.placeholder')).toBe('选择模型')
  })

  it('covers edge cases across normalization, fallback chains, formatting, equality, derivation, and disposed stores', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    // Empty / non-string locale tags
    expect(normalizeLocaleTag('', { devWarnings: true }).valid).toBe(false)
    expect(normalizeLocaleTag(undefined).valid).toBe(false)
    expect(normalizeLocaleTag(null).valid).toBe(false)
    expect(normalizeLocaleTag('zh-CN-x-private', { devWarnings: true })).toEqual({
      valid: true,
      baseLocale: 'zh-CN',
      formatLocale: 'zh-CN-x-private',
    })

    // Additional fallback chains: zh-TW, zh, zh-CN, fr-CA, non-zh script, invalid fallbackMap entries
    expect(buildLocaleFallbackChain('zh-TW')).toEqual(['zh-TW', 'zh-Hant', 'zh-CN'])
    expect(buildLocaleFallbackChain('zh')).toEqual(['zh', 'zh-Hans', 'zh-CN'])
    expect(buildLocaleFallbackChain('zh-CN')).toEqual(['zh-CN', 'zh-Hans'])
    expect(buildLocaleFallbackChain('fr-CA')).toEqual(['fr-CA', 'fr', 'zh-CN'])
    expect(
      buildLocaleFallbackChain('de-AT', {
        fallbackMap: { 'bad!!': 'en-US', 'de-AT': ['bad!!', 'de-DE'] },
        fallbackLocale: 'en-GB',
      }),
    ).toEqual(['de-AT', 'de-DE', 'de', 'en-GB', 'en', 'en-US', 'zh-CN'])

    // Plural edge cases: non-finite count falls back to other; missing placeholder stays intact; plural equality
    const pluralPackA: LocalePack = {
      locale: 'en-US',
      messages: {
        'flat.dotted': 'Flat {missing} {val}',
        count: {
          plural: 'n',
          forms: { one: '{n} one', other: '{n} many' },
        },
      },
    }
    const pluralPackB: LocalePack = {
      locale: 'en-US',
      messages: {
        'flat.dotted': 'Flat {missing} {val}',
        count: {
          plural: 'n',
          forms: { one: '{n} one', other: '{n} many' },
        },
      },
    }
    const store = createI18nStore({
      locale: pluralPackA,
      messages: { extra: { a: 'A' } },
      formats: { formatLocale: 'en-US', timeZone: 'UTC' },
      devWarnings: true,
    })
    const snapA = store.getSnapshot()
    expect(snapA.t('flat.dotted', { val: 42 })).toBe('Flat {missing} 42')
    expect(snapA.t('count', { n: 'not-a-number' })).toBe('not-a-number many')
    expect(snapA.t('extra.a')).toBe('A')

    // Equal plural pack registration is a no-op
    store.registerLocale(pluralPackB)
    expect(Object.is(store.getSnapshot(), snapA)).toBe(true)

    // Different plural form triggers update
    store.registerLocale({
      locale: 'en-US',
      messages: {
        count: { plural: 'n', forms: { one: '{n} single', other: '{n} many' } },
      },
    })
    expect(Object.is(store.getSnapshot(), snapA)).toBe(false)

    // setLocale with LocalePack & invalid inputs
    store.setLocale(sampleEnUS)
    expect(store.getSnapshot().t('sample.placeholder')).toBe('Select model')
    store.setLocale('bad!!tag')
    expect(store.getSnapshot().locale).toBe('zh-CN')
    store.registerLocale({ locale: 'bad!!tag', messages: {} })
    store.setMessages('bad!!tag', { a: 'b' })
    store.clearMessages('bad!!tag')
    store.clearMessages('ja-JP')

    // deriveLocaleView with LocalePack, locales, formats, fallbackLocale, fallbackMap, and invalid locale
    const derivedPack = deriveLocaleView(DEFAULT_LOCALE_VIEW, {
      locale: enUS,
      locales: [zhCN],
      formats: { formatLocale: 'en-GB', timeZone: 'UTC', now: () => 1000 },
      fallbackLocale: 'en-US',
      fallbackMap: { 'en-US': 'en-GB' },
    })
    expect(derivedPack.locale).toBe('en-US')
    expect(derivedPack.formatLocale).toBe('en-GB')
    expect(derivedPack.now()).toBe(1000)

    const derivedInvalid = deriveLocaleView(DEFAULT_LOCALE_VIEW, {
      locale: 'bad!!tag',
      devWarnings: true,
    })
    expect(derivedInvalid.locale).toBe('zh-CN')
    expect(derivedInvalid.domLang).toBeUndefined()

    // Invalid snapshot throws in deriveLocaleView; foreign store throws in loadAndActivateLocale
    expect(() => deriveLocaleView({} as I18nSnapshot, {})).toThrow(/Invalid I18nSnapshot/)
    await expect(loadAndActivateLocale({} as I18nStore, 'en-US', async () => enUS)).rejects.toThrow(
      /requires an I18nStore/,
    )

    // Disposed store commands are safe no-ops
    const beforeDispose = store.getSnapshot()
    store.dispose()
    store.dispose()
    const unsub = store.subscribe(() => undefined)
    unsub()
    store.setLocale('en-US')
    store.registerLocale(enUS)
    store.setMessages('en-US', { a: '1' })
    store.clearMessages()
    store.setFormats({ timeZone: 'UTC' })
    expect(Object.is(store.getSnapshot(), beforeDispose)).toBe(true)
    expect(warnSpy).toHaveBeenCalled()
  })

  it('supports TypeScript interface schemas in MessageKeyOf', () => {
    interface InterfaceSchema {
      ui: {
        title: string
        nested: {
          confirm: string
        }
      }
    }

    const validKey: MessageKeyOf<InterfaceSchema> = 'ui.nested.confirm'
    const otherKey: MessageKeyOf<InterfaceSchema> = 'ui.title'
    expect([validKey, otherKey]).toEqual(['ui.nested.confirm', 'ui.title'])
  })

  it('does not collide cached Intl formatters when options use inherited or non-enumerable properties', () => {
    const formatters = createIntlFormatters('en-US', 'UTC')

    // Prime default cache
    expect(formatters.formatNumber(12)).toBe('12')

    // Inherited properties must match fresh Intl.NumberFormat
    const inheritedCurrency = Object.create({ style: 'currency', currency: 'USD' }) as Intl.NumberFormatOptions
    expect(formatters.formatNumber(12, inheritedCurrency)).toBe('$12.00')

    // Reverse check: default call still produces plain number
    expect(formatters.formatNumber(12)).toBe('12')

    // Non-enumerable own property must not collide with empty options
    const nonEnumerablePercent: Intl.NumberFormatOptions = {}
    Object.defineProperty(nonEnumerablePercent, 'style', { value: 'percent', enumerable: false })
    expect(formatters.formatNumber(0.5, nonEnumerablePercent)).toBe('50%')
    expect(formatters.formatNumber(0.5, {})).toBe('0.5')

    // Date formatting with defaultTimeZone preserves inherited and accessor properties
    const date = new Date(Date.UTC(2026, 0, 2, 15, 4, 5))
    const inheritedDateOpts = Object.create({
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }) as Intl.DateTimeFormatOptions
    expect(formatters.formatDate(date, inheritedDateOpts)).toBe('01/02/2026')

    let styleCalls = 0
    const accessorNumberOpts: Intl.NumberFormatOptions = {
      get style() {
        styleCalls += 1
        return styleCalls === 1 ? 'percent' : 'decimal'
      },
    }
    expect(formatters.formatNumber(0.5, accessorNumberOpts)).toBe('50%')
    expect(formatters.formatNumber(0.5, accessorNumberOpts)).toBe('0.5')

    // Unstable timeZone getter must only be read once and forwarded to Intl.DateTimeFormat
    let tzReads = 0
    const unstableTzOpts: Intl.DateTimeFormatOptions = {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      get timeZone() {
        tzReads += 1
        return tzReads === 1 ? 'UTC' : 'Asia/Shanghai'
      },
    }
    expect(formatters.formatDate(new Date('2026-01-02T00:30:00Z'), unstableTzOpts)).toBe('00:30')
    expect(tzReads).toBe(1)
  })

  it('clones and freezes fallbackMap target arrays across store creation and derivation', () => {
    const targets = ['ja-JP']
    const store = createI18nStore({
      locale: 'fr-CA',
      fallbackMap: { 'fr-CA': targets },
      locales: [
        { locale: 'ja-JP', messages: { greet: 'こんにちは' } },
        { locale: 'de-DE', messages: { greet: 'Hallo' } },
      ],
    })

    const snap = store.getSnapshot()
    expect(snap.t('greet')).toBe('こんにちは')

    // Mutating caller-owned array after snapshot capture must NOT affect subsequent derivations
    targets[0] = 'de-DE'
    expect(deriveLocaleView(snap, {}).t('greet')).toBe('こんにちは')

    // Mutating array passed to deriveLocaleView must NOT affect further derivations
    const derivedTargets = ['de-DE']
    const child = deriveLocaleView(snap, { fallbackMap: { 'fr-CA': derivedTargets } })
    derivedTargets[0] = 'ja-JP'
    expect(deriveLocaleView(child, {}).t('greet')).toBe('Hallo')

    store.dispose()
  })

  it('clears hasExplicitLocale and domLang when deriving an invalid child locale from an explicit parent', () => {
    const parent = deriveLocaleView(DEFAULT_LOCALE_VIEW, { locale: enUS })
    expect(parent.hasExplicitLocale).toBe(true)
    expect(parent.domLang).toBe('en-US')

    const invalidStringChild = deriveLocaleView(parent, { locale: 'bad!!tag', devWarnings: false })
    expect(invalidStringChild.locale).toBe('zh-CN')
    expect(invalidStringChild.hasExplicitLocale).toBe(false)
    expect(invalidStringChild.domLang).toBeUndefined()

    const invalidPackChild = deriveLocaleView(parent, {
      locale: { locale: 'bad!!tag', messages: {} },
      devWarnings: false,
    })
    expect(invalidPackChild.locale).toBe('zh-CN')
    expect(invalidPackChild.hasExplicitLocale).toBe(false)
    expect(invalidPackChild.domLang).toBeUndefined()
  })
})
