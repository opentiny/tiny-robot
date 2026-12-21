import {
  MODEL_SELECTOR_DEFAULTS,
  createModelSelectorStore,
  type ModelSelectorCoreConfig,
  type ModelSelectorDerivedState,
  type ModelSelectorStore,
} from '@opentiny/tiny-robot-core/model-selector'
import { useMemo, useRef, useSyncExternalStore } from 'react'
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect'
import type { ModelSelectorProps, ReactModelSelectorIcon, ReactModelSelectorOption } from './types'

declare const process: { env?: { NODE_ENV?: string } } | undefined

const EMPTY_MODELS: readonly ReactModelSelectorOption[] = Object.freeze([])

function isDevEnvironment(): boolean {
  return typeof process !== 'undefined' && process?.env != null && process.env.NODE_ENV !== 'production'
}

export interface UseModelSelectorResult {
  store: ModelSelectorStore<ReactModelSelectorIcon>
  snapshot: ModelSelectorDerivedState<ReactModelSelectorIcon>
}

export function useModelSelector(props: ModelSelectorProps): UseModelSelectorResult {
  const callbacksRef = useRef({
    onValueChange: props.onValueChange,
    onOpenChange: props.onOpenChange,
    onChange: props.onChange,
  })

  // Update callbacks only on commit so aborted/suspended concurrent renders never mutate committed handlers.
  useIsomorphicLayoutEffect(() => {
    callbacksRef.current = {
      onValueChange: props.onValueChange,
      onOpenChange: props.onOpenChange,
      onChange: props.onChange,
    }
  })

  const latestConfig = useMemo<ModelSelectorCoreConfig<ReactModelSelectorIcon>>(
    () => ({
      models: props.models ?? EMPTY_MODELS,
      value: props.value,
      defaultValue: props.defaultValue ?? MODEL_SELECTOR_DEFAULTS.defaultValue,
      valueControlled: props.value !== undefined,
      featureValues: props.featureValues,
      defaultFeatureValues: props.defaultFeatureValues,
      featureValuesControlled: props.featureValues !== undefined,
      open: props.open,
      defaultOpen: props.defaultOpen ?? MODEL_SELECTOR_DEFAULTS.defaultOpen,
      openControlled: props.open !== undefined,
      closeOnSelect: props.closeOnSelect ?? MODEL_SELECTOR_DEFAULTS.closeOnSelect,
      disabled: props.disabled ?? MODEL_SELECTOR_DEFAULTS.disabled,
      searchable: props.searchable ?? MODEL_SELECTOR_DEFAULTS.searchable,
      placeholder: props.placeholder ?? MODEL_SELECTOR_DEFAULTS.placeholder,
      searchPlaceholder: props.searchPlaceholder ?? MODEL_SELECTOR_DEFAULTS.searchPlaceholder,
      emptyText: props.emptyText ?? MODEL_SELECTOR_DEFAULTS.emptyText,
      filterMethod: props.filterMethod,
      renderTriggerText: props.renderTriggerText,
      devWarnings: isDevEnvironment(),
      onValueChange: (val) => callbacksRef.current.onValueChange?.(val),
      onOpenChange: (nextOpen) => callbacksRef.current.onOpenChange?.(nextOpen),
      onChange: (current, previous) => callbacksRef.current.onChange?.(current, previous),
    }),
    [
      props.models,
      props.value,
      props.defaultValue,
      props.featureValues,
      props.defaultFeatureValues,
      props.open,
      props.defaultOpen,
      props.closeOnSelect,
      props.disabled,
      props.searchable,
      props.placeholder,
      props.searchPlaceholder,
      props.emptyText,
      props.filterMethod,
      props.renderTriggerText,
    ],
  )

  const storeRef = useRef<ModelSelectorStore<ReactModelSelectorIcon> | null>(null)
  if (!storeRef.current) {
    storeRef.current = createModelSelectorStore<ReactModelSelectorIcon>(latestConfig)
  }
  const store = storeRef.current

  // Subscribe to memoized immutable internal snapshot via React's useSyncExternalStore.
  const internalSnapshot = useSyncExternalStore(store.subscribe, store.getInternalSnapshot, store.getInternalSnapshot)

  // Synchronously derive view state without mutating the store during render (Concurrent-Mode safe).
  const snapshot = useMemo(
    () => store.deriveSnapshot(latestConfig),
    // internalSnapshot triggers recomputation whenever store commands update internal state.
    [store, latestConfig, internalSnapshot],
  )

  // Keep imperative store config aligned after commit without notifying subscribers.
  useIsomorphicLayoutEffect(() => {
    store.syncConfig(latestConfig, { silentConfigOnly: true })
  }, [store, latestConfig])

  return { store, snapshot }
}
