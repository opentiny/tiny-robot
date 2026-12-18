import { canSetModelFieldValue, resolveModelFeatureValues } from './featureFields'
import { filterModelOptions, getDuplicateModelIds, groupModelOptions, normalizeModelOptions } from './options'
import {
  MODEL_SELECTOR_DEFAULTS,
  type ModelSelectorCoreConfig,
  type ModelSelectorFeatureValue,
  type ModelSelectorFeatureValues,
  type ModelSelectorField,
  type ModelSelectorOption,
  type ModelSelectorOptionGroup,
  type ModelSelectorSnapshot,
  type NormalizedModelSelectorOption,
} from './types'

export interface ModelSelectorInternalState {
  readonly internalValue: string | null
  readonly internalOpen: boolean
  readonly storedFeatureValues: ModelSelectorFeatureValues
  readonly query: string
  readonly highlightedKey: string | null
  readonly lastTrackedSelectedValue: string | null
}

export interface ModelSelectorDerivedState<TIcon = unknown> {
  readonly selectedValue: string | null
  readonly rawOpen: boolean
  readonly isOpen: boolean
  readonly disabled: boolean
  readonly searchable: boolean
  readonly query: string
  readonly normalizedOptions: readonly NormalizedModelSelectorOption<TIcon>[]
  readonly duplicateIds: readonly string[]
  readonly visibleOptions: readonly NormalizedModelSelectorOption<TIcon>[]
  readonly groups: readonly ModelSelectorOptionGroup<TIcon>[]
  readonly isEmpty: boolean
  readonly currentOption: NormalizedModelSelectorOption<TIcon> | null
  readonly currentFields: readonly ModelSelectorField[]
  readonly currentValues: ModelSelectorFeatureValues
  readonly triggerLabel: string
  readonly triggerText: string
  readonly highlightedKey: string | null
  readonly highlightedOption: NormalizedModelSelectorOption<TIcon> | null
}

export interface SelectOptionResult {
  readonly changed: boolean
  readonly shouldClose: boolean
}

export interface ModelSelectorStore<TIcon = unknown> {
  /** Subscribes to store state changes. Safe for duplicate subscriptions and unsubscribing during notify. */
  subscribe: (listener: () => void) => () => void
  /** Returns a memoized immutable internal state snapshot (ideal for React useSyncExternalStore). */
  getInternalSnapshot: () => ModelSelectorInternalState
  /** Returns a memoized immutable derived snapshot for the current config (ideal for Vue / Angular / headless usage). */
  getSnapshot: () => ModelSelectorDerivedState<TIcon>
  /** Purely derives a snapshot combining current internal state with an explicit config (ideal for React render phase). */
  deriveSnapshot: (configOverride?: ModelSelectorCoreConfig<TIcon>) => ModelSelectorDerivedState<TIcon>
  /** Syncs host component props/inputs into the store. */
  syncConfig: (
    nextConfig: ModelSelectorCoreConfig<TIcon>,
    options?: { silent?: boolean; silentConfigOnly?: boolean; force?: boolean },
  ) => void
  /** Explicit domain commands (no generic setState). */
  requestOpen: () => boolean
  requestClose: () => boolean
  setOpen: (nextOpen: boolean) => boolean
  toggleOpen: () => boolean
  selectOption: (optionId: string) => SelectOptionResult
  selectHighlightedOption: () => SelectOptionResult
  setFeatureValue: (key: string, value: ModelSelectorFeatureValue) => boolean
  setQuery: (query: string) => void
  clearQuery: () => void
  setHighlightedKey: (key: string | null) => void
  resetHighlight: () => void
  moveHighlight: (step: 1 | -1) => void
  highlightBoundary: (boundary: 'first' | 'last') => void
  resetPanelTransientState: () => void
}

const EMPTY_MODELS: readonly never[] = Object.freeze([])
const EMPTY_FEATURE_VALUES: ModelSelectorFeatureValues = Object.freeze({})

function shallowEqualRecord(
  a: Readonly<Record<string, unknown>> | undefined,
  b: Readonly<Record<string, unknown>> | undefined,
): boolean {
  if (Object.is(a, b)) return true
  if (!a || !b) return false
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key) || !Object.is(a[key], b[key])) {
      return false
    }
  }
  return true
}

function resolveHighlightKey<TIcon>(
  selectableOptions: readonly NormalizedModelSelectorOption<TIcon>[],
  visibleById: ReadonlyMap<string, NormalizedModelSelectorOption<TIcon>>,
  visibleByKey: ReadonlyMap<string, NormalizedModelSelectorOption<TIcon>>,
  selectedValue: string | null,
  currentHighlightedKey: string | null,
  lastTrackedSelectedValue: string | null,
): string | null {
  const candidateSelected = selectedValue !== null ? visibleById.get(selectedValue) : undefined
  const selectedOption = candidateSelected && !candidateSelected.disabled ? candidateSelected : undefined

  if (selectedValue !== lastTrackedSelectedValue && selectedOption) {
    return selectedOption.key
  }

  if (currentHighlightedKey) {
    const existing = visibleByKey.get(currentHighlightedKey)
    if (existing && !existing.disabled) {
      return currentHighlightedKey
    }
  }

  if (selectedOption) {
    return selectedOption.key
  }

  return selectableOptions[0]?.key ?? null
}

interface StoreDerivationCache<TIcon> {
  // Layer 1: normalized models & duplicate IDs
  l1Epoch: number
  l1Models: readonly ModelSelectorOption<TIcon>[] | undefined
  l1UnwrapIcon: ModelSelectorCoreConfig<TIcon>['unwrapIcon']
  normalizedOptions: readonly NormalizedModelSelectorOption<TIcon>[]
  duplicateIds: readonly string[]
  optionById: Map<string, NormalizedModelSelectorOption<TIcon>>

  // Layer 2: filtered & grouped options
  l2Epoch: number
  l2NormalizedOptions: readonly NormalizedModelSelectorOption<TIcon>[] | undefined
  l2Query: string
  l2Searchable: boolean
  l2FilterMethod: ModelSelectorCoreConfig<TIcon>['filterMethod']
  visibleOptions: readonly NormalizedModelSelectorOption<TIcon>[]
  groups: readonly ModelSelectorOptionGroup<TIcon>[]
  selectableOptions: readonly NormalizedModelSelectorOption<TIcon>[]
  visibleById: Map<string, NormalizedModelSelectorOption<TIcon>>
  visibleByKey: Map<string, NormalizedModelSelectorOption<TIcon>>

  // Layer 3: active selection, feature fields/values & trigger text
  l3Epoch: number
  l3NormalizedOptions: readonly NormalizedModelSelectorOption<TIcon>[] | undefined
  l3SelectedValue: string | null
  l3InputFeatureValues: ModelSelectorFeatureValues | undefined
  l3Placeholder: string
  l3RenderTriggerText: ModelSelectorCoreConfig<TIcon>['renderTriggerText']
  currentOption: NormalizedModelSelectorOption<TIcon> | null
  currentFields: readonly ModelSelectorField[]
  currentValues: ModelSelectorFeatureValues
  triggerLabel: string
  triggerText: string
}

function createDerivationCache<TIcon>(): StoreDerivationCache<TIcon> {
  return {
    l1Epoch: -1,
    l1Models: undefined,
    l1UnwrapIcon: undefined,
    normalizedOptions: EMPTY_MODELS,
    duplicateIds: EMPTY_MODELS,
    optionById: new Map(),

    l2Epoch: -1,
    l2NormalizedOptions: undefined,
    l2Query: '',
    l2Searchable: false,
    l2FilterMethod: undefined,
    visibleOptions: EMPTY_MODELS,
    groups: EMPTY_MODELS,
    selectableOptions: EMPTY_MODELS,
    visibleById: new Map(),
    visibleByKey: new Map(),

    l3Epoch: -1,
    l3NormalizedOptions: undefined,
    l3SelectedValue: null,
    l3InputFeatureValues: undefined,
    l3Placeholder: '',
    l3RenderTriggerText: undefined,
    currentOption: null,
    currentFields: EMPTY_MODELS,
    currentValues: EMPTY_FEATURE_VALUES,
    triggerLabel: '',
    triggerText: '',
  }
}

function deriveSnapshotWithCache<TIcon = unknown>(
  internal: ModelSelectorInternalState,
  config: ModelSelectorCoreConfig<TIcon>,
  flags: {
    valueControlled: boolean
    openControlled: boolean
    featureValuesControlled: boolean
  },
  cache: StoreDerivationCache<TIcon>,
  forceEpoch: number,
): ModelSelectorDerivedState<TIcon> {
  const models = config.models ?? EMPTY_MODELS
  const disabled = Boolean(config.disabled)
  const searchable = Boolean(config.searchable)
  const placeholder = config.placeholder ?? MODEL_SELECTOR_DEFAULTS.placeholder

  const selectedValue = flags.valueControlled ? (config.value ?? null) : internal.internalValue
  const rawOpen = flags.openControlled ? Boolean(config.open) : internal.internalOpen
  const isOpen = rawOpen && !disabled

  // Layer 1: normalize & deduplicate models only when models/unwrapIcon/forceEpoch changes.
  if (cache.l1Epoch !== forceEpoch || cache.l1Models !== models || cache.l1UnwrapIcon !== config.unwrapIcon) {
    const normalizedOptions = normalizeModelOptions(models, { unwrapIcon: config.unwrapIcon })
    const duplicateIds = Object.freeze(getDuplicateModelIds(models))
    const optionById = new Map<string, NormalizedModelSelectorOption<TIcon>>()
    for (const option of normalizedOptions) {
      optionById.set(option.id, option)
    }
    cache.l1Epoch = forceEpoch
    cache.l1Models = models
    cache.l1UnwrapIcon = config.unwrapIcon
    cache.normalizedOptions = normalizedOptions
    cache.duplicateIds = duplicateIds
    cache.optionById = optionById
  }

  const { normalizedOptions, duplicateIds, optionById } = cache

  // Layer 2: filter & group options only when normalizedOptions/query/searchable/filterMethod/forceEpoch changes.
  const effectiveQuery = isOpen && searchable ? internal.query : ''
  if (
    cache.l2Epoch !== forceEpoch ||
    cache.l2NormalizedOptions !== normalizedOptions ||
    cache.l2Query !== effectiveQuery ||
    cache.l2Searchable !== searchable ||
    cache.l2FilterMethod !== config.filterMethod
  ) {
    const visibleOptions = filterModelOptions(normalizedOptions, effectiveQuery, searchable, config.filterMethod)
    const groups = groupModelOptions(visibleOptions)
    const selectableOptions: NormalizedModelSelectorOption<TIcon>[] = []
    const visibleById = new Map<string, NormalizedModelSelectorOption<TIcon>>()
    const visibleByKey = new Map<string, NormalizedModelSelectorOption<TIcon>>()
    for (const group of groups) {
      for (const option of group.items) {
        visibleById.set(option.id, option)
        visibleByKey.set(option.key, option)
        if (!option.disabled) {
          selectableOptions.push(option)
        }
      }
    }
    cache.l2Epoch = forceEpoch
    cache.l2NormalizedOptions = normalizedOptions
    cache.l2Query = effectiveQuery
    cache.l2Searchable = searchable
    cache.l2FilterMethod = config.filterMethod
    cache.visibleOptions = visibleOptions
    cache.groups = groups
    cache.selectableOptions = selectableOptions
    cache.visibleById = visibleById
    cache.visibleByKey = visibleByKey
  }

  const { visibleOptions, groups, selectableOptions, visibleById, visibleByKey } = cache
  const isEmpty = visibleOptions.length === 0

  // Layer 3: resolve active option, feature fields/values & trigger text.
  const inputFeatureValues = flags.featureValuesControlled
    ? (config.featureValues ?? EMPTY_FEATURE_VALUES)
    : internal.storedFeatureValues
  if (
    cache.l3Epoch !== forceEpoch ||
    cache.l3NormalizedOptions !== normalizedOptions ||
    !Object.is(cache.l3SelectedValue, selectedValue) ||
    cache.l3InputFeatureValues !== inputFeatureValues ||
    cache.l3Placeholder !== placeholder ||
    cache.l3RenderTriggerText !== config.renderTriggerText
  ) {
    const currentOption = selectedValue !== null ? (optionById.get(selectedValue) ?? null) : null
    const currentFields = currentOption?.raw.features ?? EMPTY_MODELS
    const currentValues = resolveModelFeatureValues(currentFields, inputFeatureValues)
    const triggerLabel = currentOption?.label ?? placeholder
    const triggerText =
      (currentOption && config.renderTriggerText?.({ model: currentOption.raw, featureValues: currentValues })) ||
      triggerLabel
    cache.l3Epoch = forceEpoch
    cache.l3NormalizedOptions = normalizedOptions
    cache.l3SelectedValue = selectedValue
    cache.l3InputFeatureValues = inputFeatureValues
    cache.l3Placeholder = placeholder
    cache.l3RenderTriggerText = config.renderTriggerText
    cache.currentOption = currentOption
    cache.currentFields = currentFields
    cache.currentValues = currentValues
    cache.triggerLabel = triggerLabel
    cache.triggerText = triggerText
  }

  const { currentOption, currentFields, currentValues, triggerLabel, triggerText } = cache

  // Layer 4: O(1) open/highlight resolution with structural sharing of Layers 1-3.
  const effectiveHighlightedKey = isOpen
    ? resolveHighlightKey(
        selectableOptions,
        visibleById,
        visibleByKey,
        selectedValue,
        internal.highlightedKey,
        internal.lastTrackedSelectedValue,
      )
    : null
  const highlightedOption = effectiveHighlightedKey ? (visibleByKey.get(effectiveHighlightedKey) ?? null) : null

  return Object.freeze({
    selectedValue,
    rawOpen,
    isOpen,
    disabled,
    searchable,
    query: effectiveQuery,
    normalizedOptions,
    duplicateIds,
    visibleOptions,
    groups,
    isEmpty,
    currentOption,
    currentFields,
    currentValues,
    triggerLabel,
    triggerText,
    highlightedKey: effectiveHighlightedKey,
    highlightedOption,
  })
}

export function deriveModelSelectorSnapshot<TIcon = unknown>(
  internal: ModelSelectorInternalState,
  config: ModelSelectorCoreConfig<TIcon>,
  flags: {
    valueControlled: boolean
    openControlled: boolean
    featureValuesControlled: boolean
  },
): ModelSelectorDerivedState<TIcon> {
  return deriveSnapshotWithCache(internal, config, flags, createDerivationCache<TIcon>(), 0)
}

export function createModelSelectorStore<TIcon = unknown>(
  initialConfig: ModelSelectorCoreConfig<TIcon> = {},
): ModelSelectorStore<TIcon> {
  const valueControlled = initialConfig.valueControlled ?? initialConfig.value !== undefined
  const openControlled = initialConfig.openControlled ?? initialConfig.open !== undefined
  const featureValuesControlled = initialConfig.featureValuesControlled ?? initialConfig.featureValues !== undefined
  const flags = { valueControlled, openControlled, featureValuesControlled }

  let config: ModelSelectorCoreConfig<TIcon> = { ...initialConfig }

  const initialDefaultValue = initialConfig.defaultValue ?? MODEL_SELECTOR_DEFAULTS.defaultValue
  const initialDefaultOpen = initialConfig.disabled
    ? false
    : (initialConfig.defaultOpen ?? MODEL_SELECTOR_DEFAULTS.defaultOpen)
  const initialSelectedValue = valueControlled ? (initialConfig.value ?? null) : initialDefaultValue

  let internalState: ModelSelectorInternalState = Object.freeze({
    internalValue: initialDefaultValue,
    internalOpen: initialDefaultOpen,
    storedFeatureValues: Object.freeze({ ...(initialConfig.defaultFeatureValues ?? {}) }),
    query: '',
    highlightedKey: null,
    lastTrackedSelectedValue: initialSelectedValue,
  })

  const derivationCache = createDerivationCache<TIcon>()
  const overrideCache = createDerivationCache<TIcon>()
  let forceEpoch = 0

  // Seed initial uncontrolled feature values so historical snapshots are consistent from mount.
  if (!featureValuesControlled && initialSelectedValue !== null) {
    const initialModel = (config.models ?? EMPTY_MODELS).find((model) => model.id === initialSelectedValue)
    if (initialModel?.features?.length) {
      const seededValues = resolveModelFeatureValues(initialModel.features, internalState.storedFeatureValues)
      if (Object.entries(seededValues).some(([key, val]) => internalState.storedFeatureValues[key] !== val)) {
        internalState = Object.freeze({
          ...internalState,
          storedFeatureValues: Object.freeze({
            ...internalState.storedFeatureValues,
            ...seededValues,
          }),
        })
      }
    }
  }

  let cachedSnapshot: ModelSelectorDerivedState<TIcon> | null = null
  let lastWarnedDuplicateSignature = ''
  let warnedValueModeSwitch = false
  let warnedOpenModeSwitch = false
  let warnedFeatureValuesModeSwitch = false

  const listeners = new Set<() => void>()
  const pendingEvents: Array<() => void> = []
  let commandDepth = 0
  let flushingEvents = false

  function flushPendingEvents() {
    if (flushingEvents || commandDepth > 0) {
      return
    }
    flushingEvents = true
    try {
      while (pendingEvents.length > 0) {
        const deliver = pendingEvents.shift()!
        deliver()
      }
    } catch (error) {
      pendingEvents.length = 0
      throw error
    } finally {
      flushingEvents = false
    }
  }

  function runCommand<T>(fn: () => T): T {
    commandDepth += 1
    let failed = false
    try {
      return fn()
    } catch (error) {
      failed = true
      throw error
    } finally {
      commandDepth -= 1
      if (commandDepth === 0) {
        if (failed) {
          pendingEvents.length = 0
        } else {
          flushPendingEvents()
        }
      }
    }
  }

  function maybeWarnDuplicates(derived: ModelSelectorDerivedState<TIcon>) {
    if (!config.devWarnings) return
    const signature = derived.duplicateIds.join(',')
    if (signature && signature !== lastWarnedDuplicateSignature) {
      lastWarnedDuplicateSignature = signature
      console.warn(
        `[TrModelSelector] model IDs must be unique. Duplicate IDs are ignored: ${derived.duplicateIds.join(', ')}`,
      )
    } else if (!signature) {
      lastWarnedDuplicateSignature = ''
    }
  }

  function notify() {
    cachedSnapshot = null
    // Snapshot listener list before iterating so unsubscribing mid-notification is safe.
    for (const listener of [...listeners]) {
      if (listeners.has(listener)) {
        listener()
      }
    }
  }

  function updateInternal(patch: Partial<ModelSelectorInternalState>, shouldNotify = true): boolean {
    const nextState: ModelSelectorInternalState = Object.freeze({
      internalValue: patch.internalValue !== undefined ? patch.internalValue : internalState.internalValue,
      internalOpen: patch.internalOpen !== undefined ? patch.internalOpen : internalState.internalOpen,
      storedFeatureValues:
        patch.storedFeatureValues !== undefined
          ? Object.freeze({ ...patch.storedFeatureValues })
          : internalState.storedFeatureValues,
      query: patch.query !== undefined ? patch.query : internalState.query,
      highlightedKey: patch.highlightedKey !== undefined ? patch.highlightedKey : internalState.highlightedKey,
      lastTrackedSelectedValue:
        patch.lastTrackedSelectedValue !== undefined
          ? patch.lastTrackedSelectedValue
          : internalState.lastTrackedSelectedValue,
    })

    const changed =
      !Object.is(nextState.internalValue, internalState.internalValue) ||
      nextState.internalOpen !== internalState.internalOpen ||
      !shallowEqualRecord(nextState.storedFeatureValues, internalState.storedFeatureValues) ||
      nextState.query !== internalState.query ||
      !Object.is(nextState.highlightedKey, internalState.highlightedKey) ||
      !Object.is(nextState.lastTrackedSelectedValue, internalState.lastTrackedSelectedValue)

    if (!changed) {
      return false
    }

    internalState = nextState
    cachedSnapshot = null
    if (shouldNotify) {
      notify()
    }
    return true
  }

  function getSnapshot(): ModelSelectorDerivedState<TIcon> {
    if (!cachedSnapshot) {
      cachedSnapshot = deriveSnapshotWithCache(internalState, config, flags, derivationCache, forceEpoch)
      maybeWarnDuplicates(cachedSnapshot)
    }
    return cachedSnapshot
  }

  function getCurrentPublicSnapshot(derived: ModelSelectorDerivedState<TIcon>): ModelSelectorSnapshot {
    return Object.freeze({
      modelId: derived.selectedValue,
      featureValues: Object.freeze({ ...derived.currentValues }),
    })
  }

  function setOpen(nextOpen: boolean): boolean {
    return runCommand(() => {
      const derived = getSnapshot()
      if (nextOpen && derived.disabled) {
        return false
      }
      if (derived.rawOpen === nextOpen) {
        return false
      }

      const onOpenChange = config.onOpenChange
      pendingEvents.push(() => onOpenChange?.(nextOpen))

      if (!openControlled) {
        updateInternal(nextOpen ? { internalOpen: true } : { internalOpen: false, query: '', highlightedKey: null })
      }

      return true
    })
  }

  function syncConfig(
    nextConfig: ModelSelectorCoreConfig<TIcon>,
    options?: { silent?: boolean; silentConfigOnly?: boolean; force?: boolean },
  ) {
    runCommand(() => {
      const prevConfig = config
      const prevDerived = getSnapshot()

      if (nextConfig.devWarnings) {
        const nextValueControlled = nextConfig.valueControlled ?? nextConfig.value !== undefined
        if (!warnedValueModeSwitch && nextValueControlled !== valueControlled) {
          warnedValueModeSwitch = true
          console.warn(
            '[TrModelSelector] modelValue cannot switch between controlled and uncontrolled modes during the component lifetime.',
          )
        }

        const nextOpenControlled = nextConfig.openControlled ?? nextConfig.open !== undefined
        if (!warnedOpenModeSwitch && nextOpenControlled !== openControlled) {
          warnedOpenModeSwitch = true
          console.warn(
            '[TrModelSelector] open cannot switch between controlled and uncontrolled modes during the component lifetime.',
          )
        }

        const nextFeatureValuesControlled = nextConfig.featureValuesControlled ?? nextConfig.featureValues !== undefined
        if (!warnedFeatureValuesModeSwitch && nextFeatureValuesControlled !== featureValuesControlled) {
          warnedFeatureValuesModeSwitch = true
          console.warn(
            '[TrModelSelector] featureValues cannot switch between controlled and uncontrolled modes during the component lifetime.',
          )
        }
      }

      const configChanged =
        Boolean(options?.force) ||
        prevConfig.models !== nextConfig.models ||
        !Object.is(prevConfig.value, nextConfig.value) ||
        prevConfig.open !== nextConfig.open ||
        prevConfig.featureValues !== nextConfig.featureValues ||
        prevConfig.disabled !== nextConfig.disabled ||
        prevConfig.searchable !== nextConfig.searchable ||
        prevConfig.placeholder !== nextConfig.placeholder ||
        prevConfig.searchPlaceholder !== nextConfig.searchPlaceholder ||
        prevConfig.emptyText !== nextConfig.emptyText ||
        prevConfig.closeOnSelect !== nextConfig.closeOnSelect ||
        prevConfig.filterMethod !== nextConfig.filterMethod ||
        prevConfig.renderTriggerText !== nextConfig.renderTriggerText ||
        prevConfig.unwrapIcon !== nextConfig.unwrapIcon ||
        prevConfig.devWarnings !== nextConfig.devWarnings

      if (options?.force) {
        forceEpoch += 1
      }

      config = { ...nextConfig }

      let internalMutated = false

      // Only emit close when disabled actually transitions from false -> true while still open.
      const disabledTransitionedToTrue = Boolean(nextConfig.disabled) && !prevDerived.disabled
      const nextRawOpen = openControlled ? Boolean(nextConfig.open) : prevDerived.rawOpen
      const shouldEmitDisabledClose = disabledTransitionedToTrue && prevDerived.rawOpen && nextRawOpen
      if (shouldEmitDisabledClose && !openControlled) {
        internalMutated =
          updateInternal({ internalOpen: false, query: '', highlightedKey: null }, false) || internalMutated
      }

      // If searchable mode changes, clear query just like Vue's watch(searchable).
      if (Boolean(prevConfig.searchable) !== Boolean(nextConfig.searchable) && internalState.query !== '') {
        internalMutated = updateInternal({ query: '' }, false) || internalMutated
      }

      // If panel transitioned from open -> closed (e.g. controlled open became false or disabled became true), reset transient panel state.
      const nextDerivedPreview = deriveSnapshotWithCache(internalState, config, flags, derivationCache, forceEpoch)
      if (prevDerived.isOpen && !nextDerivedPreview.isOpen) {
        internalMutated = updateInternal({ query: '', highlightedKey: null }, false) || internalMutated
      }

      // Track selectedValue changes for highlight synchronization.
      if (!Object.is(nextDerivedPreview.selectedValue, internalState.lastTrackedSelectedValue)) {
        const selectedOption = nextDerivedPreview.visibleOptions.find(
          (option) => option.id === nextDerivedPreview.selectedValue && !option.disabled,
        )
        internalMutated =
          updateInternal(
            {
              lastTrackedSelectedValue: nextDerivedPreview.selectedValue,
              highlightedKey: selectedOption ? selectedOption.key : internalState.highlightedKey,
            },
            false,
          ) || internalMutated
      }

      // Keep uncontrolled storedFeatureValues seeded with defaults for the active model.
      if (!featureValuesControlled) {
        const latestDerived = deriveSnapshotWithCache(internalState, config, flags, derivationCache, forceEpoch)
        if (
          Object.entries(latestDerived.currentValues).some(
            ([key, value]) => internalState.storedFeatureValues[key] !== value,
          )
        ) {
          internalMutated =
            updateInternal(
              {
                storedFeatureValues: {
                  ...internalState.storedFeatureValues,
                  ...latestDerived.currentValues,
                },
              },
              false,
            ) || internalMutated
        }
      }

      if (shouldEmitDisabledClose) {
        const onOpenChange = config.onOpenChange
        pendingEvents.push(() => onOpenChange?.(false))
      }

      if (configChanged || internalMutated) {
        cachedSnapshot = null
        const shouldNotify = !options?.silent && !options?.silentConfigOnly
        if (shouldNotify) {
          notify()
        }
      }
    })
  }

  function selectOption(optionId: string): SelectOptionResult {
    return runCommand(() => {
      const derived = getSnapshot()
      if (derived.disabled) {
        return { changed: false, shouldClose: false }
      }

      const normalizedOption = derived.normalizedOptions.find((item) => item.id === optionId)

      if (!normalizedOption || normalizedOption.disabled) {
        return { changed: false, shouldClose: false }
      }

      const previous = getCurrentPublicSnapshot(derived)
      const inputValues = featureValuesControlled ? (config.featureValues ?? {}) : internalState.storedFeatureValues
      const nextFeatureValues = resolveModelFeatureValues(normalizedOption.raw.features, inputValues)
      const current: ModelSelectorSnapshot = Object.freeze({
        modelId: normalizedOption.id,
        featureValues: nextFeatureValues,
      })

      let changed = false
      if (!Object.is(derived.selectedValue, normalizedOption.id)) {
        changed = true
        const onValueChange = config.onValueChange
        const onChange = config.onChange
        pendingEvents.push(
          () => onValueChange?.(normalizedOption.id),
          () => onChange?.(current, previous),
        )
        if (!valueControlled) {
          const nextStoredFeatureValues = !featureValuesControlled
            ? { ...internalState.storedFeatureValues, ...nextFeatureValues }
            : internalState.storedFeatureValues
          updateInternal({
            internalValue: normalizedOption.id,
            lastTrackedSelectedValue: normalizedOption.id,
            highlightedKey: normalizedOption.key,
            storedFeatureValues: nextStoredFeatureValues,
          })
        }
      }

      const closeOnSelect = config.closeOnSelect ?? MODEL_SELECTOR_DEFAULTS.closeOnSelect
      return {
        changed,
        shouldClose: closeOnSelect,
      }
    })
  }

  function selectHighlightedOption(): SelectOptionResult {
    const derived = getSnapshot()
    if (derived.disabled || !derived.highlightedOption) {
      return { changed: false, shouldClose: false }
    }
    return selectOption(derived.highlightedOption.id)
  }

  function setFeatureValue(key: string, value: ModelSelectorFeatureValue): boolean {
    return runCommand(() => {
      const derived = getSnapshot()
      const option = derived.currentOption
      const field = derived.currentFields.find((item) => item.key === key)

      if (
        !option ||
        derived.disabled ||
        option.disabled ||
        !field ||
        !canSetModelFieldValue(field, value) ||
        derived.currentValues[key] === value
      ) {
        return false
      }

      const previous = getCurrentPublicSnapshot(derived)
      const nextFeatureValues = Object.freeze({ ...previous.featureValues, [key]: value })
      const currentSnapshot = Object.freeze({
        modelId: option.id,
        featureValues: nextFeatureValues,
      })
      const onChange = config.onChange
      pendingEvents.push(() => onChange?.(currentSnapshot, previous))

      if (!featureValuesControlled) {
        updateInternal({
          storedFeatureValues: {
            ...internalState.storedFeatureValues,
            ...previous.featureValues,
            [key]: value,
          },
        })
      }

      return true
    })
  }

  function setQuery(query: string) {
    const nextDerived = deriveSnapshotWithCache({ ...internalState, query }, config, flags, derivationCache, forceEpoch)
    updateInternal({ query, highlightedKey: nextDerived.highlightedKey })
  }

  function clearQuery() {
    setQuery('')
  }

  function setHighlightedKey(key: string | null) {
    if (key === null) {
      updateInternal({ highlightedKey: null })
      return
    }
    getSnapshot()
    const option = derivationCache.visibleByKey.get(key)
    if (option && !option.disabled) {
      updateInternal({ highlightedKey: option.key })
    }
  }

  function resetHighlight() {
    updateInternal({ highlightedKey: null })
  }

  function moveHighlight(step: 1 | -1) {
    const derived = getSnapshot()
    const selectableOptions = derivationCache.selectableOptions
    if (selectableOptions.length === 0) {
      updateInternal({ highlightedKey: null })
      return
    }

    const currentIndex = selectableOptions.findIndex((option) => option.key === derived.highlightedKey)
    if (currentIndex < 0) {
      const boundaryIndex = step === 1 ? 0 : selectableOptions.length - 1
      updateInternal({ highlightedKey: selectableOptions[boundaryIndex]?.key ?? null })
      return
    }

    const nextIndex = (currentIndex + step + selectableOptions.length) % selectableOptions.length
    updateInternal({ highlightedKey: selectableOptions[nextIndex]?.key ?? null })
  }

  function highlightBoundary(boundary: 'first' | 'last') {
    getSnapshot()
    const selectableOptions = derivationCache.selectableOptions
    const option = boundary === 'first' ? selectableOptions[0] : selectableOptions[selectableOptions.length - 1]
    updateInternal({ highlightedKey: option?.key ?? null })
  }

  function resetPanelTransientState() {
    updateInternal({ query: '', highlightedKey: null })
  }

  // Trigger initial duplicate warning if configured.
  getSnapshot()

  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getInternalSnapshot() {
      return internalState
    },
    getSnapshot,
    deriveSnapshot(configOverride?: ModelSelectorCoreConfig<TIcon>) {
      if (!configOverride) {
        return getSnapshot()
      }
      return deriveSnapshotWithCache(internalState, configOverride, flags, overrideCache, forceEpoch)
    },
    syncConfig,
    requestOpen: () => setOpen(true),
    requestClose: () => setOpen(false),
    setOpen,
    toggleOpen: () => setOpen(!getSnapshot().isOpen),
    selectOption,
    selectHighlightedOption,
    setFeatureValue,
    setQuery,
    clearQuery,
    setHighlightedKey,
    resetHighlight,
    moveHighlight,
    highlightBoundary,
    resetPanelTransientState,
  }
}
