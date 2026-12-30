import { expect } from 'vitest'

export interface ContractStore<TSnapshot extends object, TConfig = Record<string, unknown>> {
  getSnapshot: () => TSnapshot
  getInternalSnapshot?: () => unknown
  deriveSnapshot?: (config: TConfig) => TSnapshot
  syncConfig?: (config: TConfig, options?: { silentConfigOnly?: boolean }) => void
  subscribe: (listener: () => void) => () => void
}

export interface StoreContractSpec<
  TSnapshot extends object,
  TStore extends ContractStore<TSnapshot, TConfig>,
  TConfig = Record<string, unknown>,
> {
  /** Create an uncontrolled store instance in its initial state. */
  createUncontrolled: () => TStore
  /** Trigger a no-op command that should NOT change state. */
  triggerNoop: (store: TStore) => void
  /** Trigger a domain command that transitions state from initial to next. */
  triggerChange: (store: TStore) => void
  /** Optional second transition command (e.g. toggling back) to verify unsubscribe silences further updates. */
  triggerSecondChange?: (store: TStore) => void
  /** Read the primary observable value from a snapshot to assert transitions and immutability. */
  readValue: (snapshot: TSnapshot) => unknown
  /** Optional config equality check for syncConfig({ silentConfigOnly: true }). */
  sameConfig?: TConfig
  /** Optional controlled-mode rejected-update verification. */
  controlled?: {
    /** Silently apply lockedConfig to a store initialized with a different controlled value. */
    syncConfigBeforeAttempt?: boolean
    createControlled: () => {
      store: TStore
      lockedConfig: TConfig
      expectedLockedValue: unknown
      getCallbackCount: () => number
    }
    triggerAttemptedChange: (store: TStore) => void
  }
  /** Optional setup invoked before `triggerLocalChange` (e.g. opening the panel). */
  prepareLocalChange?: (store: TStore) => void
  /**
   * Optional high-frequency local state transition (e.g. highlight/hover/draft) that must preserve
   * `Object.is` reference identity for all slices returned by `readStableSlices`.
   */
  triggerLocalChange?: (store: TStore) => void
  /** Optional selector reading the local field expected to change during `triggerLocalChange`. */
  readLocalState?: (snapshot: TSnapshot) => unknown
  /**
   * Optional selector returning snapshot slices that MUST preserve `Object.is` reference identity
   * across `triggerLocalChange` (structural sharing invariant).
   */
  readStableSlices?: (snapshot: TSnapshot) => Readonly<Record<string, unknown>>
  /**
   * Optional verification that render-phase `deriveSnapshot(nextConfig)` matches post-commit
   * `getSnapshot()` and `deriveSnapshot(nextConfig)` across `syncConfig(nextConfig, { silentConfigOnly: true })`,
   * ensuring transient state convergence does not rely on silent internal mutation.
   */
  silentSyncConsistency?: {
    createStore: () => TStore
    nextConfig: TConfig
    /**
     * Optional projection of observable snapshot fields to compare; defaults to the full snapshot
     * so newly added transient fields (e.g. `query`, `highlightedKey`) cannot be accidentally omitted.
     */
    readObservableState?: (snapshot: TSnapshot) => unknown
  }
}

function cloneValue<T>(value: T): T {
  return structuredClone(value)
}

/**
 * Shared contract verifier for TinyRobot headless stores (`create<Component>Store`).
 * Enforces:
 * 1. `Object.is` snapshot stability on no-op actions and identical silent config syncs
 * 2. Historical snapshot immutability (frozen and deep value unaffected by subsequent transitions)
 * 3. Subscription safety (deduped duplicate subscribe, active unsubscribe, duplicate unsubscribe, unsubscribe inside listener)
 * 4. Controlled rejected-update fidelity (callback fires while getSnapshot, getInternalSnapshot, and deriveSnapshot remain locked)
 * 5. Structural sharing under high-frequency local state changes (`triggerLocalChange` + `readStableSlices`)
 * 6. Render/commit derivation consistency across `syncConfig(..., { silentConfigOnly: true })`
 */
export function assertCoreStoreInvariants<
  TSnapshot extends object,
  TStore extends ContractStore<TSnapshot, TConfig>,
  TConfig = Record<string, unknown>,
>(spec: StoreContractSpec<TSnapshot, TStore, TConfig>): void {
  // 1. Object.is stability on no-op + identical silent config sync
  const store = spec.createUncontrolled()
  const initialSnapshot = store.getSnapshot()
  const initialInternal = store.getInternalSnapshot?.()
  const initialValueCopy = cloneValue(spec.readValue(initialSnapshot))

  let notifications = 0
  const unsub = store.subscribe(() => {
    notifications += 1
  })

  spec.triggerNoop(store)
  expect(Object.is(store.getSnapshot(), initialSnapshot), 'No-op must preserve Object.is snapshot stability').toBe(true)
  if (store.getInternalSnapshot) {
    expect(
      Object.is(store.getInternalSnapshot(), initialInternal),
      'No-op must preserve Object.is internal snapshot stability',
    ).toBe(true)
  }
  expect(notifications, 'No-op must not notify subscribers').toBe(0)

  if (store.syncConfig && spec.sameConfig !== undefined) {
    store.syncConfig(spec.sameConfig, { silentConfigOnly: true })
    expect(
      Object.is(store.getSnapshot(), initialSnapshot),
      'Silent identical config sync must preserve Object.is snapshot stability',
    ).toBe(true)
    expect(notifications, 'Silent config sync must not notify subscribers').toBe(0)
  }

  // 2. State transition + historical snapshot immutability (including nested arrays/objects)
  spec.triggerChange(store)
  const nextSnapshot = store.getSnapshot()
  expect(Object.is(nextSnapshot, initialSnapshot), 'State change must emit a new snapshot reference').toBe(false)
  expect(spec.readValue(nextSnapshot), 'State change must update observable value').not.toEqual(initialValueCopy)
  expect(spec.readValue(initialSnapshot), 'Historical snapshot must not be mutated in place after transition').toEqual(
    initialValueCopy,
  )
  expect(Object.isFrozen(initialSnapshot), 'Historical snapshot must be frozen').toBe(true)
  expect(notifications, 'State change must notify subscriber exactly once').toBe(1)

  // Duplicate unsubscribe must be a safe no-op and silence further transitions
  unsub()
  unsub()
  if (spec.triggerSecondChange) {
    spec.triggerSecondChange(store)
    expect(notifications, 'Unsubscribed listener must not be notified on subsequent state changes').toBe(1)
  }

  // 3. Duplicate subscribe dedupe, unsubscribe-inside-listener, and real unsubscribe check
  const subStore = spec.createUncontrolled()
  const callOrder: string[] = []
  let selfRemovingCalls = 0
  let survivingCalls = 0
  const selfHandle: { unsub?: () => void } = {}

  const selfRemovingListener = () => {
    callOrder.push('self-removing')
    selfRemovingCalls += 1
    selfHandle.unsub?.()
  }
  const survivingListener = () => {
    callOrder.push('surviving')
    survivingCalls += 1
  }

  selfHandle.unsub = subStore.subscribe(selfRemovingListener)
  const unsubSurviving1 = subStore.subscribe(survivingListener)
  const unsubSurviving2 = subStore.subscribe(survivingListener)

  spec.triggerChange(subStore)
  expect(callOrder).toContain('self-removing')
  expect(selfRemovingCalls, 'Self-removing listener must run once on first change').toBe(1)
  expect(survivingCalls, 'Duplicate subscribe of the same listener must notify once').toBe(1)

  if (spec.triggerSecondChange) {
    spec.triggerSecondChange(subStore)
    expect(selfRemovingCalls, 'Self-unsubscribed listener must not be notified on subsequent changes').toBe(1)
    expect(survivingCalls, 'Surviving listener must continue receiving subsequent notifications').toBe(2)
  }

  unsubSurviving1()
  unsubSurviving2()

  // Verify unsubscribe actually stops notifications on a fresh store as well
  const unsubCheckStore = spec.createUncontrolled()
  let afterUnsubCalls = 0
  const unsubImmediate = unsubCheckStore.subscribe(() => {
    afterUnsubCalls += 1
  })
  unsubImmediate()
  spec.triggerChange(unsubCheckStore)
  expect(afterUnsubCalls, 'Unsubscribed listener must not receive subsequent notifications').toBe(0)

  // 4. Controlled rejected-update fidelity across actual, internal, and derived snapshots
  if (spec.controlled) {
    const {
      store: controlledStore,
      lockedConfig,
      expectedLockedValue,
      getCallbackCount,
    } = spec.controlled.createControlled()

    if (spec.controlled.syncConfigBeforeAttempt) {
      if (!controlledStore.syncConfig) {
        throw new Error('Controlled silent sync verification requires syncConfig')
      }
      let syncNotifications = 0
      const unsubscribe = controlledStore.subscribe(() => {
        syncNotifications += 1
      })
      controlledStore.syncConfig(lockedConfig, { silentConfigOnly: true })
      unsubscribe()
      expect(
        spec.readValue(controlledStore.getSnapshot()),
        'Changed silent config must update the public snapshot',
      ).toEqual(expectedLockedValue)
      if (controlledStore.deriveSnapshot) {
        expect(
          spec.readValue(controlledStore.deriveSnapshot(lockedConfig)),
          'Changed silent config must agree with the derived snapshot',
        ).toEqual(expectedLockedValue)
      }
      expect(syncNotifications, 'Changed silent config must not notify subscribers').toBe(0)
    }

    const beforeSnapshot = controlledStore.getSnapshot()
    const beforeInternal = controlledStore.getInternalSnapshot?.()
    const beforeInternalCopy = beforeInternal !== undefined ? cloneValue(beforeInternal) : undefined
    const beforeCount = getCallbackCount()

    spec.controlled.triggerAttemptedChange(controlledStore)
    expect(getCallbackCount(), 'Controlled change attempt must invoke change callback').toBeGreaterThan(beforeCount)

    expect(
      spec.readValue(controlledStore.getSnapshot()),
      'Rejected controlled update must keep getSnapshot() locked to parent value',
    ).toEqual(expectedLockedValue)
    expect(
      Object.is(controlledStore.getSnapshot(), beforeSnapshot),
      'Rejected controlled update must preserve getSnapshot() reference stability',
    ).toBe(true)

    if (controlledStore.getInternalSnapshot) {
      expect(
        Object.is(controlledStore.getInternalSnapshot(), beforeInternal),
        'Rejected controlled update must not replace internal snapshot state',
      ).toBe(true)
      expect(
        controlledStore.getInternalSnapshot(),
        'Rejected controlled update must not mutate internal snapshot in place',
      ).toEqual(beforeInternalCopy)
    }

    if (controlledStore.deriveSnapshot) {
      expect(
        spec.readValue(controlledStore.deriveSnapshot(lockedConfig)),
        'Rejected controlled update must keep deriveSnapshot() locked to parent value',
      ).toEqual(expectedLockedValue)
    }
  }

  // 5. Structural sharing under high-frequency local state changes
  const hasTriggerLocalChange = spec.triggerLocalChange !== undefined
  const hasReadStableSlices = spec.readStableSlices !== undefined
  if (hasTriggerLocalChange !== hasReadStableSlices) {
    throw new Error('Structural sharing verification requires both triggerLocalChange and readStableSlices')
  }
  if (spec.triggerLocalChange && spec.readStableSlices) {
    const localStore = spec.createUncontrolled()
    spec.prepareLocalChange?.(localStore)
    const beforeLocal = localStore.getSnapshot()
    const beforeLocalState = spec.readLocalState ? cloneValue(spec.readLocalState(beforeLocal)) : undefined
    const beforeSlices = spec.readStableSlices(beforeLocal)
    const sliceKeys = Object.keys(beforeSlices)
    expect(sliceKeys.length, 'readStableSlices must return at least one slice to verify').toBeGreaterThan(0)

    spec.triggerLocalChange(localStore)
    const afterLocal = localStore.getSnapshot()
    if (spec.readLocalState) {
      expect(
        spec.readLocalState(afterLocal),
        'triggerLocalChange must update the targeted local state before asserting structural sharing',
      ).not.toEqual(beforeLocalState)
    }
    expect(Object.is(afterLocal, beforeLocal), 'Local state change must emit a new top-level snapshot reference').toBe(
      false,
    )

    const afterSlices = spec.readStableSlices(afterLocal)
    expect(
      Object.keys(afterSlices),
      'readStableSlices must return the same keys before and after local change',
    ).toEqual(sliceKeys)
    for (const key of sliceKeys) {
      expect(
        Object.is(afterSlices[key], beforeSlices[key]),
        `Structural sharing violated for slice "${key}" across local state change`,
      ).toBe(true)
    }
  }

  // 6. Render/commit derivation consistency across silentConfigOnly sync
  if (spec.silentSyncConsistency) {
    const silentStore = spec.silentSyncConsistency.createStore()
    if (!silentStore.deriveSnapshot || !silentStore.syncConfig) {
      throw new Error('silentSyncConsistency verification requires both deriveSnapshot and syncConfig')
    }
    const readObservable = spec.silentSyncConsistency.readObservableState ?? ((snapshot: TSnapshot) => snapshot)
    const beforeDeriveSnap = silentStore.getSnapshot()
    const beforeDeriveObservableCopy = cloneValue(readObservable(beforeDeriveSnap))
    const beforeDeriveInternal = silentStore.getInternalSnapshot?.()
    const beforeDeriveInternalCopy = beforeDeriveInternal !== undefined ? cloneValue(beforeDeriveInternal) : undefined
    const preSyncDerived = silentStore.deriveSnapshot(spec.silentSyncConsistency.nextConfig)
    const preSyncObservableCopy = cloneValue(readObservable(preSyncDerived))

    expect(
      Object.is(silentStore.getSnapshot(), beforeDeriveSnap),
      'deriveSnapshot() must not mutate getSnapshot() before syncConfig()',
    ).toBe(true)
    expect(
      readObservable(silentStore.getSnapshot()),
      'deriveSnapshot() must not mutate getSnapshot() contents in place before syncConfig()',
    ).toEqual(beforeDeriveObservableCopy)
    if (silentStore.getInternalSnapshot) {
      expect(
        Object.is(silentStore.getInternalSnapshot(), beforeDeriveInternal),
        'deriveSnapshot() must not mutate internal snapshot before syncConfig()',
      ).toBe(true)
      expect(
        silentStore.getInternalSnapshot(),
        'deriveSnapshot() must not mutate internal snapshot in place before syncConfig()',
      ).toEqual(beforeDeriveInternalCopy)
    }

    let silentNotifications = 0
    const unsubscribe = silentStore.subscribe(() => {
      silentNotifications += 1
    })
    silentStore.syncConfig(spec.silentSyncConsistency.nextConfig, { silentConfigOnly: true })
    unsubscribe()

    expect(silentNotifications, 'silentConfigOnly sync must not notify subscribers').toBe(0)
    expect(readObservable(beforeDeriveSnap), 'Retained public snapshot must not be mutated by syncConfig()').toEqual(
      beforeDeriveObservableCopy,
    )
    if (beforeDeriveInternal !== undefined) {
      expect(beforeDeriveInternal, 'Retained internal snapshot must not be mutated by syncConfig()').toEqual(
        beforeDeriveInternalCopy,
      )
    }

    const postSyncSnapshot = silentStore.getSnapshot()
    const postSyncDerived = silentStore.deriveSnapshot(spec.silentSyncConsistency.nextConfig)

    expect(
      readObservable(preSyncDerived),
      'Pre-sync deriveSnapshot(nextConfig) must not be mutated in place by syncConfig()',
    ).toEqual(preSyncObservableCopy)
    expect(
      preSyncObservableCopy,
      'Pre-sync deriveSnapshot(nextConfig) must match post-sync getSnapshot() without relying on silent internal mutation',
    ).toEqual(readObservable(postSyncSnapshot))
    expect(
      readObservable(postSyncDerived),
      'Post-sync deriveSnapshot(nextConfig) must agree with pre-sync deriveSnapshot(nextConfig)',
    ).toEqual(preSyncObservableCopy)
  }
}
