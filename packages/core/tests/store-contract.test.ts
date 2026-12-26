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
  readonly items: readonly string[]
  readonly draft: string
  readonly highlightedIndex: number
}

interface ToggleStore extends ContractStore<ToggleSnapshot, ToggleConfig> {
  open: () => void
  close: () => void
  setDraft: (draft: string) => void
  setHighlightedIndex: (index: number) => void
}

const STATIC_ITEMS = Object.freeze(['alpha', 'beta'])

function createReferenceToggleStore(initialConfig: ToggleConfig): ToggleStore {
  let config = { ...initialConfig }
  let internalOpen = initialConfig.defaultOpen ?? false
  let internalDraft = ''
  let internalHighlightedIndex = 0
  let history: readonly boolean[] = Object.freeze([config.open ?? internalOpen])
  const listeners = new Set<() => void>()

  const getEffectiveOpen = (cfg: ToggleConfig) => (cfg.open !== undefined ? cfg.open : internalOpen)

  const buildSnapshot = (cfg: ToggleConfig, nextHistory: readonly boolean[]): ToggleSnapshot => {
    const open = getEffectiveOpen(cfg)
    return Object.freeze({
      open,
      history: nextHistory,
      items: STATIC_ITEMS,
      // Transient draft converges immediately during render when closed.
      draft: open ? internalDraft : '',
      highlightedIndex: open ? internalHighlightedIndex : -1,
    })
  }

  let internalSnapshot: ToggleSnapshot = buildSnapshot(config, history)

  const notifyListeners = () => {
    for (const listener of Array.from(listeners)) {
      listener()
    }
  }

  const updateSnapshot = (notifySubscribers = true, forceHistoryCheck = true) => {
    const nextOpen = getEffectiveOpen(config)
    const openChanged = nextOpen !== internalSnapshot.open
    if (forceHistoryCheck && openChanged) {
      history = Object.freeze([...history, nextOpen])
    }
    const nextDraft = nextOpen ? internalDraft : ''
    const nextHighlighted = nextOpen ? internalHighlightedIndex : -1
    if (!openChanged && nextDraft === internalSnapshot.draft && nextHighlighted === internalSnapshot.highlightedIndex) {
      return
    }
    internalSnapshot = buildSnapshot(config, history)
    if (!notifySubscribers) return
    notifyListeners()
  }

  const requestOpen = (next: boolean) => {
    const current = getEffectiveOpen(config)
    if (current === next) {
      return
    }
    if (config.open === undefined) {
      internalOpen = next
      if (!next) {
        internalDraft = ''
        internalHighlightedIndex = 0
      }
      updateSnapshot()
    }
    config.onOpenChange?.(next)
  }

  return {
    getSnapshot: () => internalSnapshot,
    getInternalSnapshot: () => internalSnapshot,
    deriveSnapshot: (latestConfig) => {
      const nextOpen = getEffectiveOpen(latestConfig)
      const nextDraft = nextOpen ? internalDraft : ''
      const nextHighlighted = nextOpen ? internalHighlightedIndex : -1
      if (
        nextOpen === internalSnapshot.open &&
        nextDraft === internalSnapshot.draft &&
        nextHighlighted === internalSnapshot.highlightedIndex
      ) {
        return internalSnapshot
      }
      const nextHistory = nextOpen === internalSnapshot.open ? history : Object.freeze([...history, nextOpen])
      return buildSnapshot(latestConfig, nextHistory)
    },
    syncConfig: (latestConfig, options) => {
      const prevOpen = getEffectiveOpen(config)
      config = { ...latestConfig }
      const nextOpen = getEffectiveOpen(config)
      if (prevOpen && !nextOpen) {
        internalDraft = ''
        internalHighlightedIndex = 0
      }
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
    setDraft: (draft) => {
      if (internalDraft === draft) return
      internalDraft = draft
      updateSnapshot(true, false)
    },
    setHighlightedIndex: (index) => {
      if (internalHighlightedIndex === index) return
      internalHighlightedIndex = index
      updateSnapshot(true, false)
    },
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
        prepareLocalChange: (store) => store.open(),
        triggerLocalChange: (store) => store.setHighlightedIndex(1),
        readLocalState: (snapshot) => snapshot.highlightedIndex,
        readStableSlices: (snapshot) => ({
          items: snapshot.items,
          history: snapshot.history,
        }),
        silentSyncConsistency: {
          createStore: () => {
            const store = createReferenceToggleStore({ open: true })
            store.setDraft('typed')
            store.setHighlightedIndex(1)
            return store
          },
          nextConfig: { open: false },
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
          let snap: ToggleSnapshot = Object.freeze({
            open: false,
            history: sharedHistory,
            items: STATIC_ITEMS,
            draft: '',
            highlightedIndex: -1,
          })
          const listeners = new Set<() => void>()
          return {
            getSnapshot: () => snap,
            subscribe: (fn) => {
              listeners.add(fn)
              return () => listeners.delete(fn)
            },
            open: () => {
              sharedHistory.push(true)
              snap = Object.freeze({
                open: true,
                history: [...sharedHistory],
                items: STATIC_ITEMS,
                draft: '',
                highlightedIndex: 0,
              })
              listeners.forEach((fn) => fn())
            },
            close: () => undefined,
            setDraft: () => undefined,
            setHighlightedIndex: () => undefined,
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
          let snap: ToggleSnapshot = Object.freeze({
            open: false,
            history: Object.freeze([false]),
            items: STATIC_ITEMS,
            draft: '',
            highlightedIndex: -1,
          })
          let notifying = false
          const listeners = new Set<() => void>()
          const setOpen = (next: boolean) => {
            if (next === open) return
            open = next
            snap = Object.freeze({
              open,
              history: Object.freeze([...snap.history, open]),
              items: STATIC_ITEMS,
              draft: '',
              highlightedIndex: open ? 0 : -1,
            })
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
            setDraft: () => undefined,
            setHighlightedIndex: () => undefined,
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
            let snap: ToggleSnapshot = Object.freeze({
              open: false,
              history: [false],
              items: STATIC_ITEMS,
              draft: '',
              highlightedIndex: -1,
            })
            const lockedConfig: ToggleConfig = {
              open: false,
              onOpenChange: () => {
                calls += 1
              },
            }
            const buggyStore: ToggleStore = {
              getSnapshot: () => snap,
              getInternalSnapshot: () => snap,
              deriveSnapshot: (cfg) =>
                Object.freeze({
                  open: cfg.open ?? internalOpen,
                  history: [false],
                  items: STATIC_ITEMS,
                  draft: '',
                  highlightedIndex: -1,
                }),
              subscribe: () => () => undefined,
              open: () => {
                // Bug: mutates internal snapshot even though controlled open is locked to false
                internalOpen = true
                snap = Object.freeze({
                  open: true,
                  history: [false, true],
                  items: STATIC_ITEMS,
                  draft: '',
                  highlightedIndex: 0,
                })
                lockedConfig.onOpenChange?.(true)
              },
              close: () => undefined,
              setDraft: () => undefined,
              setHighlightedIndex: () => undefined,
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
            const lockedSnap: ToggleSnapshot = Object.freeze({
              open: false,
              history: [false],
              items: STATIC_ITEMS,
              draft: '',
              highlightedIndex: -1,
            })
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
              setDraft: () => undefined,
              setHighlightedIndex: () => undefined,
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

  it('fails when a store breaks structural sharing on high-frequency local changes', () => {
    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => {
          const base = createReferenceToggleStore({ defaultOpen: false })
          let cachedSnap = base.getSnapshot()
          return {
            ...base,
            getSnapshot: () => {
              const latest = base.getSnapshot()
              if (Object.is(latest, cachedSnap)) {
                return cachedSnap
              }
              // Bug: rebuilds unrelated `items` slice on every local change
              cachedSnap = Object.freeze({ ...latest, items: Object.freeze([...latest.items]) })
              return cachedSnap
            },
          }
        },
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        readValue: (snapshot) => snapshot.open,
        prepareLocalChange: (store) => store.open(),
        triggerLocalChange: (store) => store.setHighlightedIndex(1),
        readLocalState: (snapshot) => snapshot.highlightedIndex,
        readStableSlices: (snapshot) => ({ items: snapshot.items }),
      })
    }).toThrow(/Structural sharing violated for slice "items"/)
  })

  it('fails when triggerLocalChange does not change the targeted local state or spec is half-configured', () => {
    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => createReferenceToggleStore({ defaultOpen: false }),
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        readValue: (snapshot) => snapshot.open,
        prepareLocalChange: (store) => store.open(),
        triggerLocalChange: () => undefined,
        readLocalState: (snapshot) => snapshot.highlightedIndex,
        readStableSlices: (snapshot) => ({ items: snapshot.items }),
      })
    }).toThrow(/triggerLocalChange must update the targeted local state/)

    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => createReferenceToggleStore({ defaultOpen: false }),
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        readValue: (snapshot) => snapshot.open,
        triggerLocalChange: (store) => store.setHighlightedIndex(1),
      })
    }).toThrow(/requires both triggerLocalChange and readStableSlices/)
  })

  it('fails when deriveSnapshot relies on silentConfigOnly internal mutation to converge transient state', () => {
    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => createReferenceToggleStore({ defaultOpen: false }),
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        readValue: (snapshot) => snapshot.open,
        silentSyncConsistency: {
          createStore: () => {
            const base = createReferenceToggleStore({ open: true })
            base.setDraft('stale-query')
            let leakedDraft = 'stale-query'
            return {
              ...base,
              // Bug: render-phase deriveSnapshot forgets to clear `draft` when closing,
              // relying on syncConfig(..., { silentConfigOnly: true }) to clear internal state later.
              deriveSnapshot: (cfg) => {
                const derived = base.deriveSnapshot!(cfg)
                return Object.freeze({ ...derived, draft: leakedDraft })
              },
              syncConfig: (cfg, opts) => {
                if (cfg.open === false) {
                  leakedDraft = ''
                }
                base.syncConfig!(cfg, opts)
              },
            }
          },
          nextConfig: { open: false },
        },
      })
    }).toThrow(/Pre-sync deriveSnapshot\(nextConfig\) must match post-sync getSnapshot\(\)/)
  })

  it('fails when a store reuses and mutates a derived snapshot object in place during silentConfigOnly sync', () => {
    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => createReferenceToggleStore({ defaultOpen: false }),
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        readValue: (snapshot) => snapshot.open,
        silentSyncConsistency: {
          createStore: () => {
            const base = createReferenceToggleStore({ open: true })
            base.setDraft('stale-query')
            // Bug: returns a shared mutable object from deriveSnapshot and mutates it in place inside syncConfig
            const mutableDerived = {
              open: false,
              history: [true, false],
              items: [...STATIC_ITEMS],
              draft: 'stale-query',
              highlightedIndex: 0,
            }
            return {
              ...base,
              deriveSnapshot: () => mutableDerived,
              syncConfig: (cfg, opts) => {
                if (cfg.open === false) {
                  mutableDerived.draft = ''
                  mutableDerived.highlightedIndex = -1
                }
                base.syncConfig!(cfg, opts)
              },
            }
          },
          nextConfig: { open: false },
        },
      })
    }).toThrow(/must not be mutated in place by syncConfig\(\)/)
  })

  it('fails when deriveSnapshot mutates existing internal snapshot contents in place while preserving Object.is', () => {
    expect(() => {
      assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
        createUncontrolled: () => createReferenceToggleStore({ defaultOpen: false }),
        triggerNoop: (store) => store.close(),
        triggerChange: (store) => store.open(),
        readValue: (snapshot) => snapshot.open,
        silentSyncConsistency: {
          createStore: () => {
            const base = createReferenceToggleStore({ open: true })
            base.setDraft('typed')
            const mutableInternal = { draft: 'typed' }
            return {
              ...base,
              getInternalSnapshot: () => mutableInternal,
              deriveSnapshot: (cfg) => {
                // Bug: mutates internal snapshot contents in place during render-phase derivation
                if (cfg.open === false) {
                  mutableInternal.draft = ''
                }
                return base.deriveSnapshot!(cfg)
              },
            }
          },
          nextConfig: { open: false },
        },
      })
    }).toThrow(/must not mutate internal snapshot in place before syncConfig\(\)/)
  })
  it.each(['public', 'internal'] as const)(
    'fails when silentConfigOnly sync mutates a retained %s snapshot',
    (kind) => {
      expect(() => {
        assertCoreStoreInvariants<ToggleSnapshot, ToggleStore, ToggleConfig>({
          createUncontrolled: () => createReferenceToggleStore({ defaultOpen: false }),
          triggerNoop: (store) => store.close(),
          triggerChange: (store) => store.open(),
          readValue: (snapshot) => snapshot.open,
          silentSyncConsistency: {
            createStore: () => {
              const base = createReferenceToggleStore({ open: true })
              base.setDraft('typed')
              const retainedPublic = { ...base.getSnapshot() }
              const retainedInternal = { draft: 'typed' }
              let synced = false
              return {
                ...base,
                getSnapshot: () => (synced ? base.getSnapshot() : retainedPublic),
                getInternalSnapshot: () => (synced ? base.getInternalSnapshot!() : retainedInternal),
                syncConfig: (cfg, opts) => {
                  if (kind === 'public') retainedPublic.draft = ''
                  else retainedInternal.draft = ''
                  synced = true
                  base.syncConfig!(cfg, opts)
                },
              }
            },
            nextConfig: { open: false },
          },
        })
      }).toThrow(new RegExp('Retained ' + kind + ' snapshot must not be mutated'))
    },
  )
})
