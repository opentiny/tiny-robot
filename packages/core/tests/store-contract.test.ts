import { describe, expect, it } from 'vitest'
import { assertCoreStoreInvariants, type ContractStore } from './helpers/storeContract'

interface ToggleConfig {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (next: boolean) => void
}

interface ToggleSnapshot {
  readonly open: boolean
  readonly history: readonly boolean[]
}

interface ToggleStore extends ContractStore<ToggleSnapshot, ToggleConfig> {
  open: () => void
  close: () => void
}

function createReferenceToggleStore(initialConfig: ToggleConfig): ToggleStore {
  let config = { ...initialConfig }
  let internalOpen = initialConfig.defaultOpen ?? false
  let internalSnapshot: ToggleSnapshot = Object.freeze({
    open: config.open ?? internalOpen,
    history: Object.freeze([config.open ?? internalOpen]),
  })
  const listeners = new Set<() => void>()

  const getEffectiveOpen = (cfg: ToggleConfig) => (cfg.open !== undefined ? cfg.open : internalOpen)

  const updateSnapshot = (notifySubscribers = true) => {
    const nextOpen = getEffectiveOpen(config)
    if (nextOpen === internalSnapshot.open) {
      return
    }
    internalSnapshot = Object.freeze({
      open: nextOpen,
      history: Object.freeze([...internalSnapshot.history, nextOpen]),
    })
    if (!notifySubscribers) return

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
      updateSnapshot()
    }
    config.onOpenChange?.(next)
  }

  return {
    getSnapshot: () => internalSnapshot,
    getInternalSnapshot: () => internalSnapshot,
    deriveSnapshot: (latestConfig) => {
      const nextOpen = getEffectiveOpen(latestConfig)
      return nextOpen === internalSnapshot.open
        ? internalSnapshot
        : Object.freeze({ open: nextOpen, history: Object.freeze([...internalSnapshot.history, nextOpen]) })
    },
    syncConfig: (latestConfig, options) => {
      config = { ...latestConfig }
      updateSnapshot(!options?.silentConfigOnly)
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
  it.each([
    {
      scenario: 'the initial controlled value',
      lockedOpen: false,
      expectedLockedValue: [false],
      readValue: (snapshot: ToggleSnapshot) => snapshot.history,
      syncConfigBeforeAttempt: false,
      attempt: 'open' as const,
    },
    {
      scenario: 'a changed, silently synced controlled value',
      lockedOpen: true,
      expectedLockedValue: true,
      readValue: (snapshot: ToggleSnapshot) => snapshot.open,
      syncConfigBeforeAttempt: true,
      attempt: 'close' as const,
    },
  ])(
    'passes for a spec-compliant headless store using $scenario',
    ({ lockedOpen, expectedLockedValue, readValue, syncConfigBeforeAttempt, attempt }) => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => createReferenceToggleStore({ defaultOpen: false }),
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        triggerSecondChange: (store) => store.close(),
        readValue,
        sameConfig: { defaultOpen: false },
        controlled: {
          syncConfigBeforeAttempt,
          createControlled: () => {
            let calls = 0
            const lockedConfig: ToggleConfig = {
              open: lockedOpen,
              onOpenChange: () => {
                calls += 1
              },
            }
            return {
              store: createReferenceToggleStore({ ...lockedConfig, open: false }),
              lockedConfig,
              expectedLockedValue,
              getCallbackCount: () => calls,
            }
          },
          triggerAttemptedChange: (store) => store[attempt](),
        },
      })
    },
  )

  it('fails when a store breaks Object.is snapshot stability on no-op', () => {
    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => {
          const base = createReferenceToggleStore({ defaultOpen: false })
          return {
            ...base,
            getSnapshot: () => Object.freeze({ ...base.getSnapshot() }),
          }
        },
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        readValue: (snapshot) => snapshot.open,
      })
    }).toThrow(/Object\.is snapshot stability/)
  })

  it('fails when a store mutates nested arrays in a historical snapshot in place', () => {
    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => {
          const sharedHistory = [false]
          let snap: ToggleSnapshot = Object.freeze({ open: false, history: sharedHistory })
          const listeners = new Set<() => void>()
          return {
            getSnapshot: () => snap,
            subscribe: (fn) => {
              listeners.add(fn)
              return () => listeners.delete(fn)
            },
            open: () => {
              sharedHistory.push(true)
              snap = Object.freeze({ open: true, history: [...sharedHistory] })
              listeners.forEach((fn) => fn())
            },
            close: () => undefined,
          }
        },
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        readValue: (snapshot) => snapshot.history,
      })
    }).toThrow(/mutated in place/)
  })

  it('fails when unsubscribe is a no-op or duplicate subscribe notifies twice', () => {
    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => {
          const base = createReferenceToggleStore({ defaultOpen: false })
          return {
            ...base,
            subscribe: (fn) => {
              base.subscribe(fn)
              return () => undefined
            },
          }
        },
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        readValue: (snapshot) => snapshot.open,
      })
    }).toThrow(/Unsubscribed listener/)
  })

  it('fails when a store ignores unsubscribe requests made during notification', () => {
    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => {
          let open = false
          let snap: ToggleSnapshot = Object.freeze({ open: false, history: Object.freeze([false]) })
          let notifying = false
          const listeners = new Set<() => void>()
          const setOpen = (next: boolean) => {
            if (next === open) return
            open = next
            snap = Object.freeze({ open, history: Object.freeze([...snap.history, open]) })
            notifying = true
            try {
              for (const fn of Array.from(listeners)) fn()
            } finally {
              notifying = false
            }
          }
          return {
            getSnapshot: () => snap,
            subscribe: (fn) => {
              listeners.add(fn)
              return () => {
                // Bug: silently drops unsubscribe while notifying
                if (!notifying) listeners.delete(fn)
              }
            },
            open: () => setOpen(true),
            close: () => setOpen(false),
          }
        },
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        triggerSecondChange: (store) => store.close(),
        readValue: (snapshot) => snapshot.open,
      })
    }).toThrow(/Self-unsubscribed listener/)
  })

  it('fails when a controlled store mutates internal state on a rejected update', () => {
    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => createReferenceToggleStore({ defaultOpen: false }),
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        readValue: (snapshot) => snapshot.open,
        controlled: {
          createControlled: () => {
            let calls = 0
            let internalOpen = false
            let snap: ToggleSnapshot = Object.freeze({ open: false, history: [false] })
            const lockedConfig: ToggleConfig = {
              open: false,
              onOpenChange: () => {
                calls += 1
              },
            }
            const buggyStore: ToggleStore = {
              getSnapshot: () => snap,
              getInternalSnapshot: () => snap,
              deriveSnapshot: (cfg) => Object.freeze({ open: cfg.open ?? internalOpen, history: [false] }),
              subscribe: () => () => undefined,
              open: () => {
                // Bug: mutates internal snapshot even though controlled open is locked to false
                internalOpen = true
                snap = Object.freeze({ open: true, history: [false, true] })
                lockedConfig.onOpenChange?.(true)
              },
              close: () => undefined,
            }
            return {
              store: buggyStore,
              lockedConfig,
              expectedLockedValue: false,
              getCallbackCount: () => calls,
            }
          },
          triggerAttemptedChange: (store) => store.open(),
        },
      })
    }).toThrow(/getSnapshot\(\) locked to parent value/)
  })

  it('fails when a controlled store mutates internal snapshot in place while keeping public snapshot locked', () => {
    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => createReferenceToggleStore({ defaultOpen: false }),
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        readValue: (snapshot) => snapshot.open,
        controlled: {
          createControlled: () => {
            let calls = 0
            const lockedSnap: ToggleSnapshot = Object.freeze({ open: false, history: [false] })
            const mutableInternal = { open: false }
            const lockedConfig: ToggleConfig = {
              open: false,
              onOpenChange: () => {
                calls += 1
              },
            }
            const buggyStore: ToggleStore = {
              getSnapshot: () => lockedSnap,
              getInternalSnapshot: () => mutableInternal,
              deriveSnapshot: () => lockedSnap,
              subscribe: () => () => undefined,
              open: () => {
                mutableInternal.open = true
                lockedConfig.onOpenChange?.(true)
              },
              close: () => undefined,
            }
            return {
              store: buggyStore,
              lockedConfig,
              expectedLockedValue: false,
              getCallbackCount: () => calls,
            }
          },
          triggerAttemptedChange: (store) => store.open(),
        },
      })
    }).toThrow(/mutate internal snapshot in place/)
  })
})
