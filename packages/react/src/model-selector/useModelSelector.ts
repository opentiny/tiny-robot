import {
  MODEL_SELECTOR_DEFAULTS,
  createModelSelectorStore,
  type ModelSelectorCoreConfig,
  type ModelSelectorDerivedState,
  type ModelSelectorStore,
} from '@opentiny/tiny-robot-core'
import { useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import type { ModelSelectorProps, ReactModelSelectorIcon } from './types'

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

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

  const controlledFlagsRef = useRef<{
    valueControlled: boolean
    openControlled: boolean
    featureValuesControlled: boolean
  } | null>(null)

  if (!controlledFlagsRef.current) {
    controlledFlagsRef.current = {
      valueControlled: props.value !== undefined,
      openControlled: props.open !== undefined,
      featureValuesControlled: props.featureValues !== undefined,
    }
  }

  const latestConfig = useMemo<ModelSelectorCoreConfig<ReactModelSelectorIcon>>(
    () => ({
      models: props.models ?? [],
      value: props.value,
      defaultValue: props.defaultValue ?? MODEL_SELECTOR_DEFAULTS.defaultValue,
      valueControlled: controlledFlagsRef.current!.valueControlled,
      featureValues: props.featureValues,
      defaultFeatureValues: props.defaultFeatureValues,
      featureValuesControlled: controlledFlagsRef.current!.featureValuesControlled,
      open: props.open,
      defaultOpen: props.defaultOpen ?? MODEL_SELECTOR_DEFAULTS.defaultOpen,
      openControlled: controlledFlagsRef.current!.openControlled,
      closeOnSelect: props.closeOnSelect ?? MODEL_SELECTOR_DEFAULTS.closeOnSelect,
      disabled: props.disabled ?? MODEL_SELECTOR_DEFAULTS.disabled,
      searchable: props.searchable ?? MODEL_SELECTOR_DEFAULTS.searchable,
      placeholder: props.placeholder ?? MODEL_SELECTOR_DEFAULTS.placeholder,
      searchPlaceholder: props.searchPlaceholder ?? MODEL_SELECTOR_DEFAULTS.searchPlaceholder,
      emptyText: props.emptyText ?? MODEL_SELECTOR_DEFAULTS.emptyText,
      filterMethod: props.filterMethod,
      renderTriggerText: props.renderTriggerText,
      devWarnings:
        (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process?.env?.NODE_ENV !== 'production',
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

  // Keep imperative store config aligned after commit; notify subscribers only if internal state normalized (e.g. query cleared).
  useIsomorphicLayoutEffect(() => {
    store.syncConfig(latestConfig, { silentConfigOnly: true })
  }, [store, latestConfig])

  return { store, snapshot }
}
