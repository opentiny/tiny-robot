import { describe, expect, it, vi } from 'vitest'
import {
  canSetModelFieldValue,
  createModelSelectorStore,
  getDuplicateModelIds,
  handleListboxKeydown,
  handleSearchKeydown,
  isComposingKeyboardEvent,
  normalizeModelFields,
  normalizeModelOptions,
  normalizePanelClass,
  pickModelFeatureValues,
  resolveModelFeatureValues,
  type ModelSelectorOption,
} from '../src/model-selector'

const sampleModels: readonly ModelSelectorOption[] = [
  {
    id: 'alpha',
    label: 'Alpha model',
    description: 'Fast multimodal model',
    group: 'Team Alpha',
    features: [
      {
        key: 'mode',
        label: '模式',
        type: 'select',
        defaultValue: 'off',
        options: [
          { value: 'off', label: '关闭' },
          { value: 'high', label: '高' },
          { value: 'ultra', label: '极速', disabled: true },
        ],
      },
      { key: 'search', label: '搜索', type: 'switch', defaultValue: false },
      { key: 'lockedFeature', label: '锁定项', type: 'switch', disabled: true },
    ],
  },
  { id: 'locked', label: 'Locked model', group: 'Team Alpha', disabled: true },
  { id: 'beta', label: 'Beta model', description: 'Reasoning model', group: 'Team Beta' },
]

describe('model-selector pure utilities', () => {
  it('normalizes model options, ignores duplicates, and reports duplicate IDs', () => {
    const withDup: ModelSelectorOption[] = [
      { id: 'a', label: '  Alpha  ', description: '  desc ', group: '  G1 ' },
      { id: 'a', label: 'Alpha duplicate' },
      { id: 'b', label: '   ' },
    ]
    const normalized = normalizeModelOptions(withDup)
    expect(normalized).toHaveLength(2)
    expect(normalized[0].label).toBe('Alpha')
    expect(normalized[0].description).toBe('desc')
    expect(normalized[0].groupKey).toBe('group:G1')
    expect(normalized[1].label).toBe('b')
    expect(getDuplicateModelIds(withDup)).toEqual(['a'])
  })

  it('resolves, picks, and validates model feature fields', () => {
    const fields = normalizeModelFields(sampleModels[0].features)
    expect(resolveModelFeatureValues(fields, {})).toEqual({
      mode: 'off',
      search: false,
      lockedFeature: false,
    })
    expect(resolveModelFeatureValues(fields, { mode: 'ultra', search: true })).toEqual({
      mode: 'off',
      search: true,
      lockedFeature: false,
    })
    expect(pickModelFeatureValues(fields, { mode: 'high', unknown: true })).toEqual({ mode: 'high' })
    expect(canSetModelFieldValue(fields[2], true)).toBe(false)
    expect(canSetModelFieldValue(fields[1], true)).toBe(true)
  })

  it('normalizes panelClass from string, array, or record', () => {
    expect(normalizePanelClass('a b')).toEqual(['a', 'b'])
    expect(normalizePanelClass(['a', 'b c'])).toEqual(['a', 'b', 'c'])
    expect(normalizePanelClass({ active: true, hidden: false })).toEqual(['active'])
  })
})

describe('createModelSelectorStore snapshot contract (review.md #1)', () => {
  it('returns identical snapshot references when nothing changes (Object.is === true)', () => {
    const store = createModelSelectorStore({
      models: sampleModels,
      defaultValue: 'alpha',
      defaultOpen: true,
    })

    const first = store.getSnapshot()
    const second = store.getSnapshot()
    expect(Object.is(first, second)).toBe(true)

    const firstInternal = store.getInternalSnapshot()
    const secondInternal = store.getInternalSnapshot()
    expect(Object.is(firstInternal, secondInternal)).toBe(true)
  })

  it('preserves historical snapshots immutably across subsequent mutations', () => {
    const store = createModelSelectorStore({
      models: sampleModels,
      defaultValue: 'alpha',
      defaultOpen: true,
    })

    const snap1 = store.getSnapshot()
    expect(snap1.selectedValue).toBe('alpha')
    expect(snap1.currentValues).toEqual({ mode: 'off', search: false, lockedFeature: false })

    store.setFeatureValue('search', true)
    const snap2 = store.getSnapshot()

    expect(Object.is(snap1, snap2)).toBe(false)
    expect(snap1.currentValues.search).toBe(false)
    expect(snap2.currentValues.search).toBe(true)

    store.selectOption('beta')
    const snap3 = store.getSnapshot()

    expect(snap1.selectedValue).toBe('alpha')
    expect(snap2.selectedValue).toBe('alpha')
    expect(snap3.selectedValue).toBe('beta')
    expect(snap1.currentValues.search).toBe(false)
    expect(snap2.currentValues.search).toBe(true)
  })

  it('handles duplicate subscriptions, idempotent unsubscribes, and unsubscribe during notify', () => {
    const store = createModelSelectorStore({
      models: sampleModels,
      defaultValue: 'alpha',
      defaultOpen: true,
    })

    let countA = 0
    let countB = 0
    let unsubB: (() => void) | null = null

    const listenerA = () => {
      countA += 1
      unsubB?.()
    }
    const listenerB = () => {
      countB += 1
    }

    const unsubA1 = store.subscribe(listenerA)
    const unsubA2 = store.subscribe(listenerA)
    unsubB = store.subscribe(listenerB)

    store.setQuery('beta')
    expect(countA).toBe(1)
    expect(countB).toBe(0)

    unsubA1()
    unsubA2()
    store.setQuery('alpha')
    expect(countA).toBe(1)
  })
})

describe('createModelSelectorStore behavior & keyboard/IME contract', () => {
  it('supports uncontrolled selection, feature changes, and closeOnSelect', () => {
    const onChange = vi.fn()
    const onValueChange = vi.fn()
    const store = createModelSelectorStore({
      models: sampleModels,
      defaultValue: 'alpha',
      defaultOpen: true,
      closeOnSelect: true,
      onChange,
      onValueChange,
    })

    // Disabled option cannot be selected
    expect(store.selectOption('locked')).toEqual({ changed: false, shouldClose: false })
    expect(onChange).not.toHaveBeenCalled()

    // Feature toggle emits change with previous & current snapshots
    expect(store.setFeatureValue('mode', 'high')).toBe(true)
    expect(onChange).toHaveBeenLastCalledWith(
      { modelId: 'alpha', featureValues: { mode: 'high', search: false, lockedFeature: false } },
      { modelId: 'alpha', featureValues: { mode: 'off', search: false, lockedFeature: false } },
    )

    // Selecting beta emits value change + change and signals shouldClose
    expect(store.selectOption('beta')).toEqual({ changed: true, shouldClose: true })
    expect(onValueChange).toHaveBeenCalledWith('beta')
    expect(store.getSnapshot().selectedValue).toBe('beta')
  })

  it('respects controlled mode and rejected updates', () => {
    const onOpenChange = vi.fn()
    const onValueChange = vi.fn()
    const store = createModelSelectorStore({
      models: sampleModels,
      value: 'alpha',
      valueControlled: true,
      open: false,
      openControlled: true,
      onOpenChange,
      onValueChange,
    })

    expect(store.requestOpen()).toBe(true)
    expect(onOpenChange).toHaveBeenCalledWith(true)
    // Parent did not accept update -> still closed
    expect(store.getSnapshot().isOpen).toBe(false)

    // Parent accepts update via syncConfig
    store.syncConfig({
      models: sampleModels,
      value: 'alpha',
      valueControlled: true,
      open: true,
      openControlled: true,
      onOpenChange,
      onValueChange,
    })
    expect(store.getSnapshot().isOpen).toBe(true)

    store.selectOption('beta')
    expect(onValueChange).toHaveBeenCalledWith('beta')
    // Parent did not accept value -> remains alpha
    expect(store.getSnapshot().selectedValue).toBe('alpha')
  })

  it('skips disabled options during keyboard highlight navigation and wraps cleanly', () => {
    const store = createModelSelectorStore({
      models: sampleModels,
      defaultValue: 'alpha',
      defaultOpen: true,
    })

    expect(store.getSnapshot().highlightedKey).toBe('id:alpha')
    store.moveHighlight(1)
    expect(store.getSnapshot().highlightedKey).toBe('id:beta')
    store.moveHighlight(1)
    expect(store.getSnapshot().highlightedKey).toBe('id:alpha')
    store.highlightBoundary('last')
    expect(store.getSnapshot().highlightedKey).toBe('id:beta')
    store.highlightBoundary('first')
    expect(store.getSnapshot().highlightedKey).toBe('id:alpha')
  })

  it('ignores keyboard navigation during IME composition (isComposing / keyCode 229)', () => {
    const move = vi.fn()
    const select = vi.fn()
    const close = vi.fn()

    const composingEvent = {
      key: 'ArrowDown',
      isComposing: true,
      keyCode: 229,
      defaultPrevented: false,
      preventDefault: vi.fn(),
    } as unknown as KeyboardEvent

    expect(isComposingKeyboardEvent(composingEvent)).toBe(true)
    handleSearchKeydown(composingEvent, {
      onMoveHighlight: move,
      onSelectHighlighted: select,
      onClose: close,
    })
    handleListboxKeydown(composingEvent, {
      onMoveHighlight: move,
      onHighlightBoundary: vi.fn(),
      onSelectHighlighted: select,
    })

    expect(move).not.toHaveBeenCalled()
    expect(select).not.toHaveBeenCalled()
    expect(composingEvent.preventDefault).not.toHaveBeenCalled()
  })
})
