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

/**
 * Leaf-level deep patch for overrides:
 * - merges nested plain objects without wiping untouched sibling namespaces/keys
 * - deletes a leaf when its patched value is `undefined` and prunes empty parent records
 * - returns `undefined` when the resulting tree is completely empty
 */
export function patchMessages(
  base: LocaleMessages | undefined,
  patch: LocaleMessageOverrides,
): LocaleMessages | undefined {
  const result: Record<string, RuntimeMessage | LocaleMessages> = Object.create(null)

  if (base) {
    for (const [key, value] of Object.entries(base)) {
      result[key] = value
    }
  }

  for (const [key, nextVal] of Object.entries(patch)) {
    if (nextVal === undefined) {
      delete result[key]
      continue
    }
    if (isRuntimeMessage(nextVal)) {
      result[key] = cloneAndFreezeMessageValue(nextVal)
      continue
    }
    if (isPlainObject(nextVal)) {
      const existing = result[key]
      const existingTree = existing && !isRuntimeMessage(existing) ? (existing as LocaleMessages) : undefined
      const merged = patchMessages(existingTree, nextVal)
      if (merged && Object.keys(merged).length > 0) {
        result[key] = merged
      } else {
        delete result[key]
      }
    }
  }

  if (Object.keys(result).length === 0) {
    return undefined
  }

  return Object.freeze(result)
}

export function lookupMessageInTree(tree: LocaleMessages | undefined, key: string): RuntimeMessage | undefined {
  if (!tree) {
    return undefined
  }

  // Exact key match first (supports flat dotted keys if explicitly provided).
  if (Object.prototype.hasOwnProperty.call(tree, key)) {
    const direct = tree[key]
    if (isRuntimeMessage(direct)) {
      return direct
    }
  }

  if (!key.includes('.')) {
    return undefined
  }

  const segments = key.split('.')
  let current: unknown = tree
  for (let i = 0; i < segments.length; i += 1) {
    if (!current || typeof current !== 'object' || isRuntimeMessage(current)) {
      return undefined
    }
    const record = current as Record<string, unknown>
    const segment = segments[i]
    if (!Object.prototype.hasOwnProperty.call(record, segment)) {
      return undefined
    }
    current = record[segment]
  }

  return isRuntimeMessage(current) ? current : undefined
}

interface LeafLocation {
  readonly chain: readonly { record: Record<string, RuntimeMessage | Record<string, unknown>>; key: string }[]
}

function removeLeafLocation(location: LeafLocation): void {
  for (let i = location.chain.length - 1; i >= 0; i -= 1) {
    const { record, key } = location.chain[i]
    if (i === location.chain.length - 1) {
      delete record[key]
    } else {
      const child = record[key]
      if (child && !isRuntimeMessage(child) && Object.keys(child).length === 0) {
        delete record[key]
      } else {
        break
      }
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
  ancestors: readonly { record: Record<string, RuntimeMessage | Record<string, unknown>>; key: string }[],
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
          [...ancestors, { record: target, key }],
        )
        continue
      }
    } else if (existingLeafLocation) {
      // Cross-representation collision (e.g. flat `'ui.title'` vs nested `{ ui: { title } }`).
      const message = `[TinyRobot i18n] Duplicate locale key "${path}" while composing locale "${locale}".`
      if (dev) {
        throw new Error(message)
      }
      warnOnce(`compose-dup:${locale}:${path}`, message, true)
      removeLeafLocation(existingLeafLocation)
      leafLocations.delete(path)
    }

    if (isLeafValue) {
      target[key] = cloneAndFreezeMessageValue(value)
      leafLocations.set(path, { chain: [...ancestors, { record: target, key }] })
    } else if (isPlainObject(value)) {
      const nested: Record<string, RuntimeMessage | Record<string, unknown>> = Object.create(null)
      mergeComposedTree(nested, value as LocaleMessages, locale, dev, path, leafLocations, [
        ...ancestors,
        { record: target, key },
      ])
      if (Object.keys(nested).length > 0) {
        target[key] = nested
      }
    }
  }
}

function deepFreezeRecord(obj: Record<string, RuntimeMessage | Record<string, unknown>>): LocaleMessages {
  for (const [key, value] of Object.entries(obj)) {
    if (!isRuntimeMessage(value) && isPlainObject(value)) {
      obj[key] = deepFreezeRecord(value as Record<string, RuntimeMessage | Record<string, unknown>>)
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
    mergeComposedTree(merged, pack.messages, effectiveLocale, dev, '', leafLocations, [])
  }

  const frozenMessages = deepFreezeRecord(merged) as TMessages
  const pack: LocalePack<TMessages> =
    options?.dir !== undefined
      ? { locale: effectiveLocale, messages: frozenMessages, dir: options.dir }
      : { locale: effectiveLocale, messages: frozenMessages }

  return Object.freeze(pack)
}
