import {
  DEFAULT_LOCALE,
  composeLocalePacks as coreComposeLocalePacks,
  createDefaultLocaleView,
  createI18nStore as coreCreateI18nStore,
  deriveLocaleView,
  isLocalePack,
  loadAndActivateLocale as coreLoadAndActivateLocale,
  normalizeLocaleTag,
  resolveEffectiveDirection,
  type CreateI18nStoreOptions,
  type I18nSnapshot,
  type I18nSource,
  type I18nStore,
  type LocalePack,
} from '@opentiny/tiny-robot-core/i18n'
import vanillaZhCN from '../locales/zh-CN'
import type {
  VanillaCreateI18nStoreOptions,
  VanillaDirection,
  VanillaI18nSnapshot,
  VanillaI18nSource,
  VanillaI18nStore,
  VanillaLocaleConfig,
  VanillaLocaleDocumentConfig,
  VanillaLocaleExplicitConfig,
  VanillaLocaleExternalConfig,
  VanillaLocalePack,
  VanillaLocaleView,
} from './types'

// Compile-time structural compatibility guard with @opentiny/tiny-robot-core/i18n.
type AssertAssignable<To, From extends To> = [To, From]
type _CheckSourceCompat = AssertAssignable<VanillaI18nSource, I18nSource>
type _CheckStoreCompat = AssertAssignable<VanillaI18nStore, I18nStore>
type _CheckPackCompat = AssertAssignable<LocalePack, VanillaLocalePack>
type _CheckOptionsCompat = AssertAssignable<CreateI18nStoreOptions, VanillaCreateI18nStoreOptions>
void (0 as unknown as _CheckSourceCompat | _CheckStoreCompat | _CheckPackCompat | _CheckOptionsCompat)

const VALID_DIRECTIONS = new Set<VanillaDirection>(['ltr', 'rtl', 'auto', 'inherit'])

export const VANILLA_DEFAULT_LOCALE_VIEW: VanillaLocaleView = createDefaultLocaleView(vanillaZhCN)

const wrappedViewMemo = new WeakMap<VanillaI18nSnapshot, Map<string, VanillaLocaleView>>()

/**
 * Pure structural wrapper that adds built-in Vanilla zh-CN fallback and optional `dir` override
 * without relying on private Symbols, ensuring cross-bundle (ESM/UMD) I18nSource interoperability.
 */
export function wrapVanillaLocaleView(view: VanillaI18nSnapshot, dirOverride?: VanillaDirection): VanillaLocaleView {
  const memoKey = dirOverride ?? '__none__'
  let byDir = wrappedViewMemo.get(view)
  const cached = byDir?.get(memoKey)
  if (cached) {
    return cached
  }

  const effectiveDir: VanillaDirection = dirOverride !== undefined ? dirOverride : view.dir
  const resolvedDir = dirOverride !== undefined ? resolveEffectiveDirection(dirOverride, view.locale) : view.resolvedDir
  const domDir = resolvedDir

  const wrapped: VanillaLocaleView = Object.freeze<VanillaLocaleView>({
    locale: view.locale,
    formatLocale: view.formatLocale,
    dir: effectiveDir,
    resolvedDir,
    hasExplicitLocale: view.hasExplicitLocale,
    domLang: view.domLang,
    domDir,
    timeZone: view.timeZone,
    version: view.version,
    t: (key, params) => {
      if (view.hasMessage(key)) {
        return view.t(key, params)
      }
      if (VANILLA_DEFAULT_LOCALE_VIEW.hasMessage(key)) {
        return VANILLA_DEFAULT_LOCALE_VIEW.t(key, params)
      }
      return view.t(key, params)
    },
    hasMessage: (key) => view.hasMessage(key) || VANILLA_DEFAULT_LOCALE_VIEW.hasMessage(key),
    formatNumber: (value, options) => view.formatNumber(value, options),
    formatDate: (value, options) => view.formatDate(value, options),
    formatList: (values, options) => view.formatList(values, options),
    now: () => view.now(),
  })

  if (!byDir) {
    byDir = new Map()
    wrappedViewMemo.set(view, byDir)
  }
  byDir.set(memoKey, wrapped)
  return wrapped
}

type NormalizedVanillaLocaleConfig =
  | { readonly mode: 'explicit'; readonly config: VanillaLocaleExplicitConfig }
  | { readonly mode: 'document'; readonly config: VanillaLocaleDocumentConfig }
  | { readonly mode: 'external'; readonly config: VanillaLocaleExternalConfig }

// Resolve fallible translations for all consumers before committing any UI changes.
type PrepareLocale = (view: VanillaLocaleView) => () => void

interface DocumentLocaleState {
  config: NormalizedVanillaLocaleConfig | null
  configGeneration: number
  publishGeneration: number
  currentView: VanillaLocaleView
  consumers: Set<PrepareLocale>
  stop?: () => void
}

const documentStates = new WeakMap<Document, DocumentLocaleState>()

function getDocument(root?: Document): Document {
  const doc = root ?? (typeof document === 'undefined' ? undefined : document)
  if (!doc || doc.nodeType !== 9) {
    throw new Error('Vanilla locale requires a Document root')
  }
  return doc
}

function assertValidDirection(dir: unknown): void {
  if (dir !== undefined && (typeof dir !== 'string' || !VALID_DIRECTIONS.has(dir as VanillaDirection))) {
    throw new Error('Invalid Vanilla locale dir; expected "ltr", "rtl", "auto", or "inherit"')
  }
}

function normalizeVanillaLocaleConfig(input: VanillaLocaleConfig): NormalizedVanillaLocaleConfig {
  if (!input || typeof input !== 'object') {
    throw new Error('Invalid Vanilla locale configuration')
  }

  assertValidDirection(input.dir)

  const hasLocale = input.locale !== undefined
  const hasSource = input.source !== undefined
  const hasI18n = input.i18n !== undefined
  const activeModes = Number(hasLocale) + Number(hasSource) + Number(hasI18n)

  if (activeModes === 0) {
    throw new Error('Vanilla locale configuration must specify one of `locale`, `source: "document"`, or `i18n`')
  }
  if (activeModes > 1) {
    throw new Error('Vanilla locale configuration `locale`, `source`, and `i18n` are mutually exclusive')
  }

  if (hasI18n) {
    const ext = input as VanillaLocaleExternalConfig
    if (
      !ext.i18n ||
      typeof ext.i18n !== 'object' ||
      typeof ext.i18n.getSnapshot !== 'function' ||
      typeof ext.i18n.subscribe !== 'function'
    ) {
      throw new Error('Vanilla locale `i18n` must be a valid I18nSource')
    }
    if (
      ext.locales !== undefined ||
      ext.messages !== undefined ||
      ext.formats !== undefined ||
      ext.fallbackLocale !== undefined ||
      ext.fallbackMap !== undefined
    ) {
      throw new Error(
        'Vanilla locale `i18n` is mutually exclusive with declarative options (`locales`, `messages`, `formats`, `fallbackLocale`, `fallbackMap`)',
      )
    }
    return { mode: 'external', config: { i18n: ext.i18n, dir: ext.dir } }
  }

  if (hasSource) {
    const docCfg = input as VanillaLocaleDocumentConfig
    if (docCfg.source !== 'document') {
      throw new Error('Vanilla locale `source` must be "document"')
    }
    return { mode: 'document', config: { ...docCfg } }
  }

  const explicit = input as VanillaLocaleExplicitConfig
  if (typeof explicit.locale !== 'string' && !isLocalePack(explicit.locale)) {
    throw new Error('Vanilla locale `locale` must be a BCP 47 string or a LocalePack object')
  }
  return { mode: 'explicit', config: { ...explicit } }
}

function getOrCreateState(root: Document): DocumentLocaleState {
  let state = documentStates.get(root)
  if (!state) {
    state = {
      config: null,
      configGeneration: 0,
      publishGeneration: 0,
      currentView: VANILLA_DEFAULT_LOCALE_VIEW,
      consumers: new Set(),
    }
    documentStates.set(root, state)
  }
  return state
}

function computeView(root: Document, normalized: NormalizedVanillaLocaleConfig | null): VanillaLocaleView {
  if (!normalized) {
    return VANILLA_DEFAULT_LOCALE_VIEW
  }

  if (normalized.mode === 'external') {
    return wrapVanillaLocaleView(normalized.config.i18n.getSnapshot(), normalized.config.dir)
  }

  if (normalized.mode === 'explicit') {
    const cfg = normalized.config
    return deriveLocaleView(VANILLA_DEFAULT_LOCALE_VIEW as I18nSnapshot, {
      locale: cfg.locale,
      locales: cfg.locales,
      messages: cfg.messages,
      dir: cfg.dir,
      formats: cfg.formats,
      fallbackLocale: cfg.fallbackLocale,
      fallbackMap: cfg.fallbackMap,
    })
  }

  // Document attribute follow mode (explicit opt-in, strictly read-only on <html>).
  const cfg = normalized.config
  const htmlEl = root.documentElement
  const rawLang = htmlEl?.getAttribute('lang')
  const fallback = cfg.fallbackLocale ?? DEFAULT_LOCALE
  const parsedLang = normalizeLocaleTag(rawLang, { source: 'dom', fallback })

  let effectiveDir: VanillaDirection | undefined = cfg.dir
  if (effectiveDir === undefined) {
    const rawDir = htmlEl?.getAttribute('dir')?.trim().toLowerCase()
    if (rawDir === 'ltr' || rawDir === 'rtl') {
      effectiveDir = rawDir
    }
  }

  return deriveLocaleView(VANILLA_DEFAULT_LOCALE_VIEW as I18nSnapshot, {
    locale: parsedLang.valid ? parsedLang.formatLocale : undefined,
    locales: cfg.locales,
    messages: cfg.messages,
    dir: effectiveDir,
    formats: cfg.formats,
    fallbackLocale: cfg.fallbackLocale,
    fallbackMap: cfg.fallbackMap,
  })
}

function prepareView(state: DocumentLocaleState, nextView: VanillaLocaleView): () => void {
  const updates = new Map<PrepareLocale, () => void>()
  for (const consumer of state.consumers) {
    updates.set(consumer, consumer(nextView))
  }
  return () => {
    const publication = ++state.publishGeneration
    state.currentView = nextView
    for (const [consumer, update] of updates) {
      if (state.publishGeneration !== publication) return
      if (state.consumers.has(consumer)) update()
    }
  }
}

// A host unsubscribe can throw or synchronously bind another consumer.
function stopObservation(stop?: () => void): void {
  try {
    stop?.()
  } catch (error) {
    console.warn('[TinyRobot i18n] Failed to stop Document locale observation', error)
  }
}

function removeConsumer(state: DocumentLocaleState, listener: PrepareLocale): void {
  state.consumers.delete(listener)
  if (!state.consumers.size) {
    const stop = state.stop
    state.stop = undefined
    stopObservation(stop)
  }
}

interface StagedObservation {
  readonly refresh: () => void
  readonly stop: (() => void) | undefined
  readonly commit: () => void
}

function stageObservation(
  root: Document,
  state: DocumentLocaleState,
  targetConfig: NormalizedVanillaLocaleConfig | null,
): StagedObservation {
  let committed = false
  let stopped = false
  let stop: (() => void) | undefined

  const refresh = () => {
    if (!committed || stopped || state.config !== targetConfig) {
      return
    }
    const publication = state.publishGeneration
    const view = computeView(root, targetConfig)
    if (stopped || publication !== state.publishGeneration) return
    const publish = prepareView(state, view)
    if (!stopped && publication === state.publishGeneration) publish()
  }

  try {
    if (targetConfig?.mode === 'external') {
      const unsubscribe = targetConfig.config.i18n.subscribe(refresh)
      stop = () => {
        if (stopped) return
        stopped = true
        unsubscribe()
      }
    } else if (targetConfig?.mode === 'document') {
      const view = root.defaultView
      const htmlEl = root.documentElement
      if (view?.MutationObserver && htmlEl) {
        const observer = new view.MutationObserver(refresh)
        observer.observe(htmlEl, { attributes: true, attributeFilter: ['lang', 'dir'] })
        stop = () => {
          if (stopped) return
          stopped = true
          observer.disconnect()
        }
      }
    }

    return {
      refresh,
      stop,
      commit: () => {
        committed = true
      },
    }
  } catch (error) {
    stopObservation(stop)
    throw error
  }
}

function applyConfiguration(
  root: Document,
  state: DocumentLocaleState,
  nextConfig: NormalizedVanillaLocaleConfig | null,
): void {
  // Only successful commits advance the generation. A failed nested attempt leaves its parent valid.
  const generation = state.configGeneration
  if (!state.consumers.size) {
    const view = computeView(root, nextConfig)
    if (generation !== state.configGeneration) return
    // getSnapshot() can create a first consumer. In that case stage a live subscription below.
    if (!state.consumers.size) {
      state.configGeneration++
      state.config = nextConfig
      state.currentView = view
      return
    }
  }

  const staged = stageObservation(root, state, nextConfig)
  let publish: () => void
  try {
    const view = computeView(root, nextConfig)
    if (generation !== state.configGeneration) {
      stopObservation(staged.stop)
      return
    }
    publish = prepareView(state, view)
  } catch (error) {
    stopObservation(staged.stop)
    throw error
  }
  if (generation !== state.configGeneration) {
    stopObservation(staged.stop)
    return
  }
  const prevStop = state.stop
  const observing = state.consumers.size > 0
  state.configGeneration++
  state.config = nextConfig
  state.stop = observing ? staged.stop : undefined
  if (observing) staged.commit()
  try {
    publish()
  } finally {
    // A host cleanup may create a new consumer or install a newer configuration.
    if (!observing) stopObservation(staged.stop)
    stopObservation(prevStop)
  }
}

/**
 * Configure Document-scoped Vanilla i18n.
 * - Isolated per Document via WeakMap (no global `window` or `document` registries).
 * - Returns an idempotent cleanup handle that only clears this specific configuration generation.
 */
export function configureVanillaLocale(config: VanillaLocaleConfig, root?: Document): () => void {
  const doc = getDocument(root)
  const normalized = normalizeVanillaLocaleConfig(config)
  const state = getOrCreateState(doc)
  applyConfiguration(doc, state, normalized)

  let cleaned = false
  return () => {
    if (cleaned) return
    cleaned = true
    // Normalization creates a unique token even when callers reuse the same config object.
    if (state.config !== normalized) return
    applyConfiguration(doc, state, null)
  }
}

/**
 * Internal component contract: binds a consumer to a Document's Vanilla locale state.
 * Works whether the consumer is created before or after `configureVanillaLocale`.
 */
export function bindVanillaLocale(
  root: Document,
  listener: PrepareLocale,
): { readonly view: VanillaLocaleView; readonly release: () => void } {
  const state = getOrCreateState(root)
  const wasEmpty = state.consumers.size === 0
  state.consumers.add(listener)

  if (wasEmpty) {
    try {
      const generation = state.configGeneration
      const staged = stageObservation(root, state, state.config)
      if (generation !== state.configGeneration) {
        stopObservation(staged.stop)
      } else {
        // The configuration already owns this subscription. If the first read throws,
        // remove only this consumer and leave any reentrant consumers subscribed.
        state.stop = staged.stop
        staged.commit()
        staged.refresh()
      }
    } catch (error) {
      removeConsumer(state, listener)
      throw error
    }
  }

  const initialView = state.currentView
  let released = false

  return {
    view: initialView,
    release: () => {
      if (released) return
      released = true
      removeConsumer(state, listener)
    },
  }
}

/** Create a standalone framework-free I18nStore pre-seeded with Vanilla zh-CN fallback. */
export function createI18nStore(options?: VanillaCreateI18nStoreOptions): VanillaI18nStore {
  const defaultPacks = options?.defaultPacks ? [vanillaZhCN, ...options.defaultPacks] : [vanillaZhCN]
  return coreCreateI18nStore({
    ...options,
    defaultPacks,
  })
}

export function loadAndActivateLocale(
  store: VanillaI18nStore,
  locale: string,
  loader: () => Promise<VanillaLocalePack>,
): Promise<boolean> {
  return coreLoadAndActivateLocale(store as I18nStore, locale, loader)
}

export function composeLocalePacks<TMessages extends VanillaLocalePack['messages'] = VanillaLocalePack['messages']>(
  locale: string,
  packs: readonly VanillaLocalePack[],
  options?: { readonly dev?: boolean; readonly dir?: VanillaDirection },
): VanillaLocalePack<TMessages> {
  return coreComposeLocalePacks<TMessages>(locale, packs, options)
}
