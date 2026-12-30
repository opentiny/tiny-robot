import { describe, expect, it, vi } from 'vitest'
import { getDeepActiveElement, isComposingKeyboardEvent, isFocusInsideElement } from '../src/dom'
import {
  canSetModelFieldValue,
  createModelSelectorStore,
  filterModelOptions,
  focusTriggerInRoot,
  getDuplicateModelIds,
  groupModelOptions,
  handleListboxKeydown,
  handlePanelKeydown,
  handleSearchKeydown,
  handleTriggerKeydown,
  isModelFieldValue,
  normalizeModelFields,
  normalizeModelOptions,
  normalizePanelClass,
  observePanelMinWidth,
  pickModelFeatureValues,
  resolveModelFeatureValues,
  scrollOptionIntoView,
  type ModelSelectorCoreConfig,
  type ModelSelectorDerivedState,
  type ModelSelectorField,
  type ModelSelectorOption,
  type ModelSelectorStore,
} from '../src/model-selector'
import { assertCoreStoreInvariants } from './helpers/storeContract'

const SAMPLE_MODELS: readonly ModelSelectorOption[] = [
  {
    id: 'alpha',
    label: 'Alpha model',
    description: 'Fast multimodal model',
    group: 'Team Alpha',
    features: [
      { key: 'search', label: 'Search', type: 'switch', defaultValue: false },
      {
        key: 'mode',
        label: 'Mode',
        type: 'select',
        defaultValue: 'off',
        options: [
          { value: 'off', label: 'Off' },
          { value: 'high', label: 'High' },
          { value: 'locked', label: 'Locked', disabled: true },
        ],
      },
      { key: 'frozen', label: 'Frozen', type: 'switch', disabled: true, defaultValue: true },
    ],
  },
  {
    id: 'locked',
    label: 'Locked model',
    description: 'Unavailable model',
    group: 'Team Alpha',
    disabled: true,
  },
  {
    id: 'beta',
    label: 'Beta model',
    description: 'Reasoning model',
    group: 'Team Beta',
    features: [{ key: 'search', label: 'Search', type: 'switch', defaultValue: true }],
  },
]

function createFakeKeyEvent(init: {
  key: string
  defaultPrevented?: boolean
  isComposing?: boolean
  keyCode?: number
}) {
  let prevented = Boolean(init.defaultPrevented)
  return {
    key: init.key,
    get defaultPrevented() {
      return prevented
    },
    isComposing: Boolean(init.isComposing),
    keyCode: init.keyCode ?? 0,
    preventDefault: vi.fn(() => {
      prevented = true
    }),
  } as unknown as KeyboardEvent
}

describe('createModelSelectorStore — shared Core store contract', () => {
  it('satisfies assertCoreStoreInvariants for open/close state', () => {
    const baseConfig: ModelSelectorCoreConfig = {
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      defaultOpen: false,
    }

    assertCoreStoreInvariants<ModelSelectorDerivedState, ModelSelectorStore, ModelSelectorCoreConfig>({
      createUncontrolled: () => createModelSelectorStore(baseConfig),
      triggerNoop: (store) => {
        store.requestClose()
        store.selectOption('locked')
        store.selectOption('missing')
      },
      triggerChange: (store) => {
        store.requestOpen()
      },
      triggerSecondChange: (store) => {
        store.requestClose()
      },
      readValue: (snapshot) => ({
        isOpen: snapshot.isOpen,
        selectedValue: snapshot.selectedValue,
        currentValues: snapshot.currentValues,
      }),
      sameConfig: baseConfig,
      controlled: {
        syncConfigBeforeAttempt: true,
        createControlled: () => {
          const onOpenChange = vi.fn()
          const lockedConfig: ModelSelectorCoreConfig = {
            models: SAMPLE_MODELS,
            value: 'alpha',
            open: false,
            onOpenChange,
          }
          return {
            store: createModelSelectorStore({ ...lockedConfig, open: true }),
            lockedConfig,
            expectedLockedValue: {
              isOpen: false,
              selectedValue: 'alpha',
              currentValues: { search: false, mode: 'off', frozen: true },
            },
            getCallbackCount: () => onOpenChange.mock.calls.length,
          }
        },
        triggerAttemptedChange: (store) => {
          store.requestOpen()
        },
      },
      // Pure highlight movement (without altering selection, query, or models) must preserve Layers 1-3 references.
      prepareLocalChange: (store) => {
        store.requestOpen()
      },
      triggerLocalChange: (store) => {
        store.setHighlightedKey('id:beta')
      },
      readLocalState: (snapshot) => snapshot.highlightedKey,
      readStableSlices: (snapshot) => ({
        normalizedOptions: snapshot.normalizedOptions,
        duplicateIds: snapshot.duplicateIds,
        visibleOptions: snapshot.visibleOptions,
        groups: snapshot.groups,
        currentOption: snapshot.currentOption,
        currentFields: snapshot.currentFields,
        currentValues: snapshot.currentValues,
      }),
      // Render-phase deriveSnapshot must converge closed transient state (query/highlightedKey)
      // identically to post-commit getSnapshot after silentConfigOnly sync.
      silentSyncConsistency: {
        createStore: () => {
          const store = createModelSelectorStore({
            models: SAMPLE_MODELS,
            value: 'alpha',
            open: true,
            searchable: true,
          })
          store.setQuery('model')
          store.setHighlightedKey('id:beta')
          return store
        },
        nextConfig: {
          models: SAMPLE_MODELS,
          value: 'alpha',
          open: false,
          searchable: true,
        },
      },
    })
  })

  it('satisfies assertCoreStoreInvariants for controlled value rejected update', () => {
    const baseConfig: ModelSelectorCoreConfig = {
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
    }

    assertCoreStoreInvariants<ModelSelectorDerivedState, ModelSelectorStore, ModelSelectorCoreConfig>({
      createUncontrolled: () => createModelSelectorStore(baseConfig),
      triggerNoop: (store) => {
        store.selectOption('alpha')
      },
      triggerChange: (store) => {
        store.selectOption('beta')
      },
      triggerSecondChange: (store) => {
        store.selectOption('alpha')
      },
      readValue: (snapshot) => snapshot.selectedValue,
      sameConfig: baseConfig,
      controlled: {
        syncConfigBeforeAttempt: true,
        createControlled: () => {
          const onValueChange = vi.fn()
          const lockedConfig: ModelSelectorCoreConfig = {
            models: SAMPLE_MODELS,
            value: 'alpha',
            onValueChange,
          }
          return {
            store: createModelSelectorStore({ ...lockedConfig, value: 'beta' }),
            lockedConfig,
            expectedLockedValue: 'alpha',
            getCallbackCount: () => onValueChange.mock.calls.length,
          }
        },
        triggerAttemptedChange: (store) => {
          store.selectOption('beta')
        },
      },
      silentSyncConsistency: {
        createStore: () => {
          const store = createModelSelectorStore({
            models: SAMPLE_MODELS,
            value: 'alpha',
            open: true,
            searchable: true,
          })
          store.setQuery('beta')
          return store
        },
        nextConfig: {
          models: SAMPLE_MODELS,
          value: 'alpha',
          open: true,
          disabled: true,
          searchable: true,
        },
      },
    })
  })

  it('satisfies silentSyncConsistency when an uncontrolled open store becomes disabled', () => {
    const baseConfig: ModelSelectorCoreConfig = {
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      defaultOpen: false,
      searchable: true,
    }

    assertCoreStoreInvariants<ModelSelectorDerivedState, ModelSelectorStore, ModelSelectorCoreConfig>({
      createUncontrolled: () => createModelSelectorStore(baseConfig),
      triggerNoop: (store) => {
        store.requestClose()
      },
      triggerChange: (store) => {
        store.requestOpen()
      },
      triggerSecondChange: (store) => {
        store.requestClose()
      },
      readValue: (snapshot) => ({
        rawOpen: snapshot.rawOpen,
        isOpen: snapshot.isOpen,
        query: snapshot.query,
      }),
      sameConfig: baseConfig,
      silentSyncConsistency: {
        createStore: () => {
          const store = createModelSelectorStore({
            models: SAMPLE_MODELS,
            defaultValue: 'alpha',
            defaultOpen: true,
            searchable: true,
          })
          store.setQuery('alpha')
          store.setHighlightedKey('id:alpha')
          return store
        },
        nextConfig: {
          models: SAMPLE_MODELS,
          defaultValue: 'alpha',
          defaultOpen: true,
          disabled: true,
          searchable: true,
        },
      },
    })
  })

  it('satisfies silentSyncConsistency when searchable toggles from false to true after setQuery', () => {
    const baseConfig: ModelSelectorCoreConfig = {
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      defaultOpen: false,
      searchable: false,
    }

    assertCoreStoreInvariants<ModelSelectorDerivedState, ModelSelectorStore, ModelSelectorCoreConfig>({
      createUncontrolled: () => createModelSelectorStore(baseConfig),
      triggerNoop: (store) => {
        store.requestClose()
      },
      triggerChange: (store) => {
        store.requestOpen()
      },
      triggerSecondChange: (store) => {
        store.requestClose()
      },
      readValue: (snapshot) => ({
        isOpen: snapshot.isOpen,
        searchable: snapshot.searchable,
        query: snapshot.query,
        visibleIds: snapshot.visibleOptions.map((option) => option.id),
      }),
      sameConfig: baseConfig,
      silentSyncConsistency: {
        createStore: () => {
          const store = createModelSelectorStore({
            models: SAMPLE_MODELS,
            value: 'alpha',
            open: true,
            searchable: false,
          })
          store.setQuery('Beta')
          return store
        },
        nextConfig: {
          models: SAMPLE_MODELS,
          value: 'alpha',
          open: true,
          searchable: true,
        },
      },
    })

    // Explicitly verify render-phase deriveSnapshot resets stale query identically to post-commit getSnapshot
    // on searchable false -> true, and still allows subsequent searches once committed.
    const store = createModelSelectorStore({
      models: SAMPLE_MODELS,
      value: 'alpha',
      open: true,
      searchable: false,
    })
    store.setQuery('Beta')

    const enabledSearchConfig: ModelSelectorCoreConfig = {
      models: SAMPLE_MODELS,
      value: 'alpha',
      open: true,
      searchable: true,
    }
    const preSyncDerived = store.deriveSnapshot(enabledSearchConfig)
    expect(preSyncDerived.searchable).toBe(true)
    expect(preSyncDerived.query).toBe('')
    expect(preSyncDerived.visibleOptions.map((option) => option.id)).toEqual(['alpha', 'locked', 'beta'])

    store.syncConfig(enabledSearchConfig, { silentConfigOnly: true })
    const postSyncSnapshot = store.getSnapshot()
    expect(postSyncSnapshot.searchable).toBe(true)
    expect(postSyncSnapshot.query).toBe('')
    expect(postSyncSnapshot.visibleOptions.map((option) => option.id)).toEqual(['alpha', 'locked', 'beta'])

    // Subsequent searches while searchable remains true continue filtering normally.
    store.setQuery('Beta')
    expect(store.getSnapshot().query).toBe('Beta')
    expect(store.getSnapshot().visibleOptions.map((option) => option.id)).toEqual(['beta'])
    expect(store.deriveSnapshot(enabledSearchConfig).query).toBe('Beta')
    expect(store.deriveSnapshot(enabledSearchConfig).visibleOptions.map((option) => option.id)).toEqual(['beta'])
  })

  it('notifies snapshot subscribers before semantic callbacks and supports re-entrant commands', () => {
    const events: string[] = []
    const store: ModelSelectorStore = createModelSelectorStore({
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      defaultOpen: true,
      onValueChange: (val) => {
        events.push(`onValueChange:${val}:snap=${store.getSnapshot().selectedValue}`)
      },
      onChange: (current) => {
        events.push(`onChange:${current.modelId}:open=${store.getSnapshot().isOpen}`)
        // Re-entrant command inside semantic callback must observe latest state and fire cleanly.
        store.requestClose()
      },
      onOpenChange: (open) => {
        events.push(`onOpenChange:${open}:open=${store.getSnapshot().isOpen}`)
      },
    })

    store.subscribe(() => {
      events.push(`subscriber:val=${store.getSnapshot().selectedValue}:open=${store.getSnapshot().isOpen}`)
    })

    store.selectOption('beta')
    expect(events).toEqual([
      'subscriber:val=beta:open=true',
      'onValueChange:beta:snap=beta',
      'onChange:beta:open=true',
      'subscriber:val=beta:open=false',
      'onOpenChange:false:open=false',
    ])
  })

  it('commits full snapshot and clears transient state before firing disabled onOpenChange(false)', () => {
    const config: ModelSelectorCoreConfig = { open: true, searchable: true }
    const store = createModelSelectorStore(config)
    store.setQuery('a')

    const silentSnapshots: unknown[] = []
    let silentNotifications = 0
    store.subscribe(() => {
      silentNotifications += 1
    })

    store.syncConfig(
      {
        ...config,
        disabled: true,
        onOpenChange: (nextOpen) => {
          const { isOpen, disabled, query } = store.getSnapshot()
          silentSnapshots.push({ nextOpen, isOpen, disabled, query })
        },
      },
      { silentConfigOnly: true },
    )

    expect(silentNotifications).toBe(0)
    expect(silentSnapshots).toEqual([{ nextOpen: false, isOpen: false, disabled: true, query: '' }])

    // Also verify standard (non-silent) syncConfig commits snapshot before callback.
    const regularStore = createModelSelectorStore({ open: true, searchable: true })
    regularStore.setQuery('hello')
    const regularSnapshots: unknown[] = []
    regularStore.syncConfig({
      open: true,
      searchable: true,
      disabled: true,
      onOpenChange: () => {
        const { isOpen, disabled, query } = regularStore.getSnapshot()
        regularSnapshots.push({ isOpen, disabled, query })
      },
    })
    expect(regularSnapshots).toEqual([{ isOpen: false, disabled: true, query: '' }])
  })

  it('delivers semantic events in commit order when a subscriber triggers a re-entrant command', () => {
    const changes: Array<string | null> = []
    const store = createModelSelectorStore({
      models: ['a', 'b', 'c'].map((id) => ({ id, label: id })),
      defaultValue: 'a',
      onValueChange: (id) => changes.push(id),
    })

    store.subscribe(() => {
      if (store.getSnapshot().selectedValue === 'b') {
        store.selectOption('c')
        expect(store.getSnapshot().selectedValue).toBe('c')
      }
    })

    store.selectOption('b')
    expect(store.getSnapshot().selectedValue).toBe('c')
    expect(changes).toEqual(['b', 'c'])
  })

  it('retains a visible highlight across search clear and prefers selected option when highlight becomes hidden', () => {
    const models: readonly ModelSelectorOption[] = [
      { id: 'alpha', label: 'Alpha' },
      { id: 'bravo', label: 'Bravo' },
      { id: 'charlie', label: 'Charlie' },
      { id: 'locked', label: 'Locked', disabled: true },
      { id: 'delta', label: 'Delta' },
    ]
    const store = createModelSelectorStore({
      models,
      defaultValue: 'delta',
      defaultOpen: true,
      searchable: true,
    })

    store.setQuery('bravo')
    expect(store.getSnapshot().highlightedOption?.id).toBe('bravo')

    store.setQuery('')
    expect(store.getSnapshot().highlightedOption?.id).toBe('bravo')

    store.setQuery('l')
    expect(store.getSnapshot().highlightedOption?.id).toBe('delta')
  })
})

describe('createModelSelectorStore — behavior & edge cases', () => {
  it('does not implicitly select a model when models load asynchronously', () => {
    const store = createModelSelectorStore({ models: [], placeholder: 'Choose model' })
    expect(store.getSnapshot().selectedValue).toBeNull()
    expect(store.getSnapshot().triggerText).toBe('Choose model')

    store.syncConfig({ models: SAMPLE_MODELS, placeholder: 'Choose model' })
    expect(store.getSnapshot().selectedValue).toBeNull()
    expect(store.getSnapshot().triggerText).toBe('Choose model')
    expect(store.getSnapshot().isOpen).toBe(false)
  })

  it('handles open/close, toggleOpen, disabled transitions, and panel transient reset', () => {
    const onOpenChange = vi.fn()
    const store = createModelSelectorStore({
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      searchable: true,
      onOpenChange,
    })

    expect(store.toggleOpen()).toBe(true)
    expect(store.getSnapshot().isOpen).toBe(true)
    expect(onOpenChange).toHaveBeenLastCalledWith(true)

    store.setQuery('beta')
    expect(store.getSnapshot().query).toBe('beta')
    expect(store.getSnapshot().visibleOptions).toHaveLength(1)

    // Disabling while open closes and notifies
    store.syncConfig({
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      searchable: true,
      disabled: true,
      onOpenChange,
    })
    expect(store.getSnapshot().isOpen).toBe(false)
    expect(store.getSnapshot().query).toBe('')
    expect(onOpenChange).toHaveBeenLastCalledWith(false)

    // Cannot open or select while disabled
    expect(store.requestOpen()).toBe(false)
    expect(store.selectOption('beta')).toEqual({ changed: false, shouldClose: false })
    expect(store.selectHighlightedOption()).toEqual({ changed: false, shouldClose: false })
  })

  it('respects defaultOpen without emitting onOpenChange, and suppresses defaultOpen when disabled', () => {
    const onOpenChange = vi.fn()
    const openStore = createModelSelectorStore({ models: SAMPLE_MODELS, defaultOpen: true, onOpenChange })
    expect(openStore.getSnapshot().isOpen).toBe(true)
    expect(onOpenChange).not.toHaveBeenCalled()

    const disabledStore = createModelSelectorStore({
      models: SAMPLE_MODELS,
      defaultOpen: true,
      disabled: true,
      onOpenChange,
    })
    expect(disabledStore.getSnapshot().isOpen).toBe(false)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('handles keyboard navigation, disabled skipping, boundaries, custom filter, and resetPanelTransientState', () => {
    const store = createModelSelectorStore({
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      defaultOpen: true,
      searchable: true,
      closeOnSelect: false,
    })

    expect(store.getSnapshot().highlightedKey).toBe('id:alpha')

    // ArrowDown skips disabled 'locked' -> 'beta'
    store.moveHighlight(1)
    expect(store.getSnapshot().highlightedKey).toBe('id:beta')

    // Wrap around -> 'alpha'
    store.moveHighlight(1)
    expect(store.getSnapshot().highlightedKey).toBe('id:alpha')

    // ArrowUp wraps to 'beta'
    store.moveHighlight(-1)
    expect(store.getSnapshot().highlightedKey).toBe('id:beta')

    store.highlightBoundary('first')
    expect(store.getSnapshot().highlightedKey).toBe('id:alpha')

    store.highlightBoundary('last')
    expect(store.getSnapshot().highlightedKey).toBe('id:beta')

    // Hovering disabled item is ignored; hovering valid item updates highlight
    store.setHighlightedKey('id:locked')
    expect(store.getSnapshot().highlightedKey).toBe('id:beta')
    store.setHighlightedKey('id:alpha')
    expect(store.getSnapshot().highlightedKey).toBe('id:alpha')
    store.setHighlightedKey(null)
    // Resolved highlight falls back to selected option when open
    expect(store.getSnapshot().highlightedKey).toBe('id:alpha')

    // Select highlighted option
    store.highlightBoundary('last')
    expect(store.selectHighlightedOption()).toEqual({ changed: true, shouldClose: false })
    expect(store.getSnapshot().selectedValue).toBe('beta')

    // Empty search results clear highlight cleanly
    store.setQuery('no-such-model')
    expect(store.getSnapshot().isEmpty).toBe(true)
    expect(store.getSnapshot().highlightedKey).toBeNull()
    store.moveHighlight(1)
    expect(store.getSnapshot().highlightedKey).toBeNull()
    expect(store.selectHighlightedOption()).toEqual({ changed: false, shouldClose: false })

    // clearQuery & resetPanelTransientState
    store.clearQuery()
    expect(store.getSnapshot().query).toBe('')
    store.setQuery('alpha')
    store.resetHighlight()
    store.resetPanelTransientState()
    expect(store.getSnapshot().query).toBe('')
  })

  it('handles moveHighlight when no option is currently highlighted (e.g. all disabled or empty then restored)', () => {
    const store = createModelSelectorStore({
      models: [{ id: 'only-disabled', label: 'Disabled', disabled: true }],
      defaultOpen: true,
    })
    expect(store.getSnapshot().highlightedKey).toBeNull()
    store.moveHighlight(1)
    expect(store.getSnapshot().highlightedKey).toBeNull()

    // When closed, highlightedKey is null; moveHighlight on closed store starts from boundary
    const closedStore = createModelSelectorStore({ models: SAMPLE_MODELS, defaultOpen: false })
    closedStore.moveHighlight(1)
    closedStore.moveHighlight(-1)
    expect(closedStore.getSnapshot().highlightedKey).toBeNull()
  })

  it('handles featureValues uncontrolled & controlled updates and custom renderTriggerText', () => {
    const onChange = vi.fn()
    const store = createModelSelectorStore({
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      renderTriggerText: ({ model, featureValues }) =>
        `${model.label} (${String(featureValues.mode)}/${String(featureValues.search)})`,
      onChange,
    })

    expect(store.getSnapshot().triggerText).toBe('Alpha model (off/false)')

    // Toggle switch
    expect(store.setFeatureValue('search', true)).toBe(true)
    expect(store.getSnapshot().currentValues.search).toBe(true)
    expect(store.getSnapshot().triggerText).toBe('Alpha model (off/true)')
    expect(onChange).toHaveBeenLastCalledWith(
      { modelId: 'alpha', featureValues: { search: true, mode: 'off', frozen: true } },
      { modelId: 'alpha', featureValues: { search: false, mode: 'off', frozen: true } },
    )

    // Same value / disabled field / disabled select option / unknown key are rejected
    expect(store.setFeatureValue('search', true)).toBe(false)
    expect(store.setFeatureValue('frozen', false)).toBe(false)
    expect(store.setFeatureValue('mode', 'locked')).toBe(false)
    expect(store.setFeatureValue('unknown', true)).toBe(false)

    // Controlled featureValues rejection
    const controlledChange = vi.fn()
    const controlledStore = createModelSelectorStore({
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      featureValues: { search: false, mode: 'off' },
      onChange: controlledChange,
    })
    expect(controlledStore.setFeatureValue('search', true)).toBe(true)
    expect(controlledChange).toHaveBeenCalledTimes(1)
    expect(controlledStore.getSnapshot().currentValues.search).toBe(false)
  })

  it('syncs searchable toggle, controlled open close, controlled selected value change, and dev warnings', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      const duplicateModels: ModelSelectorOption[] = [
        { id: 'dup', label: 'First' },
        { id: 'dup', label: 'Duplicate' },
      ]
      const store = createModelSelectorStore({
        models: duplicateModels,
        value: 'dup',
        open: true,
        searchable: true,
        devWarnings: true,
      })

      expect(store.getSnapshot().normalizedOptions).toHaveLength(1)
      expect(warnSpy).toHaveBeenCalledTimes(1)

      // Calling getSnapshot again does not re-warn
      store.getSnapshot()
      expect(warnSpy).toHaveBeenCalledTimes(1)

      // Toggle searchable clears query
      store.setQuery('first')
      store.syncConfig({
        models: SAMPLE_MODELS,
        value: 'beta',
        open: true,
        searchable: false,
        devWarnings: true,
      })
      expect(store.getSnapshot().query).toBe('')
      expect(store.getSnapshot().highlightedKey).toBe('id:beta')

      // Controlled open -> false resets transient state
      store.syncConfig({
        models: SAMPLE_MODELS,
        value: 'beta',
        open: false,
        searchable: false,
        devWarnings: true,
      })
      expect(store.getSnapshot().isOpen).toBe(false)
      expect(store.getSnapshot().highlightedKey).toBeNull()

      // Switching controlled -> uncontrolled logs dev warnings once each
      store.syncConfig({
        models: SAMPLE_MODELS,
        value: undefined,
        open: undefined,
        devWarnings: true,
      })
      expect(warnSpy).toHaveBeenCalledTimes(3)
      // deriveSnapshot() with no args delegates to getSnapshot()
      expect(Object.is(store.deriveSnapshot(), store.getSnapshot())).toBe(true)
    } finally {
      warnSpy.mockRestore()
    }
  })
})

describe('model-selector helpers (featureFields, options, dom)', () => {
  it('normalizes, validates, resolves, and picks feature fields', () => {
    const fields: ModelSelectorField[] = [
      { key: 'search', label: 'Search', type: 'switch' },
      { key: 'search', label: 'Duplicate', type: 'switch', defaultValue: true },
      {
        key: 'effort',
        label: 'Effort',
        type: 'select',
        defaultValue: 'disabled-opt',
        options: [
          { value: 'disabled-opt', label: 'Disabled', disabled: true },
          { value: 'low', label: 'Low' },
          { value: 'low', label: 'Duplicate Low' },
          { value: 'high', label: 'High' },
        ],
      },
      {
        key: 'all-disabled',
        label: 'All Disabled',
        type: 'select',
        options: [{ value: 'x', label: 'X', disabled: true }],
      },
    ]

    const normalized = normalizeModelFields(fields)
    expect(normalized).toHaveLength(3)
    expect(normalized[1].type === 'select' && normalized[1].options).toHaveLength(3)

    expect(isModelFieldValue(normalized[0], true)).toBe(true)
    expect(isModelFieldValue(normalized[0], 'yes')).toBe(false)
    expect(canSetModelFieldValue(normalized[1], 'low')).toBe(true)
    expect(canSetModelFieldValue(normalized[1], 'disabled-opt')).toBe(false)

    // Falls back to first enabled select option; omits all-disabled select field
    expect(resolveModelFeatureValues(fields, { effort: 'invalid' })).toEqual({
      search: false,
      effort: 'low',
    })
    expect(pickModelFeatureValues(fields, { search: true, effort: 'high', extra: 'ignored' })).toEqual({
      search: true,
      effort: 'high',
    })
  })

  it('normalizes, deduplicates, filters, groups options, and parses panelClass', () => {
    const unwrapIcon = vi.fn((icon: { raw: string }) => ({ raw: `${icon.raw}:unwrapped` }))
    const rawModels: ModelSelectorOption<{ raw: string }>[] = [
      { id: 'a', label: '   ', icon: { raw: 'iconA' } },
      { id: 'a', label: 'Dup A' },
      { id: 'b', label: 'Beta', description: 'Fast', group: 'G1', icon: 'https://example.com/b.svg' },
      { id: 'c', label: 'Gamma', group: 'G1' },
    ]

    expect(getDuplicateModelIds(rawModels)).toEqual(['a'])
    const normalized = normalizeModelOptions(rawModels, { unwrapIcon })
    expect(normalized).toHaveLength(3)
    expect(normalized[0].label).toBe('a')
    expect(normalized[0].icon).toEqual({ raw: 'iconA:unwrapped' })
    expect(unwrapIcon).toHaveBeenCalledTimes(1)
    expect(normalized[1].icon).toBe('https://example.com/b.svg')

    expect(filterModelOptions(normalized, 'fast', true)).toHaveLength(1)
    expect(filterModelOptions(normalized, 'fast', false)).toHaveLength(3)
    expect(filterModelOptions(normalized, 'c', true, (q, opt) => opt.id === q)).toHaveLength(1)

    const groups = groupModelOptions(normalized)
    expect(groups).toHaveLength(2)
    expect(groups[0].label).toBe('')
    expect(groups[1].label).toBe('G1')
    expect(groups[1].items).toHaveLength(2)

    expect(normalizePanelClass(undefined)).toEqual([])
    expect(normalizePanelClass(' foo  bar ')).toEqual(['foo', 'bar'])
    expect(normalizePanelClass(['a b', 'c'])).toEqual(['a', 'b', 'c'])
    expect(normalizePanelClass({ alpha: true, beta: false, ' gamma ': true })).toEqual(['alpha', 'gamma'])
  })

  it('guards IME composition and dispatches keyboard handlers cleanly', () => {
    const onEnter = vi.fn()
    const onMoveHighlight = vi.fn()
    const onHighlightBoundary = vi.fn()
    const onSelectHighlighted = vi.fn()
    const onClose = vi.fn()

    const composingEnter = createFakeKeyEvent({ key: 'Enter', isComposing: true })
    const keyCode229 = createFakeKeyEvent({ key: 'ArrowDown', keyCode: 229 })
    expect(isComposingKeyboardEvent(composingEnter)).toBe(true)
    expect(isComposingKeyboardEvent(keyCode229)).toBe(true)

    // IME events must be ignored everywhere
    handleTriggerKeydown(composingEnter, { onEnter })
    handleSearchKeydown(composingEnter, { onMoveHighlight, onSelectHighlighted, onClose })
    handleSearchKeydown(keyCode229, { onMoveHighlight, onSelectHighlighted, onClose })
    handleListboxKeydown(composingEnter, { onMoveHighlight, onHighlightBoundary, onSelectHighlighted })
    handlePanelKeydown(createFakeKeyEvent({ key: 'Escape', isComposing: true }), { onClose })
    expect(onEnter).not.toHaveBeenCalled()
    expect(onMoveHighlight).not.toHaveBeenCalled()
    expect(onSelectHighlighted).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()

    // Non-composing events
    handleTriggerKeydown(createFakeKeyEvent({ key: 'Enter' }), { onEnter })
    expect(onEnter).toHaveBeenCalledTimes(1)

    handleSearchKeydown(createFakeKeyEvent({ key: 'ArrowDown' }), { onMoveHighlight, onSelectHighlighted, onClose })
    handleSearchKeydown(createFakeKeyEvent({ key: 'ArrowUp' }), { onMoveHighlight, onSelectHighlighted, onClose })
    handleSearchKeydown(createFakeKeyEvent({ key: 'Enter' }), { onMoveHighlight, onSelectHighlighted, onClose })
    handleSearchKeydown(createFakeKeyEvent({ key: 'Escape' }), { onMoveHighlight, onSelectHighlighted, onClose })
    handleSearchKeydown(createFakeKeyEvent({ key: 'Home' }), { onMoveHighlight, onSelectHighlighted, onClose })
    expect(onMoveHighlight).toHaveBeenNthCalledWith(1, 1)
    expect(onMoveHighlight).toHaveBeenNthCalledWith(2, -1)
    expect(onSelectHighlighted).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)

    handleListboxKeydown(createFakeKeyEvent({ key: 'ArrowDown' }), {
      onMoveHighlight,
      onHighlightBoundary,
      onSelectHighlighted,
    })
    handleListboxKeydown(createFakeKeyEvent({ key: 'ArrowUp' }), {
      onMoveHighlight,
      onHighlightBoundary,
      onSelectHighlighted,
    })
    handleListboxKeydown(createFakeKeyEvent({ key: 'Home' }), {
      onMoveHighlight,
      onHighlightBoundary,
      onSelectHighlighted,
    })
    handleListboxKeydown(createFakeKeyEvent({ key: 'End' }), {
      onMoveHighlight,
      onHighlightBoundary,
      onSelectHighlighted,
    })
    handleListboxKeydown(createFakeKeyEvent({ key: ' ' }), {
      onMoveHighlight,
      onHighlightBoundary,
      onSelectHighlighted,
    })
    expect(onHighlightBoundary).toHaveBeenNthCalledWith(1, 'first')
    expect(onHighlightBoundary).toHaveBeenNthCalledWith(2, 'last')
    expect(onSelectHighlighted).toHaveBeenCalledTimes(2)

    handlePanelKeydown(createFakeKeyEvent({ key: 'Escape' }), { onClose })
    handlePanelKeydown(createFakeKeyEvent({ key: 'Escape', defaultPrevented: true }), { onClose })
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('handles DOM focus, shadow root activeElement, scrollOptionIntoView, and observePanelMinWidth', () => {
    const innerInput = {} as Element
    const shadowHost = { shadowRoot: { activeElement: innerInput } } as unknown as Element
    const fakeDoc = { activeElement: shadowHost } as unknown as Document
    expect(getDeepActiveElement(fakeDoc)).toBe(innerInput)
    expect(getDeepActiveElement(null)).toBeNull()

    const container = {
      ownerDocument: fakeDoc,
      contains: (node: unknown) => node === innerInput,
    } as unknown as HTMLElement
    expect(isFocusInsideElement(container)).toBe(true)
    expect(isFocusInsideElement(null)).toBe(false)

    const focusSpy = vi.fn()
    const root = {
      querySelector: () => ({ focus: focusSpy }),
    } as unknown as HTMLElement
    focusTriggerInRoot(root)
    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true })

    const scrollSpy = vi.fn()
    const listbox = {
      querySelectorAll: () => [{ dataset: { modelSelectorOptionKey: 'id:beta' }, scrollIntoView: scrollSpy }],
    } as unknown as HTMLElement
    scrollOptionIntoView(listbox, 'id:beta')
    scrollOptionIntoView(null, 'id:beta')
    expect(scrollSpy).toHaveBeenCalledWith({ block: 'nearest' })

    // observePanelMinWidth with and without ResizeObserver
    let width = 180
    let resizeCallback: (() => void) | undefined
    const disconnectSpy = vi.fn()
    const observeSpy = vi.fn()
    class FakeResizeObserver {
      constructor(cb: () => void) {
        resizeCallback = cb
      }
      observe = observeSpy
      disconnect = disconnectSpy
    }

    const panel = {
      getBoundingClientRect: () => ({ width }),
      ownerDocument: { defaultView: { ResizeObserver: FakeResizeObserver } },
    } as unknown as HTMLElement
    const widths: number[] = []
    const stop = observePanelMinWidth(panel, (w) => widths.push(w))
    expect(widths).toEqual([180])
    expect(observeSpy).toHaveBeenCalledWith(panel)

    // Shrinking does not update minWidth; expanding does
    width = 120
    resizeCallback?.()
    expect(widths).toEqual([180])
    width = 240.2
    resizeCallback?.()
    expect(widths).toEqual([180, 241])
    stop()
    expect(disconnectSpy).toHaveBeenCalledTimes(1)

    // Graceful fallback when ResizeObserver is unavailable
    const panelWithoutRO = {
      getBoundingClientRect: () => ({ width: 150 }),
      ownerDocument: { defaultView: {} },
    } as unknown as HTMLElement
    const fallbackWidths: number[] = []
    const stopFallback = observePanelMinWidth(panelWithoutRO, (w) => fallbackWidths.push(w))
    expect(fallbackWidths).toEqual([150])
    stopFallback()
  })

  it('navigates in rendered group order, resets derived query when searchable turns off, and validates mode-switch & combined disable/close', () => {
    // 1. Interleaved groups A/G1, B/G2, C/G1 render as [A, C, B]
    const interleavedStore = createModelSelectorStore({
      models: [
        { id: 'a', label: 'A', group: 'G1' },
        { id: 'b', label: 'B', group: 'G2' },
        { id: 'c', label: 'C', group: 'G1' },
      ],
      defaultValue: 'a',
      defaultOpen: true,
    })
    expect(interleavedStore.getSnapshot().highlightedKey).toBe('id:a')
    interleavedStore.moveHighlight(1)
    expect(interleavedStore.getSnapshot().highlightedKey).toBe('id:c')
    interleavedStore.highlightBoundary('last')
    expect(interleavedStore.getSnapshot().highlightedKey).toBe('id:b')

    // 2. deriveSnapshot clears query immediately when searchable becomes false
    const searchStore = createModelSelectorStore({
      models: SAMPLE_MODELS,
      defaultOpen: true,
      searchable: true,
    })
    searchStore.setQuery('alpha')
    expect(searchStore.getSnapshot().query).toBe('alpha')
    const derivedNonSearchable = searchStore.deriveSnapshot({
      models: SAMPLE_MODELS,
      defaultOpen: true,
      searchable: false,
    })
    expect(derivedNonSearchable.query).toBe('')

    // 3. Combined { disabled: true, open: false } update does not emit redundant onOpenChange(false)
    const onOpenChange = vi.fn()
    const controlledStore = createModelSelectorStore({
      models: SAMPLE_MODELS,
      open: true,
      disabled: false,
      onOpenChange,
    })
    controlledStore.syncConfig({
      models: SAMPLE_MODELS,
      open: false,
      disabled: true,
      onOpenChange,
    })
    expect(onOpenChange).not.toHaveBeenCalled()

    // 4. featureValues controlled-mode switch emits one-time dev warning
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const modeStore = createModelSelectorStore({
      models: SAMPLE_MODELS,
      devWarnings: true,
    })
    modeStore.syncConfig({
      models: SAMPLE_MODELS,
      featureValues: { search: true },
      devWarnings: true,
    })
    modeStore.syncConfig({
      models: SAMPLE_MODELS,
      featureValues: { search: false },
      devWarnings: true,
    })
    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(warnSpy.mock.calls[0][0]).toContain('featureValues')
    warnSpy.mockRestore()
  })

  it('preserves model id, label, and group defined via prototype getters', () => {
    class GetterModel {
      readonly #id: string
      readonly #label: string
      readonly #group: string

      constructor(id: string, label: string, group: string) {
        this.#id = id
        this.#label = label
        this.#group = group
      }

      get id() {
        return this.#id
      }

      get label() {
        return this.#label
      }

      get group() {
        return this.#group
      }
    }

    const models = [new GetterModel('alpha', 'Alpha', 'Core'), new GetterModel('beta', 'Beta', 'Reasoning')]
    const store = createModelSelectorStore({
      models,
      defaultValue: 'alpha',
      defaultOpen: true,
    })

    const initial = store.getSnapshot()
    expect(initial.groups.map((g) => g.label)).toEqual(['Core', 'Reasoning'])
    expect(initial.normalizedOptions[1].raw.id).toBe('beta')
    expect(initial.normalizedOptions[1].raw.label).toBe('Beta')
    expect(initial.normalizedOptions[1].raw.group).toBe('Reasoning')

    const result = store.selectOption(initial.normalizedOptions[1].raw.id)
    expect(result).toEqual({ changed: true, shouldClose: true })
    expect(store.getSnapshot().selectedValue).toBe('beta')
  })

  it('preserves structural sharing across highlight moves, avoids redundant filter/triggerText calls, converges closed query in deriveSnapshot, and clears pending events on error', () => {
    const filterMethod = vi.fn((query: string, option: ModelSelectorOption) =>
      option.label.toLowerCase().includes(query.toLowerCase()),
    )
    const renderTriggerText = vi.fn(({ model }: { model: ModelSelectorOption }) => `Model: ${model.label}`)

    const store = createModelSelectorStore({
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      defaultOpen: true,
      searchable: true,
      filterMethod,
      renderTriggerText,
    })

    const initial = store.getSnapshot()
    expect(renderTriggerText).toHaveBeenCalledTimes(1)
    expect(filterMethod).not.toHaveBeenCalled()

    // Search invokes filterMethod once per model (no duplicate derive on setQuery + getSnapshot)
    store.setQuery('model')
    const afterSearch = store.getSnapshot()
    expect(filterMethod).toHaveBeenCalledTimes(SAMPLE_MODELS.length)
    expect(Object.is(afterSearch.normalizedOptions, initial.normalizedOptions)).toBe(true)
    expect(Object.is(afterSearch.currentFields, initial.currentFields)).toBe(true)
    expect(Object.is(afterSearch.currentValues, initial.currentValues)).toBe(true)
    expect(renderTriggerText).toHaveBeenCalledTimes(1)

    // Hover / keyboard highlight moves preserve all Layer 1-3 references and never re-run filterMethod or renderTriggerText
    filterMethod.mockClear()
    renderTriggerText.mockClear()
    store.setHighlightedKey('id:beta')
    const afterHover = store.getSnapshot()
    expect(afterHover.highlightedKey).toBe('id:beta')
    expect(filterMethod).not.toHaveBeenCalled()
    expect(renderTriggerText).not.toHaveBeenCalled()
    expect(Object.is(afterHover.normalizedOptions, afterSearch.normalizedOptions)).toBe(true)
    expect(Object.is(afterHover.visibleOptions, afterSearch.visibleOptions)).toBe(true)
    expect(Object.is(afterHover.groups, afterSearch.groups)).toBe(true)
    expect(Object.is(afterHover.currentOption, afterSearch.currentOption)).toBe(true)
    expect(Object.is(afterHover.currentFields, afterSearch.currentFields)).toBe(true)
    expect(Object.is(afterHover.currentValues, afterSearch.currentValues)).toBe(true)

    // deriveSnapshot immediately clears query when disabled or closed without waiting for syncConfig
    const derivedDisabled = store.deriveSnapshot({
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      defaultOpen: true,
      searchable: true,
      disabled: true,
    })
    expect(derivedDisabled.isOpen).toBe(false)
    expect(derivedDisabled.query).toBe('')
    expect(derivedDisabled.highlightedKey).toBeNull()

    // Throwing inside onValueChange discards remaining queued events (onChange) and leaves store usable
    const onChangeAfterThrow = vi.fn()
    let shouldThrowInValue = true
    const errStore = createModelSelectorStore({
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      onValueChange: () => {
        if (shouldThrowInValue) {
          throw new Error('value callback boom')
        }
      },
      onChange: onChangeAfterThrow,
    })
    expect(() => errStore.selectOption('beta')).toThrow('value callback boom')
    expect(onChangeAfterThrow).not.toHaveBeenCalled()
    shouldThrowInValue = false
    errStore.selectOption('alpha')
    expect(onChangeAfterThrow).toHaveBeenCalledTimes(1)

    // Throwing inside a subscriber discards pending semantic events and restores commandDepth cleanly
    const onValueAfterSubThrow = vi.fn()
    const subErrStore = createModelSelectorStore({
      models: SAMPLE_MODELS,
      defaultValue: 'alpha',
      onValueChange: onValueAfterSubThrow,
    })
    const unsubBoom = subErrStore.subscribe(() => {
      throw new Error('subscriber boom')
    })
    expect(() => subErrStore.selectOption('beta')).toThrow('subscriber boom')
    expect(onValueAfterSubThrow).not.toHaveBeenCalled()
    unsubBoom()
    subErrStore.selectOption('alpha')
    expect(onValueAfterSubThrow).toHaveBeenCalledWith('alpha')
  })
})
