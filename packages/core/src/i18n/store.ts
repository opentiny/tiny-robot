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
import { cloneAndFreezeMessages, isLocalePack, lookupMessageInTree, patchMessages } from './messages'
import type {
  DeriveLocaleViewOptions,
  Direction,
  FallbackMap,
  I18nSnapshot,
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

const snapshotMeta = new WeakMap<I18nSnapshot, SnapshotMeta>()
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

export function createDefaultLocaleView(builtInPack?: LocalePack): I18nSnapshot {
  return createDefault(builtInPack)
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
  return appendFallback(snapshot, pack)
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

/**
 * Purely derives a nested scoped LocaleView from a parent snapshot without mutating the parent store (I18N-03).
 */
export function deriveLocaleView(parentSnapshot: I18nSnapshot, override: DeriveLocaleViewOptions): I18nSnapshot {
  return derive(parentSnapshot, override)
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
