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

const snapshotsWithMutableState = new WeakSet<object>()

export function isShareableSnapshot(value: object): boolean {
  return !snapshotsWithMutableState.has(value)
}

/** Freeze structural data and flag built-in mutable state for isolation on read. */
export function immutableSnapshot<T>(value: T): T {
  const result = snapshot(value)
  const visited = new WeakSet<object>()
  let hasMutableState = false
  const freeze = (item: unknown): void => {
    if (!item || typeof item !== 'object' || visited.has(item)) return
    visited.add(item)

    if (
      ArrayBuffer.isView(item) ||
      item instanceof ArrayBuffer ||
      item instanceof Date ||
      item instanceof Map ||
      item instanceof Set
    ) {
      // Object.freeze and instance method overrides cannot protect internal slots
      // from prototype calls, so these values must stay private to each reader.
      hasMutableState = true
      return
    }

    for (const key of Reflect.ownKeys(item)) freeze(Reflect.get(item, key))
    Object.freeze(item)
  }
  freeze(result)
  if (hasMutableState && result && typeof result === 'object') snapshotsWithMutableState.add(result)
  return result
}
