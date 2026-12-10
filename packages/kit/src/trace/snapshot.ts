/** Copy retained data and consumer snapshots, including cyclic extension fields. */
export function snapshot<T>(value: T): T {
  try {
    if (typeof structuredClone === 'function') return structuredClone(value)
  } catch {
    // Functions and Vue proxies require a structural copy instead.
  }
  const copies = new WeakMap<object, object>()
  const copy = (source: unknown): unknown => {
    if (source === null || typeof source !== 'object') return source
    if (copies.has(source)) return copies.get(source)
    if (source instanceof Date) return new Date(source.getTime())
    if (source instanceof Map) {
      const result = new Map()
      copies.set(source, result)
      for (const [key, item] of source) result.set(copy(key), copy(item))
      return result
    }
    if (source instanceof Set) {
      const result = new Set()
      copies.set(source, result)
      for (const item of source) result.add(copy(item))
      return result
    }
    const result = Array.isArray(source) ? [] : source instanceof Error ? new Error(source.message) : {}
    copies.set(source, result)
    for (const key of Reflect.ownKeys(source)) {
      const descriptor = Object.getOwnPropertyDescriptor(source, key)!
      if ('value' in descriptor) descriptor.value = copy(descriptor.value)
      else {
        delete descriptor.get
        delete descriptor.set
        descriptor.value = copy(Reflect.get(source, key))
        descriptor.writable = true
      }
      Object.defineProperty(result, key, descriptor)
    }
    return result
  }
  return copy(value) as T
}

/** Clone once, then make trace data safe to share across consumers. */
const snapshotsWithMutableViews = new WeakSet<object>()

export function isShareableSnapshot(value: object): boolean {
  return !snapshotsWithMutableViews.has(value)
}

export function immutableSnapshot<T>(value: T): T {
  const result = snapshot(value)
  const visited = new WeakSet<object>()
  let hasMutableView = false
  const freeze = (item: unknown): void => {
    if (!item || typeof item !== 'object' || visited.has(item)) return
    visited.add(item)

    if (ArrayBuffer.isView(item) || item instanceof ArrayBuffer) {
      hasMutableView = true
      return
    }

    if (item instanceof Date) {
      for (const name of [
        'setDate',
        'setFullYear',
        'setHours',
        'setMilliseconds',
        'setMinutes',
        'setMonth',
        'setSeconds',
        'setTime',
        'setUTCDate',
        'setUTCFullYear',
        'setUTCHours',
        'setUTCMilliseconds',
        'setUTCMinutes',
        'setUTCMonth',
        'setUTCSeconds',
        'setYear',
      ]) {
        Object.defineProperty(item, name, {
          configurable: false,
          value: () => {
            throw new TypeError('Trace snapshots are immutable.')
          },
        })
      }
    } else if (item instanceof Map) {
      for (const [key, value] of item) {
        freeze(key)
        freeze(value)
      }
      for (const name of ['set', 'delete', 'clear']) {
        Object.defineProperty(item, name, {
          configurable: false,
          value: () => {
            throw new TypeError('Trace snapshots are immutable.')
          },
        })
      }
    } else if (item instanceof Set) {
      for (const value of item) freeze(value)
      for (const name of ['add', 'delete', 'clear']) {
        Object.defineProperty(item, name, {
          configurable: false,
          value: () => {
            throw new TypeError('Trace snapshots are immutable.')
          },
        })
      }
    } else {
      for (const key of Reflect.ownKeys(item)) freeze(Reflect.get(item, key))
    }

    Object.freeze(item)
  }
  freeze(result)
  if (hasMutableView && result && typeof result === 'object') snapshotsWithMutableViews.add(result)
  return result
}
