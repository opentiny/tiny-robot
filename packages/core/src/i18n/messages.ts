import { isPluralMessage, isRuntimeMessage } from './format'
import { isDevEnvironment, normalizeLocaleTag, warnOnce } from './locale'
import type {
  ComposeLocalePacksOptions,
  LocaleMessageOverrides,
  LocaleMessages,
  LocalePack,
  PluralMessage,
  RuntimeMessage,
} from './types'

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

export function isLocalePack(value: unknown): value is LocalePack {
  return isPlainObject(value) && typeof value.locale === 'string' && isPlainObject(value.messages)
}

function cloneAndFreezePlural(message: PluralMessage): PluralMessage {
  const forms: {
    zero?: string
    one?: string
    two?: string
    few?: string
    many?: string
    other: string
  } = { other: message.forms.other }
  if (typeof message.forms.zero === 'string') forms.zero = message.forms.zero
  if (typeof message.forms.one === 'string') forms.one = message.forms.one
  if (typeof message.forms.two === 'string') forms.two = message.forms.two
  if (typeof message.forms.few === 'string') forms.few = message.forms.few
  if (typeof message.forms.many === 'string') forms.many = message.forms.many
  const frozenForms = Object.freeze(forms)
  const cloned: PluralMessage =
    message.type !== undefined
      ? { plural: message.plural, type: message.type, forms: frozenForms }
      : { plural: message.plural, forms: frozenForms }
  return Object.freeze(cloned)
}

function cloneAndFreezeMessageValue(value: RuntimeMessage): RuntimeMessage {
  if (isPluralMessage(value)) {
    return cloneAndFreezePlural(value)
  }
  return value
}

export function cloneAndFreezeMessages(messages: LocaleMessages): LocaleMessages {
  const result: Record<string, RuntimeMessage | LocaleMessages> = Object.create(null)
  for (const [key, value] of Object.entries(messages)) {
    if (isRuntimeMessage(value)) {
      result[key] = cloneAndFreezeMessageValue(value)
    } else if (isPlainObject(value)) {
      const nested = cloneAndFreezeMessages(value as LocaleMessages)
      if (Object.keys(nested).length > 0) {
        result[key] = nested
      }
    }
  }
  return Object.freeze(result)
}

export function runtimeMessagesEqual(a: RuntimeMessage, b: RuntimeMessage): boolean {
  if (Object.is(a, b)) {
    return true
  }
  if (isPluralMessage(a) && isPluralMessage(b)) {
    if (a.plural !== b.plural || a.type !== b.type) {
      return false
    }
    const keysA = Object.keys(a.forms) as (keyof PluralMessage['forms'])[]
    const keysB = Object.keys(b.forms) as (keyof PluralMessage['forms'])[]
    if (keysA.length !== keysB.length) {
      return false
    }
    for (const key of keysA) {
      if (a.forms[key] !== b.forms[key]) {
        return false
      }
    }
    return true
  }
  return false
}

export function messagesEqual(a: LocaleMessages | undefined, b: LocaleMessages | undefined): boolean {
  if (Object.is(a, b)) {
    return true
  }
  if (!a || !b) {
    return false
  }
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) {
    return false
  }
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) {
      return false
    }
    const valA = a[key]
    const valB = b[key]
    if (isRuntimeMessage(valA) && isRuntimeMessage(valB)) {
      if (!runtimeMessagesEqual(valA, valB)) {
        return false
      }
    } else if (!isRuntimeMessage(valA) && !isRuntimeMessage(valB)) {
      if (!messagesEqual(valA as LocaleMessages, valB as LocaleMessages)) {
        return false
      }
    } else {
      return false
    }
  }
  return true
}

function cloneToMutableTree(
  tree: LocaleMessages | undefined,
): Record<string, RuntimeMessage | Record<string, unknown>> {
  const result: Record<string, RuntimeMessage | Record<string, unknown>> = Object.create(null)
  if (!tree) {
    return result
  }
  for (const [key, value] of Object.entries(tree)) {
    if (isRuntimeMessage(value)) {
      result[key] = value
    } else if (isPlainObject(value)) {
      result[key] = cloneToMutableTree(value as LocaleMessages)
    }
  }
  return result
}

function removeLeafByPath(record: Record<string, RuntimeMessage | Record<string, unknown>>, path: string): void {
  if (Object.prototype.hasOwnProperty.call(record, path) && isRuntimeMessage(record[path])) {
    delete record[path]
  }
  if (!path.includes('.')) {
    return
  }
  let dotIndex = path.indexOf('.')
  while (dotIndex !== -1) {
    const head = path.slice(0, dotIndex)
    const tail = path.slice(dotIndex + 1)
    if (Object.prototype.hasOwnProperty.call(record, head)) {
      const child = record[head]
      if (child && !isRuntimeMessage(child) && isPlainObject(child)) {
        removeLeafByPath(child as Record<string, RuntimeMessage | Record<string, unknown>>, tail)
      }
    }
    dotIndex = path.indexOf('.', dotIndex + 1)
  }
}

function applyMessagePatch(
  root: Record<string, RuntimeMessage | Record<string, unknown>>,
  target: Record<string, RuntimeMessage | Record<string, unknown>>,
  patch: LocaleMessageOverrides,
  prefix: string,
): void {
  for (const [key, nextVal] of Object.entries(patch)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (nextVal === undefined) {
      if (Object.prototype.hasOwnProperty.call(target, key)) {
        delete target[key]
      }
      removeLeafByPath(root, path)
      continue
    }
    if (isRuntimeMessage(nextVal)) {
      removeLeafByPath(root, path)
      target[key] = cloneAndFreezeMessageValue(nextVal)
      continue
    }
    if (isPlainObject(nextVal)) {
      const existing = target[key]
      const child: Record<string, RuntimeMessage | Record<string, unknown>> =
        existing && !isRuntimeMessage(existing) && isPlainObject(existing)
          ? (existing as Record<string, RuntimeMessage | Record<string, unknown>>)
          : Object.create(null)
      target[key] = child
      applyMessagePatch(root, child, nextVal, path)
    }
  }
}

/**
 * Leaf-level deep patch for overrides:
 * - merges nested plain objects without wiping untouched sibling namespaces/keys
 * - updates/deletes leaves consistently across flat dotted and nested representations
 * - deletes a leaf when its patched value is `undefined` and prunes empty parent records
 * - returns `undefined` when the resulting tree is completely empty
 */
export function patchMessages(
  base: LocaleMessages | undefined,
  patch: LocaleMessageOverrides,
): LocaleMessages | undefined {
  const root = cloneToMutableTree(base)
  applyMessagePatch(root, root, patch, '')
  const frozen = pruneEmptyAndFreeze(root)
  if (Object.keys(frozen).length === 0) {
    return undefined
  }
  return frozen
}

export function lookupMessageInTree(tree: LocaleMessages | undefined, key: string): RuntimeMessage | undefined {
  if (!tree) {
    return undefined
  }

  // Exact key match first (supports flat dotted keys at any level).
  if (Object.prototype.hasOwnProperty.call(tree, key)) {
    const direct = tree[key]
    if (isRuntimeMessage(direct)) {
      return direct
    }
  }

  if (!key.includes('.')) {
    return undefined
  }

  // Try every dot split so nested objects with dotted keys (e.g. `{ 'ui.title': { short: 'B' } }`)
  // as well as single-segment nested trees (`{ ui: { title: { short: 'B' } } }`) are all addressable.
  let dotIndex = key.indexOf('.')
  while (dotIndex !== -1) {
    const head = key.slice(0, dotIndex)
    if (Object.prototype.hasOwnProperty.call(tree, head)) {
      const child = tree[head]
      if (child && !isRuntimeMessage(child) && isPlainObject(child)) {
        const found = lookupMessageInTree(child as LocaleMessages, key.slice(dotIndex + 1))
        if (found !== undefined) {
          return found
        }
      }
    }
    dotIndex = key.indexOf('.', dotIndex + 1)
  }

  return undefined
}

interface LeafLocation {
  readonly record: Record<string, RuntimeMessage | Record<string, unknown>>
  readonly key: string
}

function invalidateSubtreeLeafLocations(
  subtree: Record<string, RuntimeMessage | Record<string, unknown>>,
  prefix: string,
  leafLocations: Map<string, LeafLocation>,
): void {
  for (const [k, v] of Object.entries(subtree)) {
    const childPath = `${prefix}.${k}`
    if (isRuntimeMessage(v)) {
      const loc = leafLocations.get(childPath)
      if (loc && loc.record === subtree && loc.key === k) {
        leafLocations.delete(childPath)
      }
    } else if (isPlainObject(v)) {
      invalidateSubtreeLeafLocations(
        v as Record<string, RuntimeMessage | Record<string, unknown>>,
        childPath,
        leafLocations,
      )
    }
  }
}

function mergeComposedTree(
  target: Record<string, RuntimeMessage | Record<string, unknown>>,
  source: LocaleMessages,
  locale: string,
  dev: boolean,
  prefix: string,
  leafLocations: Map<string, LeafLocation>,
): void {
  for (const [key, value] of Object.entries(source)) {
    const path = prefix ? `${prefix}.${key}` : key
    const hasExisting = Object.prototype.hasOwnProperty.call(target, key)
    const isLeafValue = isRuntimeMessage(value)
    const existingLeafLocation = isLeafValue ? leafLocations.get(path) : undefined

    if (hasExisting) {
      const message = `[TinyRobot i18n] Duplicate locale ${prefix ? 'key' : 'namespace'} "${path}" while composing locale "${locale}".`
      if (dev) {
        throw new Error(message)
      }
      warnOnce(`compose-dup:${locale}:${path}`, message, true)

      const existing = target[key]
      if (!isLeafValue && isPlainObject(value) && !isRuntimeMessage(existing) && isPlainObject(existing)) {
        mergeComposedTree(
          existing as Record<string, RuntimeMessage | Record<string, unknown>>,
          value as LocaleMessages,
          locale,
          dev,
          path,
          leafLocations,
        )
        continue
      }
      if (!isLeafValue && isRuntimeMessage(existing)) {
        // Previous leaf is being replaced by a nested subtree; invalidate the stale leaf entry.
        leafLocations.delete(path)
      } else if (isLeafValue && !isRuntimeMessage(existing) && isPlainObject(existing)) {
        // Only invalidate leaf indices that actually reside inside the replaced subtree.
        invalidateSubtreeLeafLocations(
          existing as Record<string, RuntimeMessage | Record<string, unknown>>,
          path,
          leafLocations,
        )
      }
    }

    if (existingLeafLocation && (existingLeafLocation.record !== target || existingLeafLocation.key !== key)) {
      const currentAtLocation = existingLeafLocation.record[existingLeafLocation.key]
      if (isRuntimeMessage(currentAtLocation)) {
        // Cross-representation collision (e.g. flat `'ui.title'` vs nested `{ ui: { title } }`),
        // including when `target[key]` previously held a subtree while another object held the flat leaf.
        if (!hasExisting) {
          const message = `[TinyRobot i18n] Duplicate locale key "${path}" while composing locale "${locale}".`
          if (dev) {
            throw new Error(message)
          }
          warnOnce(`compose-dup:${locale}:${path}`, message, true)
        }
        delete existingLeafLocation.record[existingLeafLocation.key]
      }
      leafLocations.delete(path)
    }

    if (isLeafValue) {
      target[key] = cloneAndFreezeMessageValue(value)
      leafLocations.set(path, { record: target, key })
    } else if (isPlainObject(value)) {
      const nested: Record<string, RuntimeMessage | Record<string, unknown>> = Object.create(null)
      mergeComposedTree(nested, value as LocaleMessages, locale, dev, path, leafLocations)
      if (Object.keys(nested).length > 0) {
        target[key] = nested
      }
    }
  }
}

function pruneEmptyAndFreeze(obj: Record<string, RuntimeMessage | Record<string, unknown>>): LocaleMessages {
  for (const [key, value] of Object.entries(obj)) {
    if (!isRuntimeMessage(value) && isPlainObject(value)) {
      const frozenChild = pruneEmptyAndFreeze(value as Record<string, RuntimeMessage | Record<string, unknown>>)
      if (Object.keys(frozenChild).length === 0) {
        delete obj[key]
      } else {
        obj[key] = frozenChild
      }
    }
  }
  return Object.freeze(obj) as LocaleMessages
}

/**
 * Composes multiple official/domain LocalePacks into a single frozen LocalePack.
 * - Development: throws on duplicate namespace or key collisions.
 * - Production: emits a deduplicated warning and merges deterministically in input order.
 */
export function composeLocalePacks<TMessages extends LocaleMessages = LocaleMessages>(
  locale: string,
  packs: readonly LocalePack[],
  options?: ComposeLocalePacksOptions,
): LocalePack<TMessages> {
  const dev = options?.dev ?? isDevEnvironment()
  const normalized = normalizeLocaleTag(locale, { devWarnings: dev })
  const effectiveLocale = normalized.valid ? normalized.baseLocale : locale

  const merged: Record<string, RuntimeMessage | Record<string, unknown>> = Object.create(null)
  const leafLocations = new Map<string, LeafLocation>()
  for (const pack of packs) {
    if (!pack || !isPlainObject(pack.messages)) {
      continue
    }
    mergeComposedTree(merged, pack.messages, effectiveLocale, dev, '', leafLocations)
  }

  const frozenMessages = pruneEmptyAndFreeze(merged) as TMessages
  const pack: LocalePack<TMessages> =
    options?.dir !== undefined
      ? { locale: effectiveLocale, messages: frozenMessages, dir: options.dir }
      : { locale: effectiveLocale, messages: frozenMessages }

  return Object.freeze(pack)
}
