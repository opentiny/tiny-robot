import { describe, expect, it } from 'vitest'
import { assertCoreStoreInvariants, type ContractStore } from './helpers/storeContract'

interface ToggleConfig {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (next: boolean) => void
}

interface ToggleSnapshot {
  readonly open: boolean
}

interface ToggleStore extends ContractStore<ToggleSnapshot, ToggleConfig> {
  open: () => void
  close: () => void
}

function createReferenceToggleStore(initialConfig: ToggleConfig): ToggleStore {
  let config = { ...initialConfig }
  let internalOpen = initialConfig.defaultOpen ?? false
  let internalSnapshot: ToggleSnapshot = Object.freeze({ open: config.open ?? internalOpen })
  const listeners = new Set<() => void>()

  const getEffectiveOpen = (cfg: ToggleConfig) => (cfg.open !== undefined ? cfg.open : internalOpen)

  const emit = () => {
    const nextOpen = getEffectiveOpen(config)
    if (nextOpen === internalSnapshot.open) {
      return
    }
    internalSnapshot = Object.freeze({ open: nextOpen })
    for (const listener of Array.from(listeners)) {
      listener()
    }
  }

  const requestOpen = (next: boolean) => {
    const current = getEffectiveOpen(config)
    if (current === next) {
      return
    }
    if (config.open === undefined) {
      internalOpen = next
      emit()
    }
    config.onOpenChange?.(next)
  }

  return {
    getSnapshot: () => internalSnapshot,
    getInternalSnapshot: () => internalSnapshot,
    deriveSnapshot: (latestConfig) => {
      const nextOpen = getEffectiveOpen(latestConfig)
      return nextOpen === internalSnapshot.open ? internalSnapshot : Object.freeze({ open: nextOpen })
    },
    syncConfig: (latestConfig, options) => {
      config = { ...latestConfig }
      if (!options?.silentConfigOnly) {
        emit()
      }
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    open: () => requestOpen(true),
    close: () => requestOpen(false),
  }
}

describe('assertCoreStoreInvariants helper', () => {
  it('passes for a spec-compliant headless store', () => {
    assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
      createUncontrolled: () => createReferenceToggleStore({ defaultOpen: false }),
      triggerNoop: (store) => store.close(),
      triggerChange: (store) => store.open(),
      readValue: (snapshot) => snapshot.open,
      sameConfig: { defaultOpen: false },
      controlled: {
        createControlled: () => {
          let calls = 0
          const lockedConfig: ToggleConfig = {
            open: false,
            onOpenChange: () => {
              calls += 1
            },
          }
          return {
            store: createReferenceToggleStore(lockedConfig),
            lockedConfig,
            expectedLockedValue: false,
            getCallbackCount: () => calls,
          }
        },
        triggerAttemptedChange: (store) => store.open(),
      },
    })
  })

  it('fails when a store breaks Object.is snapshot stability on no-op', () => {
    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => {
          const base = createReferenceToggleStore({ defaultOpen: false })
          return {
            ...base,
            // Bug: returns a fresh object every time
            getSnapshot: () => Object.freeze({ open: base.getSnapshot().open }),
          }
        },
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        readValue: (snapshot) => snapshot.open,
      })
    }).toThrow(/Object\.is snapshot stability/)
  })
})
