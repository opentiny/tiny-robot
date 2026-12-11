function isSharedBuffer(value: unknown): value is SharedArrayBuffer {
  return typeof SharedArrayBuffer !== 'undefined' && value instanceof SharedArrayBuffer
}

function hasSharedMemory(value: unknown, visited = new WeakSet<object>()): boolean {
  if (!value || typeof value !== 'object' || visited.has(value)) return false
  visited.add(value)
  if (isSharedBuffer(value)) return true
  if (ArrayBuffer.isView(value)) return isSharedBuffer(value.buffer)
  if (value instanceof Map) {
    for (const [key, item] of value) if (hasSharedMemory(key, visited) || hasSharedMemory(item, visited)) return true
  } else if (value instanceof Set) {
    for (const item of value) if (hasSharedMemory(item, visited)) return true
  }
  return Reflect.ownKeys(value).some((key) => hasSharedMemory(Reflect.get(value, key), visited))
}

/** Copy retained data and consumer snapshots, including cyclic extension fields. */
export function snapshot<T>(value: T): T {
  try {
    if (typeof structuredClone === 'function') {
      const result = structuredClone(value)
      // structuredClone preserves shared backing memory; copy its bytes below.
      if (!hasSharedMemory(result)) return result
    }
  } catch {
    // Functions and Vue proxies require a structural copy instead.
  }
  const copies = new WeakMap<object, object>()
  const copy = (source: unknown): unknown => {
    if (source === null || typeof source !== 'object') return source
    if (copies.has(source)) return copies.get(source)
    if (source instanceof ArrayBuffer || isSharedBuffer(source)) {
      const result = isSharedBuffer(source)
        ? new SharedArrayBuffer(source.byteLength)
        : new ArrayBuffer(source.byteLength)
      copies.set(source, result)
      new Uint8Array(result).set(new Uint8Array(source))
      return result
    }
    if (ArrayBuffer.isView(source)) {
      const buffer = copy(source.buffer) as ArrayBufferLike
      const View = source.constructor as {
        new (buffer: ArrayBufferLike, offset: number, length: number): ArrayBufferView
        BYTES_PER_ELEMENT: number
      }
      const result =
        source instanceof DataView
          ? new DataView(buffer, source.byteOffset, source.byteLength)
          : new View(buffer, source.byteOffset, source.byteLength / View.BYTES_PER_ELEMENT)
      copies.set(source, result)
      return result
    }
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
    if (
      !Array.isArray(source) &&
      !(source instanceof Error) &&
      Object.prototype.toString.call(source) !== '[object Object]'
    ) {
      // Keep native leaf values (such as Blob and RegExp) intact when a sibling
      // shared buffer or Vue proxy requires structural copying of the container.
      try {
        if (typeof structuredClone === 'function') {
          const result = structuredClone(source)
          if (!hasSharedMemory(result)) {
            copies.set(source, result)
            return result
          }
        }
      } catch {
        // Unsupported native values continue through the structural fallback.
      }
      if (typeof Blob !== 'undefined' && source instanceof Blob) {
        const result = source.slice(0, source.size, source.type)
        copies.set(source, result)
        return result
      }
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
      isSharedBuffer(item) ||
      item instanceof Date ||
      item instanceof RegExp ||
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
