/**
 * Framework-agnostic shallow comparison & single-slot memoization utilities
 * shared across `@opentiny/tiny-robot-core` headless component stores.
 */

export interface MemoSelector<TDeps extends readonly unknown[], TResult> {
  (...deps: TDeps): TResult
  invalidate: () => void
}

export interface EpochMemoSelector<TDeps extends readonly unknown[], TResult> {
  (epoch: number, ...deps: TDeps): TResult
  invalidate: () => void
}

export function shallowEqualArray<T>(a: readonly T[] | undefined, b: readonly T[] | undefined): boolean {
  if (Object.is(a, b)) return true
  if (!a || !b || a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    if (!Object.is(a[i], b[i])) {
      return false
    }
  }
  return true
}

export function shallowEqualRecord(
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

/**
 * Creates a single-slot memoized selector keyed by shallow dependency equality.
 * Exception-safe: if `compute` throws, the previous cached entry remains intact.
 */
export function createMemoSelector<TDeps extends readonly unknown[], TResult>(
  compute: (...deps: TDeps) => TResult,
  isEqual: (prev: TDeps, next: TDeps) => boolean = shallowEqualArray,
): MemoSelector<TDeps, TResult> {
  let hasValue = false
  let lastDeps: TDeps | undefined
  let lastResult!: TResult

  const selector = ((...deps: TDeps): TResult => {
    if (hasValue && lastDeps !== undefined && isEqual(lastDeps, deps)) {
      return lastResult
    }
    const nextResult = compute(...deps)
    lastDeps = deps
    lastResult = nextResult
    hasValue = true
    return nextResult
  }) as MemoSelector<TDeps, TResult>

  selector.invalidate = () => {
    hasValue = false
    lastDeps = undefined
  }

  return selector
}

/**
 * Creates a single-slot memoized selector with an explicit `epoch` invalidation token
 * (ideal for stores supporting `syncConfig(..., { force: true })` via an incrementing `forceEpoch`).
 * Exception-safe: if `compute` throws, the previous cached entry remains intact.
 */
export function createEpochMemoSelector<TDeps extends readonly unknown[], TResult>(
  compute: (...deps: TDeps) => TResult,
  isEqual: (prev: TDeps, next: TDeps) => boolean = shallowEqualArray,
): EpochMemoSelector<TDeps, TResult> {
  let hasValue = false
  let lastEpoch: number | undefined
  let lastDeps: TDeps | undefined
  let lastResult!: TResult

  const selector = ((epoch: number, ...deps: TDeps): TResult => {
    if (hasValue && Object.is(lastEpoch, epoch) && lastDeps !== undefined && isEqual(lastDeps, deps)) {
      return lastResult
    }
    const nextResult = compute(...deps)
    lastEpoch = epoch
    lastDeps = deps
    lastResult = nextResult
    hasValue = true
    return nextResult
  }) as EpochMemoSelector<TDeps, TResult>

  selector.invalidate = () => {
    hasValue = false
    lastEpoch = undefined
    lastDeps = undefined
  }

  return selector
}
