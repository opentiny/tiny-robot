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
  /** Read the primary observable value from a snapshot to assert transitions and immutability. */
  readValue: (snapshot: TSnapshot) => unknown
  /** Optional config equality check for syncConfig({ silentConfigOnly: true }). */
  sameConfig?: TConfig
  /** Optional controlled-mode rejected-update verification. */
  controlled?: {
    createControlled: () => {
      store: TStore
      lockedConfig: TConfig
      expectedLockedValue: unknown
      getCallbackCount: () => number
    }
    triggerAttemptedChange: (store: TStore) => void
  }
}

/**
 * Shared contract verifier for TinyRobot headless stores (`create<Component>Store`).
 * Enforces:
 * 1. `Object.is` snapshot stability on no-op actions and identical silent config syncs
 * 2. Historical snapshot immutability (frozen and unaffected by subsequent transitions)
 * 3. Subscription safety (duplicate subscribe, duplicate unsubscribe, unsubscribe inside listener)
 * 4. Controlled rejected-update fidelity (callback fires while derived snapshot stays locked)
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
  const initialValue = spec.readValue(initialSnapshot)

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

  // 2. State transition + historical snapshot immutability
  spec.triggerChange(store)
  const nextSnapshot = store.getSnapshot()
  expect(Object.is(nextSnapshot, initialSnapshot), 'State change must emit a new snapshot reference').toBe(false)
  expect(spec.readValue(nextSnapshot), 'State change must update observable value').not.toEqual(initialValue)
  expect(spec.readValue(initialSnapshot), 'Historical snapshot must not be mutated after transition').toEqual(
    initialValue,
  )
  expect(Object.isFrozen(initialSnapshot), 'Historical snapshot must be frozen').toBe(true)
  expect(notifications, 'State change must notify subscriber exactly once').toBe(1)

  // Duplicate unsubscribe must be a safe no-op
  unsub()
  unsub()

  // 3. Duplicate subscribe & unsubscribe-inside-listener safety
  const subStore = spec.createUncontrolled()
  const callOrder: string[] = []
  const selfHandle: { unsub?: () => void } = {}

  const selfRemovingListener = () => {
    callOrder.push('self-removing')
    selfHandle.unsub?.()
  }
  const survivingListener = () => {
    callOrder.push('surviving')
  }

  selfHandle.unsub = subStore.subscribe(selfRemovingListener)
  const unsubSurviving1 = subStore.subscribe(survivingListener)
  const unsubSurviving2 = subStore.subscribe(survivingListener)

  spec.triggerChange(subStore)
  expect(callOrder).toContain('self-removing')
  expect(callOrder).toContain('surviving')

  unsubSurviving1()
  unsubSurviving2()

  // 4. Controlled rejected-update fidelity
  if (spec.controlled) {
    const {
      store: controlledStore,
      lockedConfig,
      expectedLockedValue,
      getCallbackCount,
    } = spec.controlled.createControlled()
    const beforeCount = getCallbackCount()

    spec.controlled.triggerAttemptedChange(controlledStore)
    expect(getCallbackCount(), 'Controlled change attempt must invoke change callback').toBeGreaterThan(beforeCount)

    const effectiveSnapshot = controlledStore.deriveSnapshot
      ? controlledStore.deriveSnapshot(lockedConfig)
      : controlledStore.getSnapshot()

    expect(
      spec.readValue(effectiveSnapshot),
      'Rejected controlled update must keep derived snapshot locked to parent value',
    ).toEqual(expectedLockedValue)
  }
}
