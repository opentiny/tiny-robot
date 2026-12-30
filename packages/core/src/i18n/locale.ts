import type { Direction, FallbackMap, NormalizeLocaleOptions, NormalizedLocaleResult, ResolvedDirection } from './types'

export const DEFAULT_LOCALE = 'zh-CN'

declare const process: { env: { NODE_ENV?: string } }

const warnedKeys = new Set<string>()

const RTL_SCRIPTS = new Set(['Arab', 'Hebr', 'Syrc', 'Thaa', 'Nkoo', 'Adlm', 'Mand', 'Samr', 'Mend', 'Rohg', 'Yezi'])

const RTL_LANGUAGES = new Set([
  'ar',
  'he',
  'iw',
  'fa',
  'ur',
  'ps',
  'sd',
  'ug',
  'yi',
  'ji',
  'dv',
  'ckb',
  'syr',
  'arc',
  'nqo',
  'prs',
  'azb',
  'glk',
  'mzn',
  'pnb',
  'bgn',
  'khw',
  'lrc',
  'luz',
])

// Basic syntactic guard before Intl.getCanonicalLocales so whitespace or bogus punctuation fails cleanly.
const BCP47_SUBTAG_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$/

export function isDevEnvironment(): boolean {
  try {
    return process.env.NODE_ENV !== 'production'
  } catch {
    return false
  }
}

export function warnOnce(key: string, message: string, enabled = isDevEnvironment()): void {
  if (!enabled || warnedKeys.has(key)) {
    return
  }
  warnedKeys.add(key)
  console.warn(message)
}

export function resetDevWarnings(): void {
  warnedKeys.clear()
}

function splitBaseAndFormatLocale(canonicalTag: string): { baseLocale: string; formatLocale: string } {
  const parts = canonicalTag.split('-')
  const baseParts: string[] = []
  for (let i = 0; i < parts.length; i += 1) {
    const subtag = parts[i]
    // Extension / private-use singletons (-u-, -t-, -x-, etc.) appear after primary language subtag.
    if (i > 0 && subtag.length === 1) {
      break
    }
    baseParts.push(subtag)
  }
  return {
    baseLocale: baseParts.join('-'),
    formatLocale: canonicalTag,
  }
}

export function normalizeLocaleTag(
  input: string | undefined | null,
  options?: NormalizeLocaleOptions,
): NormalizedLocaleResult {
  const fallback = options?.fallback ?? DEFAULT_LOCALE
  const devWarnings = options?.devWarnings ?? isDevEnvironment()
  const source = options?.source ?? 'explicit'

  if (typeof input !== 'string') {
    if (input !== undefined && input !== null && source === 'explicit') {
      warnOnce(
        `invalid-locale:${String(input)}`,
        `[TinyRobot i18n] Invalid BCP 47 locale "${String(input)}". Falling back to "${fallback}".`,
        devWarnings,
      )
    }
    return { valid: false, baseLocale: fallback, formatLocale: fallback }
  }

  const trimmed = input.trim()
  if (!trimmed) {
    if (source === 'explicit') {
      warnOnce(
        'invalid-locale:<empty>',
        `[TinyRobot i18n] Invalid BCP 47 locale "". Falling back to "${fallback}".`,
        devWarnings,
      )
    }
    return { valid: false, baseLocale: fallback, formatLocale: fallback }
  }

  const replaced = trimmed.replaceAll('_', '-')
  if (!BCP47_SUBTAG_PATTERN.test(replaced)) {
    if (source === 'explicit') {
      warnOnce(
        `invalid-locale:${trimmed}`,
        `[TinyRobot i18n] Invalid BCP 47 locale "${trimmed}". Falling back to "${fallback}".`,
        devWarnings,
      )
    }
    return { valid: false, baseLocale: fallback, formatLocale: fallback }
  }

  try {
    const canonical = Intl.getCanonicalLocales(replaced)[0]
    if (!canonical) {
      throw new RangeError('Empty canonical locale')
    }
    const { baseLocale, formatLocale } = splitBaseAndFormatLocale(canonical)
    return { valid: true, baseLocale, formatLocale }
  } catch {
    if (source === 'explicit') {
      warnOnce(
        `invalid-locale:${trimmed}`,
        `[TinyRobot i18n] Invalid BCP 47 locale "${trimmed}". Falling back to "${fallback}".`,
        devWarnings,
      )
    }
    return { valid: false, baseLocale: fallback, formatLocale: fallback }
  }
}

interface ParsedBaseLocale {
  language: string
  script?: string
  region?: string
}

function parseBaseLocale(baseLocale: string): ParsedBaseLocale {
  const parts = baseLocale.split('-')
  const language = (parts[0] ?? '').toLowerCase()
  let script: string | undefined
  let region: string | undefined

  for (let i = 1; i < parts.length; i += 1) {
    const part = parts[i]
    if (!script && part.length === 4 && /^[A-Za-z]{4}$/.test(part)) {
      script = part[0].toUpperCase() + part.slice(1).toLowerCase()
    } else if (!region && ((part.length === 2 && /^[A-Za-z]{2}$/.test(part)) || /^[0-9]{3}$/.test(part))) {
      region = part.toUpperCase()
    }
  }

  return { language, script, region }
}

export function inferLocaleDirection(locale: string): ResolvedDirection {
  const normalized = normalizeLocaleTag(locale, { source: 'dom' })
  const { language, script } = parseBaseLocale(normalized.baseLocale)
  if (script) {
    return RTL_SCRIPTS.has(script) ? 'rtl' : 'ltr'
  }
  return RTL_LANGUAGES.has(language) ? 'rtl' : 'ltr'
}

export function resolveEffectiveDirection(dir: Direction, locale: string): ResolvedDirection | undefined {
  if (dir === 'ltr' || dir === 'rtl') {
    return dir
  }
  if (dir === 'auto') {
    return inferLocaleDirection(locale)
  }
  return undefined
}

function pushScriptAwareFallbacks(baseLocale: string, push: (tag: string) => void): void {
  const { language, script, region } = parseBaseLocale(baseLocale)

  if (language === 'en') {
    push('en')
    push('en-US')
    return
  }

  if (language === 'zh') {
    // Explicit script subtag takes precedence over region to prevent cross-script guessing.
    if (script === 'Hant') {
      push('zh-Hant')
      push('zh-TW')
      return
    }
    if (script === 'Hans') {
      push('zh-Hans')
      push('zh-CN')
      return
    }
    if (script) {
      if (region) {
        push(`${language}-${script}`)
      }
      return
    }
    if (region === 'HK' || region === 'MO') {
      push('zh-Hant')
      push('zh-TW')
      return
    }
    if (region === 'TW') {
      push('zh-Hant')
      return
    }
    if (region === 'SG') {
      push('zh-Hans')
      push('zh-CN')
      return
    }
    if (region === 'CN') {
      push('zh-Hans')
      return
    }
    push('zh-Hans')
    push('zh-CN')
    return
  }

  if (script && region) {
    push(`${language}-${script}`)
  } else if (!script && region) {
    push(language)
  }
}

export function buildLocaleFallbackChain(
  locale: string,
  options?: { readonly fallbackMap?: FallbackMap; readonly fallbackLocale?: string },
): readonly string[] {
  const result: string[] = []
  const seen = new Set<string>()

  const push = (tag: string) => {
    if (!seen.has(tag)) {
      seen.add(tag)
      result.push(tag)
    }
  }

  const normalizedPrimary = normalizeLocaleTag(locale, { source: 'dom' })
  const primary = normalizedPrimary.baseLocale
  push(primary)

  // Normalized lookup map for host-provided fallbackMap with cycle-safe BFS expansion.
  if (options?.fallbackMap) {
    const normalizedMap = new Map<string, readonly string[]>()
    for (const [rawKey, rawTargets] of Object.entries(options.fallbackMap)) {
      const keyRes = normalizeLocaleTag(rawKey, { source: 'dom' })
      if (!keyRes.valid) continue
      const targetList = Array.isArray(rawTargets) ? rawTargets : [rawTargets]
      const normalizedTargets: string[] = []
      for (const rawTarget of targetList) {
        const targetRes = normalizeLocaleTag(rawTarget, { source: 'dom' })
        if (targetRes.valid) {
          normalizedTargets.push(targetRes.baseLocale)
        }
      }
      if (normalizedTargets.length > 0) {
        normalizedMap.set(keyRes.baseLocale, normalizedTargets)
      }
    }

    const visitedMapKeys = new Set<string>([primary])
    const queue: string[] = [primary]
    while (queue.length > 0) {
      const current = queue.shift()!
      const mapped = normalizedMap.get(current)
      if (!mapped) continue
      for (const target of mapped) {
        push(target)
        if (!visitedMapKeys.has(target)) {
          visitedMapKeys.add(target)
          queue.push(target)
        }
      }
    }
  }

  // Script-aware safe built-in rules applied to primary locale (and any mapped targets).
  const snapshotBeforeBuiltin = [...result]
  for (const tag of snapshotBeforeBuiltin) {
    pushScriptAwareFallbacks(tag, push)
  }

  // Configured fallbackLocale
  if (options?.fallbackLocale) {
    const fbRes = normalizeLocaleTag(options.fallbackLocale, { source: 'dom' })
    if (fbRes.valid) {
      push(fbRes.baseLocale)
      pushScriptAwareFallbacks(fbRes.baseLocale, push)
    }
  }

  // Ultimate built-in default locale
  push(DEFAULT_LOCALE)

  return Object.freeze(result)
}
