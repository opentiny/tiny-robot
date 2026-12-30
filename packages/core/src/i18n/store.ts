import { zhCN as coreZhCN } from '../locales/zh-CN'
import { createIntlFormatters, formatRuntimeMessage } from './format'
import {
  DEFAULT_LOCALE,
  buildLocaleFallbackChain,
  isDevEnvironment,
  normalizeLocaleTag,
  resolveEffectiveDirection,
  warnOnce,
} from './locale'
import { cloneAndFreezeMessages, isLocalePack, lookupMessageInTree, messagesEqual, patchMessages } from './messages'
import type {
  CreateI18nStoreOptions,
  DeriveLocaleViewOptions,
  Direction,
  FallbackMap,
  I18nFormatOptions,
  I18nSnapshot,
  I18nStore,
  LocaleMessages,
  LocalePack,
  MessageParams,
  MissingKeyBehavior,
  RegisteredMessageKey,
  RuntimeMessage,
  TranslatorSnapshot,
} from './types'

interface ScopeLayer {
  readonly basePacks: ReadonlyMap<string, LocaleMessages>
  readonly overrides: ReadonlyMap<string, LocaleMessages>
  readonly translator?: TranslatorSnapshot
}

interface SnapshotMeta {
  readonly scopes: readonly ScopeLayer[]
  readonly builtInPacks: ReadonlyMap<string, LocaleMessages>
  readonly fallbackLocale: string
  readonly fallbackMap?: FallbackMap
  readonly formatLocaleOverride?: string
  readonly timeZone?: string
  readonly now: () => number
  readonly missingKeyBehavior: MissingKeyBehavior
  readonly devWarnings: boolean
}

// Only the first compatible entry creates and consumes snapshots. Never publish the
// WeakMap, a registration hook, or a metadata reader on the realm or the snapshot.
const snapshotMeta = new WeakMap<I18nSnapshot, SnapshotMeta>()
const runtimeKey = Symbol.for('@opentiny/tiny-robot-core/i18n/snapshot-runtime/v2')

function getSnapshotRuntime() {
  const local = Object.freeze({ createStore, createDefault, derive, appendFallback })
  const existing = Object.getOwnPropertyDescriptor(globalThis, runtimeKey)?.value as typeof local | undefined
  if (existing) {
    return existing
  }
  if (Object.isExtensible(globalThis)) {
    Object.defineProperty(globalThis, runtimeKey, { value: local })
  }
  return local
}

interface I18nStoreInternals {
  disposed: boolean
  activationGeneration: number
  commitAsyncLocale: (generation: number, targetLocale: string, pack: LocalePack) => boolean
}

const storeInternalsMap = new WeakMap<I18nStore, I18nStoreInternals>()
const fallbackPackMemo = new WeakMap<I18nSnapshot, WeakMap<LocalePack, I18nSnapshot>>()

const DEFAULT_NOW = () => Date.now()
const EMPTY_MAP: ReadonlyMap<string, LocaleMessages> = new Map()

function freezeReadonlyMap(map: Map<string, LocaleMessages>): ReadonlyMap<string, LocaleMessages> {
  // Clone into a fresh map that is never mutated after snapshot creation.
  return new Map(map)
}

function buildBuiltInPacksMap(packs?: readonly LocalePack[]): ReadonlyMap<string, LocaleMessages> {
  const map = new Map<string, LocaleMessages>()
  const list = packs && packs.length > 0 ? packs : [coreZhCN]
  for (const pack of list) {
    const res = normalizeLocaleTag(pack.locale, { source: 'dom' })
    const key = res.valid ? res.baseLocale : DEFAULT_LOCALE
    const existing = map.get(key)
    const cloned = cloneAndFreezeMessages(pack.messages)
    map.set(key, existing ? (patchMessages(existing, cloned) ?? cloned) : cloned)
  }
  return map
}

function matchesTranslatorLocale(translator: TranslatorSnapshot, candidate: string, primaryLocale: string): boolean {
  if (translator.locale === undefined) {
    return candidate === primaryLocale
  }
  const normalized = normalizeLocaleTag(translator.locale, { source: 'dom' })
  return normalized.valid && candidate === normalized.baseLocale
}

function resolveMessageAcrossScopes(
  key: string,
  params: MessageParams | undefined,
  fallbackChain: readonly string[],
  scopes: readonly ScopeLayer[],
  builtInPacks: ReadonlyMap<string, LocaleMessages>,
): { kind: 'translated'; text: string } | { kind: 'message'; message: RuntimeMessage; matchedLocale: string } | null {
  const primaryLocale = fallbackChain[0]

  // For each candidate locale in fallback order, walk scopes innermost -> outermost (leaf-level fallback).
  for (const candidate of fallbackChain) {
    for (const scope of scopes) {
      const overrideMsg = lookupMessageInTree(scope.overrides.get(candidate), key)
      if (overrideMsg !== undefined) {
        return { kind: 'message', message: overrideMsg, matchedLocale: candidate }
      }

      // Tier 2 versioned translator participates on its declared locale (or primaryLocale when omitted)
      // within its scope after explicit scope overrides.
      if (scope.translator && matchesTranslatorLocale(scope.translator, candidate, primaryLocale)) {
        const resolved = scope.translator.resolve(key, params)
        if (resolved !== undefined) {
          return { kind: 'translated', text: resolved }
        }
      }

      const baseMsg = lookupMessageInTree(scope.basePacks.get(candidate), key)
      if (baseMsg !== undefined) {
        return { kind: 'message', message: baseMsg, matchedLocale: candidate }
      }
    }

    const builtInMsg = lookupMessageInTree(builtInPacks.get(candidate), key)
    if (builtInMsg !== undefined) {
      return { kind: 'message', message: builtInMsg, matchedLocale: candidate }
    }
  }

  return null
}

function createSnapshot(params: {
  locale: string
  formatLocale: string
  dir: Direction
  hasExplicitLocale: boolean
  version: number
  meta: SnapshotMeta
}): I18nSnapshot {
  const { locale, formatLocale, dir, hasExplicitLocale, version, meta } = params
  const effectiveFormatLocale = meta.formatLocaleOverride ?? formatLocale
  const resolvedDir = resolveEffectiveDirection(dir, locale)
  const domLang = hasExplicitLocale ? locale : undefined
  const domDir = resolvedDir
  const fallbackChain = buildLocaleFallbackChain(locale, {
    fallbackMap: meta.fallbackMap,
    fallbackLocale: meta.fallbackLocale,
  })
  const formatters = createIntlFormatters(effectiveFormatLocale, meta.timeZone)
  const formatCtxBase = {
    formatLocale: effectiveFormatLocale,
    formatNumber: formatters.formatNumber,
    formatDate: formatters.formatDate,
    formatList: formatters.formatList,
  }

  const t = (key: RegisteredMessageKey, msgParams?: MessageParams): string => {
    const found = resolveMessageAcrossScopes(key, msgParams, fallbackChain, meta.scopes, meta.builtInPacks)
    if (found) {
      if (found.kind === 'translated') {
        return found.text
      }
      return formatRuntimeMessage(found.message, found.matchedLocale, msgParams, formatCtxBase)
    }

    if (meta.missingKeyBehavior === 'throw') {
      throw new Error(`[TinyRobot i18n] Missing translation key "${key}" for locale "${locale}".`)
    }

    warnOnce(
      `missing-key:${locale}:${key}`,
      `[TinyRobot i18n] Missing translation key "${key}" for locale "${locale}".`,
      meta.devWarnings,
    )
    return key
  }

  const hasMessage = (key: RegisteredMessageKey): boolean => {
    return resolveMessageAcrossScopes(key, undefined, fallbackChain, meta.scopes, meta.builtInPacks) !== null
  }

  const snapshot: I18nSnapshot = {
    locale,
    formatLocale: effectiveFormatLocale,
    dir,
    resolvedDir,
    hasExplicitLocale,
    domLang,
    domDir,
    timeZone: meta.timeZone,
    version,
    t,
    hasMessage,
    formatNumber: formatters.formatNumber,
    formatDate: formatters.formatDate,
    formatList: formatters.formatList,
    now: meta.now,
  }

  snapshotMeta.set(snapshot, Object.freeze(meta))
  return Object.freeze(snapshot)
}

function getSnapshotMeta(snapshot: I18nSnapshot): SnapshotMeta {
  const meta = snapshotMeta.get(snapshot)
  if (!meta) {
    throw new Error('[TinyRobot i18n] Invalid I18nSnapshot instance passed to deriveLocaleView.')
  }
  return meta
}

const runtime = getSnapshotRuntime()

export function createDefaultLocaleView(builtInPack?: LocalePack): I18nSnapshot {
  return runtime.createDefault(builtInPack)
}

function createDefault(builtInPack?: LocalePack): I18nSnapshot {
  const builtInPacks = builtInPack ? buildBuiltInPacksMap([coreZhCN, builtInPack]) : buildBuiltInPacksMap([coreZhCN])
  return createSnapshot({
    locale: DEFAULT_LOCALE,
    formatLocale: DEFAULT_LOCALE,
    dir: 'inherit',
    hasExplicitLocale: false,
    version: 0,
    meta: {
      scopes: Object.freeze([]),
      builtInPacks,
      fallbackLocale: DEFAULT_LOCALE,
      now: DEFAULT_NOW,
      missingKeyBehavior: 'key',
      devWarnings: isDevEnvironment(),
    },
  })
}

export const DEFAULT_LOCALE_VIEW: I18nSnapshot = createDefaultLocaleView()

/**
 * Purely wraps a snapshot with an additional lowest-priority built-in fallback pack (e.g. Vue / Chat zh-CN).
 * WeakMap-memoized so repeated calls with the same snapshot preserve Object.is reference stability.
 */
export function withFallbackLocalePack(snapshot: I18nSnapshot, pack: LocalePack): I18nSnapshot {
  return runtime.appendFallback(snapshot, pack)
}

function appendFallback(snapshot: I18nSnapshot, pack: LocalePack): I18nSnapshot {
  let byPack = fallbackPackMemo.get(snapshot)
  const cached = byPack?.get(pack)
  if (cached) {
    return cached
  }

  const meta = getSnapshotMeta(snapshot)
  const res = normalizeLocaleTag(pack.locale, { source: 'dom' })
  const packLocale = res.valid ? res.baseLocale : DEFAULT_LOCALE
  const cloned = cloneAndFreezeMessages(pack.messages)

  const nextBuiltIn = new Map(meta.builtInPacks)
  const existing = nextBuiltIn.get(packLocale)
  // Existing built-in entries keep precedence over appended fallback if keys collide, or merge missing keys.
  nextBuiltIn.set(packLocale, existing ? (patchMessages(cloned, existing) ?? cloned) : cloned)

  const wrapped = createSnapshot({
    locale: snapshot.locale,
    formatLocale: snapshot.formatLocale,
    dir: snapshot.dir,
    hasExplicitLocale: snapshot.hasExplicitLocale,
    version: snapshot.version,
    meta: {
      ...meta,
      builtInPacks: nextBuiltIn,
    },
  })

  if (!byPack) {
    byPack = new WeakMap()
    fallbackPackMemo.set(snapshot, byPack)
  }
  byPack.set(pack, wrapped)
  return wrapped
}

export function createI18nStore(options: CreateI18nStoreOptions = {}): I18nStore {
  // Async activation remains local to the entry that returned the store.
  const { store, internals } = runtime.createStore(options)
  storeInternalsMap.set(store, internals)
  return store
}

function cloneAndFreezeFallbackMap(base?: FallbackMap, extra?: FallbackMap): FallbackMap | undefined {
  if (!base && !extra) {
    return undefined
  }
  const next: Record<string, string | readonly string[]> = {}
  const apply = (source?: FallbackMap) => {
    if (!source) return
    for (const [key, value] of Object.entries(source)) {
      next[key] = Array.isArray(value) ? Object.freeze([...value]) : value
    }
  }
  apply(base)
  apply(extra)
  return Object.freeze(next)
}

function createStore(options: CreateI18nStoreOptions) {
  const devWarnings = options.devWarnings ?? isDevEnvironment()
  const missingKeyBehavior: MissingKeyBehavior = options.missingKeyBehavior ?? 'key'
  const fallbackRes = options.fallbackLocale
    ? normalizeLocaleTag(options.fallbackLocale, { fallback: DEFAULT_LOCALE, devWarnings })
    : { valid: true, baseLocale: DEFAULT_LOCALE, formatLocale: DEFAULT_LOCALE }
  const fallbackLocale = fallbackRes.baseLocale
  const fallbackMap = cloneAndFreezeFallbackMap(options.fallbackMap)
  const builtInPacks = buildBuiltInPacksMap(options.defaultPacks)

  const basePacks = new Map<string, LocaleMessages>()
  const overrides = new Map<string, LocaleMessages>()

  if (options.locales) {
    for (const pack of options.locales) {
      const norm = normalizeLocaleTag(pack.locale, { fallback: fallbackLocale, devWarnings })
      if (norm.valid) {
        basePacks.set(norm.baseLocale, cloneAndFreezeMessages(pack.messages))
      }
    }
  }

  let activeLocale = fallbackLocale
  let activeFormatLocale = fallbackLocale
  let hasExplicitLocale = false

  if (options.locale !== undefined) {
    if (isLocalePack(options.locale)) {
      const norm = normalizeLocaleTag(options.locale.locale, { fallback: fallbackLocale, devWarnings })
      if (norm.valid) {
        basePacks.set(norm.baseLocale, cloneAndFreezeMessages(options.locale.messages))
        activeLocale = norm.baseLocale
        activeFormatLocale = norm.formatLocale
        hasExplicitLocale = true
      } else {
        activeLocale = fallbackLocale
        activeFormatLocale = fallbackLocale
        hasExplicitLocale = false
      }
    } else {
      const norm = normalizeLocaleTag(options.locale, { fallback: fallbackLocale, devWarnings })
      if (norm.valid) {
        activeLocale = norm.baseLocale
        activeFormatLocale = norm.formatLocale
        hasExplicitLocale = true
      } else {
        activeLocale = fallbackLocale
        activeFormatLocale = fallbackLocale
        hasExplicitLocale = false
      }
    }
  }

  if (options.messages) {
    const initialOverrides = patchMessages(undefined, options.messages)
    if (initialOverrides) {
      overrides.set(activeLocale, initialOverrides)
    }
  }

  const dir: Direction = options.dir ?? 'inherit'
  let formatLocaleOverride: string | undefined = options.formats?.formatLocale
    ? (() => {
        const res = normalizeLocaleTag(options.formats.formatLocale, { fallback: activeFormatLocale, devWarnings })
        return res.valid ? res.formatLocale : undefined
      })()
    : undefined
  let timeZone: string | undefined = options.formats?.timeZone
  let nowFn: () => number = options.formats?.now ?? DEFAULT_NOW

  let currentTranslatorSnapshot: TranslatorSnapshot | undefined = options.translator?.getSnapshot()
  let version = 1
  const listeners = new Set<() => void>()

  const buildSnapshot = (): I18nSnapshot => {
    const scopeLayer: ScopeLayer = Object.freeze({
      basePacks: freezeReadonlyMap(basePacks),
      overrides: freezeReadonlyMap(overrides),
      translator: currentTranslatorSnapshot,
    })
    return createSnapshot({
      locale: activeLocale,
      formatLocale: activeFormatLocale,
      dir,
      hasExplicitLocale,
      version,
      meta: {
        scopes: Object.freeze([scopeLayer]),
        builtInPacks,
        fallbackLocale,
        fallbackMap,
        formatLocaleOverride,
        timeZone,
        now: nowFn,
        missingKeyBehavior,
        devWarnings,
      },
    })
  }

  let currentSnapshot: I18nSnapshot = buildSnapshot()

  function publish(): void {
    version += 1
    currentSnapshot = buildSnapshot()
    for (const listener of [...listeners]) {
      if (listeners.has(listener)) {
        listener()
      }
    }
  }

  const internals: I18nStoreInternals = {
    disposed: false,
    activationGeneration: 0,
    commitAsyncLocale(generation, targetLocale, pack) {
      if (internals.disposed || internals.activationGeneration !== generation) {
        return false
      }

      const packNorm = normalizeLocaleTag(pack.locale, { fallback: fallbackLocale, devWarnings })
      const targetNorm = normalizeLocaleTag(targetLocale, { fallback: fallbackLocale, devWarnings })
      const cloned = packNorm.valid ? cloneAndFreezeMessages(pack.messages) : undefined

      // Recheck lifetime and generation after reading/cloning host-owned pack before mutating state.
      if (internals.disposed || internals.activationGeneration !== generation) {
        return false
      }

      let changed = false
      if (packNorm.valid && cloned) {
        if (!messagesEqual(basePacks.get(packNorm.baseLocale), cloned)) {
          basePacks.set(packNorm.baseLocale, cloned)
          changed = true
        }
      }

      const nextLocale = targetNorm.valid
        ? targetNorm.baseLocale
        : packNorm.valid
          ? packNorm.baseLocale
          : fallbackLocale
      const nextFormatLocale = targetNorm.valid
        ? targetNorm.formatLocale
        : packNorm.valid
          ? packNorm.formatLocale
          : fallbackLocale
      const nextExplicit = targetNorm.valid || packNorm.valid

      if (
        activeLocale !== nextLocale ||
        activeFormatLocale !== nextFormatLocale ||
        hasExplicitLocale !== nextExplicit
      ) {
        activeLocale = nextLocale
        activeFormatLocale = nextFormatLocale
        hasExplicitLocale = nextExplicit
        changed = true
      }

      if (changed) {
        publish()
      }
      return true
    },
  }

  const syncTranslatorSnapshot = (): void => {
    if (internals.disposed || !options.translator) {
      return
    }
    const next = options.translator.getSnapshot()
    if (
      !Object.is(next, currentTranslatorSnapshot) &&
      (next.version !== currentTranslatorSnapshot?.version ||
        next.resolve !== currentTranslatorSnapshot?.resolve ||
        next.locale !== currentTranslatorSnapshot?.locale)
    ) {
      currentTranslatorSnapshot = next
      publish()
    }
  }

  let unsubscribeTranslator: (() => void) | undefined
  if (options.translator) {
    let subscribingTranslator = true
    const unsub = options.translator.subscribe(() => {
      // Defer synchronous notifications until subscribe() returns so a throwing getSnapshot()
      // is rolled back below after the unsubscribe handle is stored.
      if (subscribingTranslator) {
        return
      }
      syncTranslatorSnapshot()
    })
    subscribingTranslator = false
    unsubscribeTranslator = unsub
    try {
      // Sync once after subscribe() so sources initializing silently during subscribe() are reflected immediately.
      syncTranslatorSnapshot()
    } catch (error) {
      unsubscribeTranslator = undefined
      unsub()
      throw error
    }
  }

  const store: I18nStore = {
    getSnapshot() {
      return currentSnapshot
    },

    subscribe(listener) {
      if (internals.disposed) {
        return () => undefined
      }
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    setLocale(localeOrPack) {
      if (internals.disposed) {
        return
      }
      // Every direct setLocale advances activationGeneration so any in-flight async load is superseded.
      internals.activationGeneration += 1

      let changed = false
      let nextLocale = fallbackLocale
      let nextFormatLocale = fallbackLocale
      let nextExplicit = false

      if (isLocalePack(localeOrPack)) {
        const norm = normalizeLocaleTag(localeOrPack.locale, { fallback: fallbackLocale, devWarnings })
        if (norm.valid) {
          const cloned = cloneAndFreezeMessages(localeOrPack.messages)
          if (!messagesEqual(basePacks.get(norm.baseLocale), cloned)) {
            basePacks.set(norm.baseLocale, cloned)
            changed = true
          }
          nextLocale = norm.baseLocale
          nextFormatLocale = norm.formatLocale
          nextExplicit = true
        }
      } else {
        const norm = normalizeLocaleTag(localeOrPack, { fallback: fallbackLocale, devWarnings })
        if (norm.valid) {
          nextLocale = norm.baseLocale
          nextFormatLocale = norm.formatLocale
          nextExplicit = true
        }
      }

      if (
        activeLocale !== nextLocale ||
        activeFormatLocale !== nextFormatLocale ||
        hasExplicitLocale !== nextExplicit
      ) {
        activeLocale = nextLocale
        activeFormatLocale = nextFormatLocale
        hasExplicitLocale = nextExplicit
        changed = true
      }

      if (changed) {
        publish()
      }
    },

    registerLocale(pack) {
      if (internals.disposed) {
        return
      }
      const norm = normalizeLocaleTag(pack.locale, { fallback: fallbackLocale, devWarnings })
      if (!norm.valid) {
        return
      }
      const cloned = cloneAndFreezeMessages(pack.messages)
      if (messagesEqual(basePacks.get(norm.baseLocale), cloned)) {
        return
      }
      basePacks.set(norm.baseLocale, cloned)
      publish()
    },

    setMessages(locale, partialMessages) {
      if (internals.disposed) {
        return
      }
      const norm = normalizeLocaleTag(locale, { fallback: fallbackLocale, devWarnings })
      if (!norm.valid) {
        return
      }
      const existing = overrides.get(norm.baseLocale)
      const next = patchMessages(existing, partialMessages)
      if (messagesEqual(existing, next)) {
        return
      }
      if (next) {
        overrides.set(norm.baseLocale, next)
      } else {
        overrides.delete(norm.baseLocale)
      }
      publish()
    },

    clearMessages(locale) {
      if (internals.disposed) {
        return
      }
      if (locale === undefined) {
        if (overrides.size === 0) {
          return
        }
        overrides.clear()
        publish()
        return
      }
      const norm = normalizeLocaleTag(locale, { fallback: fallbackLocale, devWarnings })
      if (!norm.valid || !overrides.has(norm.baseLocale)) {
        return
      }
      overrides.delete(norm.baseLocale)
      publish()
    },

    setFormats(nextFormats: I18nFormatOptions) {
      if (internals.disposed) {
        return
      }
      const nextFormatLocaleOverride =
        nextFormats.formatLocale !== undefined
          ? (() => {
              const res = normalizeLocaleTag(nextFormats.formatLocale, { fallback: activeFormatLocale, devWarnings })
              return res.valid ? res.formatLocale : undefined
            })()
          : undefined
      const nextTimeZone = nextFormats.timeZone
      const nextNow = nextFormats.now ?? DEFAULT_NOW

      if (formatLocaleOverride === nextFormatLocaleOverride && timeZone === nextTimeZone && Object.is(nowFn, nextNow)) {
        return
      }

      formatLocaleOverride = nextFormatLocaleOverride
      timeZone = nextTimeZone
      nowFn = nextNow
      publish()
    },

    dispose() {
      if (internals.disposed) {
        return
      }
      internals.disposed = true
      internals.activationGeneration += 1
      unsubscribeTranslator?.()
      unsubscribeTranslator = undefined
      listeners.clear()
    },
  }

  return { store, internals }
}

/**
 * Purely derives a nested scoped LocaleView from a parent snapshot without mutating the parent store (I18N-03).
 */
export function deriveLocaleView(parentSnapshot: I18nSnapshot, override: DeriveLocaleViewOptions): I18nSnapshot {
  return runtime.derive(parentSnapshot, override)
}

function derive(parentSnapshot: I18nSnapshot, override: DeriveLocaleViewOptions): I18nSnapshot {
  const parentMeta = getSnapshotMeta(parentSnapshot)
  const devWarnings = override.devWarnings ?? parentMeta.devWarnings
  const fallbackLocale = override.fallbackLocale
    ? normalizeLocaleTag(override.fallbackLocale, { fallback: parentMeta.fallbackLocale, devWarnings }).baseLocale
    : parentMeta.fallbackLocale

  const childBasePacks = new Map<string, LocaleMessages>()
  if (override.locales) {
    for (const pack of override.locales) {
      const norm = normalizeLocaleTag(pack.locale, { fallback: fallbackLocale, devWarnings })
      if (norm.valid) {
        childBasePacks.set(norm.baseLocale, cloneAndFreezeMessages(pack.messages))
      }
    }
  }

  let locale = parentSnapshot.locale
  let formatLocale = parentSnapshot.formatLocale
  let hasExplicitLocale = parentSnapshot.hasExplicitLocale

  if (override.locale !== undefined) {
    if (isLocalePack(override.locale)) {
      const norm = normalizeLocaleTag(override.locale.locale, { fallback: fallbackLocale, devWarnings })
      if (norm.valid) {
        childBasePacks.set(norm.baseLocale, cloneAndFreezeMessages(override.locale.messages))
        locale = norm.baseLocale
        formatLocale = norm.formatLocale
        hasExplicitLocale = true
      } else {
        locale = fallbackLocale
        formatLocale = fallbackLocale
        hasExplicitLocale = false
      }
    } else {
      const norm = normalizeLocaleTag(override.locale, { fallback: fallbackLocale, devWarnings })
      if (norm.valid) {
        locale = norm.baseLocale
        formatLocale = norm.formatLocale
        hasExplicitLocale = true
      } else {
        locale = fallbackLocale
        formatLocale = fallbackLocale
        hasExplicitLocale = false
      }
    }
  }

  const childOverrides = new Map<string, LocaleMessages>()
  if (override.messages) {
    const patched = patchMessages(undefined, override.messages)
    if (patched) {
      childOverrides.set(locale, patched)
    }
  }

  const dir: Direction = override.dir !== undefined ? override.dir : parentSnapshot.dir
  const formatLocaleOverride =
    override.formats?.formatLocale !== undefined
      ? (() => {
          const res = normalizeLocaleTag(override.formats.formatLocale, { fallback: formatLocale, devWarnings })
          return res.valid ? res.formatLocale : parentMeta.formatLocaleOverride
        })()
      : parentMeta.formatLocaleOverride
  const timeZone = override.formats?.timeZone !== undefined ? override.formats.timeZone : parentMeta.timeZone
  const nowFn = override.formats?.now ?? parentMeta.now

  const hasChildLayer = childBasePacks.size > 0 || childOverrides.size > 0 || override.translator !== undefined
  const scopes: readonly ScopeLayer[] = hasChildLayer
    ? Object.freeze([
        Object.freeze({
          basePacks: childBasePacks.size > 0 ? freezeReadonlyMap(childBasePacks) : EMPTY_MAP,
          overrides: childOverrides.size > 0 ? freezeReadonlyMap(childOverrides) : EMPTY_MAP,
          translator: override.translator,
        }),
        ...parentMeta.scopes,
      ])
    : parentMeta.scopes

  const fallbackMap = override.fallbackMap
    ? cloneAndFreezeFallbackMap(parentMeta.fallbackMap, override.fallbackMap)
    : parentMeta.fallbackMap

  return createSnapshot({
    locale,
    formatLocale,
    dir,
    hasExplicitLocale,
    version: parentSnapshot.version,
    meta: {
      scopes,
      builtInPacks: parentMeta.builtInPacks,
      fallbackLocale,
      fallbackMap,
      formatLocaleOverride,
      timeZone,
      now: nowFn,
      missingKeyBehavior: override.missingKeyBehavior ?? parentMeta.missingKeyBehavior,
      devWarnings,
    },
  })
}

/**
 * Race-safe asynchronous locale loader & atomic activator.
 * - Captures the store's unified `activationGeneration` before invoking `loader()`.
 * - Discards stale results if a newer `loadAndActivateLocale()` or direct `setLocale()` occurred, or if disposed.
 * - Writes into the base locale packs layer so concurrent `setMessages()` overrides are never clobbered.
 * - Rethrows loader failures while preserving the previous active locale.
 */
export async function loadAndActivateLocale(
  store: I18nStore,
  locale: string,
  loader: () => Promise<LocalePack>,
): Promise<boolean> {
  const internals = storeInternalsMap.get(store)
  if (!internals) {
    throw new Error('[TinyRobot i18n] loadAndActivateLocale requires an I18nStore created by createI18nStore.')
  }
  if (internals.disposed) {
    return false
  }

  internals.activationGeneration += 1
  const generation = internals.activationGeneration

  const pack = await loader()
  return internals.commitAsyncLocale(generation, locale, pack)
}
