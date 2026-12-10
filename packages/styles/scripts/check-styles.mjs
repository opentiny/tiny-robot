import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { detectTokenCycles, evaluateContrastContracts, resolveTokenValue } from './contrast.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkgDir = resolve(__dirname, '..')

export const REQUIRED_CORE_TOKENS = {
  root: [
    '--tr-z-index-base',
    '--tr-z-index-dropdown',
    '--tr-z-index-popover',
    '--tr-z-index-tooltip',
    '--tr-z-index-modal',
    '--tr-spacing-xs',
    '--tr-spacing-sm',
    '--tr-spacing-md',
    '--tr-spacing-lg',
    '--tr-radius-sm',
    '--tr-radius-md',
    '--tr-radius-lg',
    '--tr-radius-full',
    '--tr-font-size-xs',
    '--tr-font-size-sm',
    '--tr-font-size-md',
    '--tr-font-size-lg',
    '--tr-font-weight-regular',
    '--tr-font-weight-medium',
    '--tr-font-weight-semibold',
    '--tr-font-weight-bold',
  ],
  theme: [
    '--tr-color-primary',
    '--tr-color-primary-light',
    '--tr-color-success',
    '--tr-color-success-light',
    '--tr-color-error',
    '--tr-color-error-light',
    '--tr-color-warning',
    '--tr-color-warning-light',
    '--tr-color-info',
    '--tr-color-info-light',
    '--tr-text-primary',
    '--tr-text-secondary',
    '--tr-text-tertiary',
    '--tr-text-disabled',
    '--tr-text-highlight',
    '--tr-text-link',
    '--tr-icon-color-default',
    '--tr-icon-color-hover',
    '--tr-icon-color-active',
    '--tr-icon-color-disabled',
    '--tr-icon-color-link',
    '--tr-border-color-default',
    '--tr-border-color-hover',
    '--tr-border-color-active',
    '--tr-border-color-disabled',
    '--tr-page-bg-default',
    '--tr-container-bg-default',
    '--tr-container-bg-default-2',
    '--tr-container-bg-hover',
    '--tr-container-bg-active',
    '--tr-container-bg-disabled',
    '--tr-shadow-sm',
    '--tr-shadow-md',
  ],
}

export const CRITICAL_CONTRAST_CONTRACTS = [
  // WCAG 2.1 AA normal text (>= 4.5:1)
  { fg: '--tr-text-primary', bg: '--tr-container-bg-default', minRatio: 4.5 },
  { fg: '--tr-text-primary', bg: '--tr-page-bg-default', minRatio: 4.5 },
  { fg: '--tr-text-primary', bg: '--tr-container-bg-default-2', minRatio: 4.5 },
  { fg: '--tr-text-secondary', bg: '--tr-container-bg-default', minRatio: 4.5 },
  { fg: '--tr-text-secondary', bg: '--tr-page-bg-default', minRatio: 4.5 },
  { fg: '--tr-tooltip-color', bg: '--tr-tooltip-bg-color', minRatio: 4.5 },
  { fg: '--tr-dropdown-menu-item-color', bg: '--tr-dropdown-menu-bg-color', minRatio: 4.5 },
  { fg: '--tr-suggestion-text-color', bg: '--tr-suggestion-bg-color', minRatio: 4.5 },
  { fg: '--tr-suggestion-pill-button-color', bg: '--tr-suggestion-pill-button-bg-color', minRatio: 4.5 },
  { fg: '--tr-suggestion-popover-color', bg: '--tr-suggestion-popover-bg-color', minRatio: 4.5 },
  { fg: '--tr-anchor-item-color', bg: '--tr-anchor-bg', minRatio: 4.5 },
  { fg: '--tr-anchor-tooltip-color', bg: '--tr-anchor-tooltip-bg', minRatio: 4.5 },
  { fg: '--tr-sender-mention-text-primary', bg: '--tr-sender-mention-list-bg', minRatio: 4.5 },
  { fg: '--tr-sender-mention-text-secondary', bg: '--tr-sender-mention-list-bg', minRatio: 4.5 },
  { fg: '--tr-sender-template-select-text-primary', bg: '--tr-sender-template-select-dropdown-bg', minRatio: 4.5 },
  { fg: '--tr-sender-template-select-text-secondary', bg: '--tr-sender-template-select-dropdown-bg', minRatio: 4.5 },
  { fg: '--tr-attachments-title-color', bg: '--tr-attachments-card-bg', minRatio: 4.5 },
  { fg: '--tr-flow-layout-item-color', bg: '--tr-flow-layout-item-bg-color', minRatio: 4.5 },
  { fg: '--tr-flow-layout-dropdown-item-color', bg: '--tr-flow-layout-dropdown-bg-color', minRatio: 4.5 },
  { fg: '--tr-mcp-server-picker-header-button-text-color', bg: '--tr-mcp-server-picker-bg-default', minRatio: 4.5 },
  { fg: '--tr-mcp-server-picker-header-button-text-color', bg: '--tr-mcp-server-picker-card-bg-color', minRatio: 4.5 },

  // WCAG 2.1 AA large text / UI / secondary accent (>= 3.0:1).
  // Note: --tr-text-tertiary / --tr-attachments-meta-color (#808080: 3.95 light / 3.83 dark) and
  // --tr-color-primary / --tr-text-link (#1476ff: 4.15 light / 4.94 dark) are pre-existing design-system
  // tokens frozen prior to visual baseline capture; guarded at >= 3.0:1 here to block regression
  // without altering existing brand colors before designer sign-off.
  { fg: '--tr-text-tertiary', bg: '--tr-container-bg-default', minRatio: 3.0 },
  { fg: '--tr-attachments-meta-color', bg: '--tr-attachments-card-bg', minRatio: 3.0 },
  { fg: '--tr-text-link', bg: '--tr-container-bg-default', minRatio: 3.0 },
  { fg: '--tr-color-primary', bg: '--tr-container-bg-default', minRatio: 3.0 },
  { fg: '--tr-color-primary', bg: '--tr-color-primary-light', minRatio: 3.0 },
  { fg: '--tr-color-error', bg: '--tr-container-bg-default', minRatio: 3.0 },
]

function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

/**
 * Splits a CSS selector list by top-level commas only, preserving commas inside
 * functional pseudo-classes like `:is(input, button:disabled)` or attribute selectors.
 */
export function splitSelectorList(header) {
  const selectors = []
  let current = ''
  let parenDepth = 0
  let bracketDepth = 0
  let quote = ''

  for (let i = 0; i < header.length; i += 1) {
    const ch = header[i]
    if (quote) {
      current += ch
      if (ch === '\\' && i + 1 < header.length) {
        i += 1
        current += header[i]
      } else if (ch === quote) {
        quote = ''
      }
      continue
    }

    if (ch === '"' || ch === "'") {
      quote = ch
      current += ch
    } else if (ch === '(') {
      parenDepth += 1
      current += ch
    } else if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1)
      current += ch
    } else if (ch === '[') {
      bracketDepth += 1
      current += ch
    } else if (ch === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1)
      current += ch
    } else if (ch === ',' && parenDepth === 0 && bracketDepth === 0) {
      const trimmed = current.trim()
      if (trimmed) selectors.push(trimmed)
      current = ''
    } else {
      current += ch
    }
  }

  const tail = current.trim()
  if (tail) selectors.push(tail)
  return selectors
}

/**
 * Extracts top-level CSS rule headers and bodies (skipping @keyframes bodies).
 */
export function extractTopLevelRules(rawCss) {
  const css = stripComments(rawCss)
  const rules = []
  let i = 0
  const len = css.length

  while (i < len) {
    while (i < len && /\s/.test(css[i])) i += 1
    if (i >= len) break

    const start = i
    let headerQuote = ''
    while (i < len) {
      const ch = css[i]
      if (headerQuote) {
        if (ch === '\\' && i + 1 < len) {
          i += 2
          continue
        }
        if (ch === headerQuote) headerQuote = ''
        i += 1
        continue
      }
      if (ch === '"' || ch === "'") {
        headerQuote = ch
        i += 1
        continue
      }
      if (ch === '{' || ch === ';') break
      i += 1
    }
    if (i >= len) break

    const header = css.slice(start, i).trim()
    if (css[i] === ';') {
      i += 1
      continue
    }

    let depth = 1
    let bodyQuote = ''
    const bodyStart = i + 1
    i += 1
    while (i < len && depth > 0) {
      const ch = css[i]
      if (bodyQuote) {
        if (ch === '\\' && i + 1 < len) {
          i += 2
          continue
        }
        if (ch === bodyQuote) bodyQuote = ''
        i += 1
        continue
      }
      if (ch === '"' || ch === "'") {
        bodyQuote = ch
      } else if (ch === '{') {
        depth += 1
      } else if (ch === '}') {
        depth -= 1
      }
      i += 1
    }
    const body = css.slice(bodyStart, i - 1)
    rules.push({ header, body })
  }

  return rules
}

/**
 * Parses `prop: value` declarations from a CSS rule body, respecting quotes and parentheses.
 */
function parseDeclarations(body) {
  const declarations = []
  let current = ''
  let parenDepth = 0
  let quote = ''

  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i]
    if (quote) {
      current += ch
      if (ch === '\\' && i + 1 < body.length) {
        i += 1
        current += body[i]
      } else if (ch === quote) {
        quote = ''
      }
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      current += ch
    } else if (ch === '(') {
      parenDepth += 1
      current += ch
    } else if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1)
      current += ch
    } else if (ch === ';' && parenDepth === 0) {
      const trimmed = current.trim()
      if (trimmed) declarations.push(trimmed)
      current = ''
    } else {
      current += ch
    }
  }
  const tail = current.trim()
  if (tail) declarations.push(tail)

  return declarations
    .map((decl) => {
      const colonIdx = decl.indexOf(':')
      if (colonIdx === -1) return null
      return {
        prop: decl.slice(0, colonIdx).trim(),
        value: decl.slice(colonIdx + 1).trim(),
      }
    })
    .filter(Boolean)
}

function isGlobalThemeModeSelector(selector, mode) {
  const trimmed = selector.trim()
  if (mode) {
    return new RegExp(`^(?::root)?\\[data-tr-color-mode=['"]${mode}['"]\\]$`, 'i').test(trimmed)
  }
  return /^(?::root)?\[data-tr-color-mode=['"](?:light|dark)['"]\]$/i.test(trimmed)
}

function isRootTokenSelector(selector) {
  return /^(?::root(?:\[data-tr-[^\]]+\])*|\[data-tr-(?:theme|color-mode)(?:=['"][^'"]+['"])?\])$/i.test(
    selector.trim(),
  )
}

/**
 * Replaces top-level `(...)` groups with placeholders so outer scope checks
 * do not mistakenly treat `:is(.tr-list, button)` as globally scoped.
 */
function stripFunctionalArgs(selector) {
  let out = ''
  let depth = 0
  for (let i = 0; i < selector.length; i += 1) {
    const ch = selector[i]
    if (ch === '(') {
      depth += 1
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1)
    } else if (depth === 0) {
      out += ch
    }
  }
  return out
}

function hasComponentScopeMarker(selectorWithoutFnArgs) {
  return (
    selectorWithoutFnArgs.includes('.tr-') ||
    selectorWithoutFnArgs.includes("[class^='tr-']") ||
    selectorWithoutFnArgs.includes('[class^="tr-"]') ||
    selectorWithoutFnArgs.includes("[class*='tr-']") ||
    selectorWithoutFnArgs.includes('[class*="tr-"]') ||
    selectorWithoutFnArgs.includes('[data-tr-layout-mode') ||
    selectorWithoutFnArgs.includes('[data-tr-floating-overlay-host') ||
    selectorWithoutFnArgs.startsWith(':host') ||
    /(?:^|[\s>+~])tr-[a-z0-9-]+(?=$|[:.[\s>+~])/i.test(selectorWithoutFnArgs)
  )
}

/**
 * Splits a selector by top-level sibling combinators (`+` / `~`) while preserving
 * everything inside `(...)`, `[...]`, or quotes.
 */
function splitTopLevelBySiblingCombinator(selector) {
  const segments = []
  let current = ''
  let parenDepth = 0
  let bracketDepth = 0
  let quote = ''

  for (let i = 0; i < selector.length; i += 1) {
    const ch = selector[i]
    if (quote) {
      current += ch
      if (ch === '\\' && i + 1 < selector.length) {
        i += 1
        current += selector[i]
      } else if (ch === quote) {
        quote = ''
      }
      continue
    }

    if (ch === '"' || ch === "'") {
      quote = ch
      current += ch
    } else if (ch === '(') {
      parenDepth += 1
      current += ch
    } else if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1)
      current += ch
    } else if (ch === '[') {
      bracketDepth += 1
      current += ch
    } else if (ch === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1)
      current += ch
    } else if ((ch === '+' || ch === '~') && parenDepth === 0 && bracketDepth === 0) {
      const trimmed = current.trim()
      if (trimmed) segments.push(trimmed)
      current = ''
    } else {
      current += ch
    }
  }

  const tail = current.trim()
  if (tail) segments.push(tail)
  return segments
}

/**
 * Returns the portion of a selector segment before its last top-level descendant/child
 * combinator (` ` or `>` outside `(...)`, `[...]`, and quotes).
 */
function extractOuterAncestorPrefix(segment) {
  let parenDepth = 0
  let bracketDepth = 0
  let quote = ''
  let lastCombinatorIdx = -1

  for (let i = 0; i < segment.length; i += 1) {
    const ch = segment[i]
    if (quote) {
      if (ch === '\\' && i + 1 < segment.length) {
        i += 1
      } else if (ch === quote) {
        quote = ''
      }
      continue
    }

    if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === '(') {
      parenDepth += 1
    } else if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1)
    } else if (ch === '[') {
      bracketDepth += 1
    } else if (ch === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1)
    } else if (parenDepth === 0 && bracketDepth === 0 && (ch === '>' || /\s/.test(ch))) {
      let j = i + 1
      while (j < segment.length && /\s/.test(segment[j])) j += 1
      if (j < segment.length && segment[j] !== '>') {
        lastCombinatorIdx = i
      }
    }
  }

  return lastCombinatorIdx === -1 ? '' : segment.slice(0, lastCombinatorIdx).trim()
}

function isScopedSelector(selector) {
  const trimmed = selector.trim()
  if (!trimmed) return true

  if (isGlobalThemeModeSelector(trimmed)) return true

  const withoutLeadingTheme = trimmed.replace(/^(?::root)?\[data-tr-color-mode=['"][^'"]+['"]\]\s*/i, '').trim()
  if (!withoutLeadingTheme) return true

  const siblingSegments = splitTopLevelBySiblingCombinator(withoutLeadingTheme)
  if (siblingSegments.length > 1) {
    const lastSegment = siblingSegments[siblingSegments.length - 1]
    const ancestorPrefix = extractOuterAncestorPrefix(siblingSegments[0])
    const hasScopedOuterAncestor =
      Boolean(ancestorPrefix) && hasComponentScopeMarker(stripFunctionalArgs(ancestorPrefix))
    if (!hasScopedOuterAncestor && !isScopedSelector(lastSegment)) {
      return false
    }
  }

  if (hasComponentScopeMarker(stripFunctionalArgs(withoutLeadingTheme))) {
    return true
  }

  const fnMatch = /^:(?:is|where)\(([\s\S]+)\)$/.exec(withoutLeadingTheme)
  if (fnMatch) {
    const branches = splitSelectorList(fnMatch[1])
    return branches.length > 0 && branches.every((branch) => isScopedSelector(branch))
  }

  return false
}

function collectRuleViolations(rules, fileLabel, violations, options = {}) {
  const { componentName } = options
  const allowedComponentPrefix = componentName ? `--tr-${componentName}-` : null

  for (const { header, body } of rules) {
    if (header.startsWith('@keyframes') || header.startsWith('@-webkit-keyframes')) {
      continue
    }

    if (header.startsWith('@media') || header.startsWith('@supports') || header.startsWith('@layer')) {
      collectRuleViolations(extractTopLevelRules(body), fileLabel, violations, options)
      continue
    }

    const selectors = splitSelectorList(header)

    for (const selector of selectors) {
      if (isRootTokenSelector(selector) || isGlobalThemeModeSelector(selector)) {
        const allowColorScheme = selector.includes('data-tr-color-mode')
        const declarations = parseDeclarations(body)
        for (const { prop } of declarations) {
          if (!prop) continue
          if (prop.startsWith('--tr-')) {
            if (allowedComponentPrefix && !prop.startsWith(allowedComponentPrefix)) {
              violations.push(
                `${fileLabel}: component stylesheet ${selector} must only declare "${allowedComponentPrefix}*" tokens, found "${prop}"`,
              )
            }
            continue
          }
          if (allowColorScheme && prop === 'color-scheme') continue
          violations.push(`${fileLabel}: ${selector} must only declare --tr-* custom properties, found "${prop}"`)
        }
        continue
      }

      if (!isScopedSelector(selector)) {
        violations.push(`${fileLabel}: unscoped global selector "${selector}" risks polluting host apps`)
      }

      if (/(?:^|[\s>+~])tr-[a-z0-9-]+\s*>|>\s*tr-[a-z0-9-]+/i.test(selector)) {
        violations.push(
          `${fileLabel}: direct-child combinator across Angular custom host selector "${selector}" is fragile; avoid ">" across tr-* host boundaries`,
        )
      }
    }
  }
}

/**
 * Extracts all `var(--tr-xxx[, fallback])` usages from a CSS string and validates
 * that every un-fallback'd `--tr-*` reference exists in `knownTokens`.
 */
export function validateTokenReferences(rawCss, knownTokens, fileLabel = 'styles.css') {
  const css = stripComments(rawCss)
  const violations = []
  const localDeclared = new Set(knownTokens)

  // Collect any locally declared `--tr-*` tokens inside this stylesheet as well.
  for (const match of css.matchAll(/(--tr-[a-z0-9-]+)\s*:/gi)) {
    localDeclared.add(match[1])
  }

  let idx = 0
  while (idx < css.length) {
    const start = css.indexOf('var(', idx)
    if (start === -1) break

    let depth = 0
    let end = start + 3
    let commaIdx = -1
    for (let i = start + 3; i < css.length; i += 1) {
      const ch = css[i]
      if (ch === '(') {
        depth += 1
      } else if (ch === ')') {
        depth -= 1
        if (depth === 0) {
          end = i
          break
        }
      } else if (ch === ',' && depth === 1 && commaIdx === -1) {
        commaIdx = i
      }
    }

    const tokenName = (commaIdx === -1 ? css.slice(start + 4, end) : css.slice(start + 4, commaIdx)).trim()
    const hasFallback = commaIdx !== -1 && css.slice(commaIdx + 1, end).trim().length > 0

    if (tokenName.startsWith('--tr-') && !hasFallback && !localDeclared.has(tokenName)) {
      violations.push(`${fileLabel}: dangling token reference "var(${tokenName})" is not declared`)
    }

    idx = start + 4
  }

  return violations
}

/**
 * Parses `root`, `light`, and `dark` token maps from `tokens.css`.
 */
export function extractTokenMaps(tokensCss) {
  const rules = extractTopLevelRules(tokensCss)
  const rootTokens = new Map()
  const defaultTokens = new Map()
  const lightTokens = new Map()
  const darkTokens = new Map()
  let hasRootBlock = false
  let hasLightBlock = false
  let hasDarkBlock = false

  for (const { header, body } of rules) {
    const selectors = splitSelectorList(header)
    const isRoot = selectors.some((s) => s === ':root')
    const isLight = selectors.some((s) => isGlobalThemeModeSelector(s, 'light'))
    const isDark = selectors.some((s) => isGlobalThemeModeSelector(s, 'dark'))

    if (isRoot) hasRootBlock = true
    if (isLight) hasLightBlock = true
    if (isDark) hasDarkBlock = true

    const decls = parseDeclarations(body)
    for (const { prop, value } of decls) {
      if (!prop.startsWith('--tr-')) continue
      if (isLight) {
        lightTokens.set(prop, value)
      }
      if (isDark) {
        darkTokens.set(prop, value)
      }
      if (isRoot) defaultTokens.set(prop, value)
      if (isRoot && !isLight && !isDark) {
        rootTokens.set(prop, value)
      }
    }
  }

  return { rootTokens, defaultTokens, lightTokens, darkTokens, hasRootBlock, hasLightBlock, hasDarkBlock }
}

export function validateTokensCss(tokensCss, fileLabel = 'dist/tokens.css', options = {}) {
  const { requiredTokens = null, contrastContracts = null } = options
  const violations = []
  const rules = extractTopLevelRules(tokensCss)
  collectRuleViolations(rules, fileLabel, violations)

  const { rootTokens, defaultTokens, lightTokens, darkTokens, hasRootBlock, hasLightBlock, hasDarkBlock } =
    extractTokenMaps(tokensCss)

  const lightColorTokens = [...lightTokens.keys()].filter((k) => k.startsWith('--tr-color-'))
  const darkColorTokens = [...darkTokens.keys()].filter((k) => k.startsWith('--tr-color-'))

  if (!hasRootBlock) violations.push(`${fileLabel}: missing :root token block`)
  if (!hasLightBlock) violations.push(`${fileLabel}: missing [data-tr-color-mode='light'] block`)
  if (!hasDarkBlock) violations.push(`${fileLabel}: missing [data-tr-color-mode='dark'] block`)
  if (hasLightBlock && lightColorTokens.length === 0) {
    violations.push(`${fileLabel}: light mode block declares zero --tr-color-* tokens`)
  }
  if (hasDarkBlock && darkColorTokens.length === 0) {
    violations.push(`${fileLabel}: dark mode block declares zero --tr-color-* tokens`)
  }

  // Full bidirectional parity across ALL light/dark theme tokens (not only --tr-color-*).
  for (const token of lightTokens.keys()) {
    if (!darkTokens.has(token)) {
      violations.push(`${fileLabel}: theme token "${token}" is declared in light mode but missing in dark mode`)
    }
  }
  for (const token of darkTokens.keys()) {
    if (!lightTokens.has(token)) {
      violations.push(`${fileLabel}: theme token "${token}" is declared in dark mode but missing in light mode`)
    }
  }

  // Empty values & cyclic/dangling var() reference checks across all modes (including calc() and fallbacks).
  for (const [modeLabel, map] of [
    ['root', defaultTokens],
    ['light', lightTokens],
    ['dark', darkTokens],
  ]) {
    const modeViolations = detectTokenCycles(map, rootTokens, modeLabel, fileLabel)
    violations.push(...modeViolations)
    for (const [token, value] of map.entries()) {
      if (!value.trim()) {
        violations.push(`${fileLabel} [${modeLabel}]: token "${token}" has an empty value`)
        continue
      }
      const res = resolveTokenValue(token, map, rootTokens)
      if (res.error && !res.error.startsWith('cyclic reference')) {
        violations.push(`${fileLabel} [${modeLabel}]: token "${token}" resolution failed (${res.error})`)
      }
    }
  }

  const allDeclared = new Set([...rootTokens.keys(), ...lightTokens.keys(), ...darkTokens.keys()])
  violations.push(...validateTokenReferences(tokensCss, allDeclared, fileLabel))

  if (requiredTokens) {
    for (const token of requiredTokens.root ?? []) {
      if (!rootTokens.has(token)) {
        violations.push(`${fileLabel}: missing required :root token "${token}"`)
      }
    }
    for (const token of requiredTokens.theme ?? []) {
      if (!lightTokens.has(token)) {
        violations.push(`${fileLabel}: missing required light theme token "${token}"`)
      }
      if (!darkTokens.has(token)) {
        violations.push(`${fileLabel}: missing required dark theme token "${token}"`)
      }
    }
  }

  if (contrastContracts && contrastContracts.length > 0) {
    violations.push(...evaluateContrastContracts(lightTokens, rootTokens, contrastContracts, 'light', fileLabel))
    violations.push(...evaluateContrastContracts(darkTokens, rootTokens, contrastContracts, 'dark', fileLabel))
  }

  return violations
}

export function validateBuiltStylesCss(css, fileLabel, options = {}) {
  const violations = []
  if (!css.trim()) {
    violations.push(`${fileLabel}: built CSS output is empty`)
    return violations
  }
  const rules = extractTopLevelRules(css)
  collectRuleViolations(rules, fileLabel, violations, options)

  // Detect cyclic custom-property definitions grouped by (conditionPath, selector),
  // preserving unconditional vs conditional (:root and selector) scopes separately so:
  // - Split blocks of the same selector merge into one dependency graph.
  // - An unconditional :root cycle overridden inside @media is still caught.
  // - Later sibling selectors cannot mask an earlier selector's cycle.
  // - Mutually exclusive selectors do not trigger false-positive cross-rule cycles.
  const unconditionalRootTokens = new Map()
  const conditionalRootTokens = new Map() // condPath -> Map<prop, value>
  const unconditionalSelectorTokens = new Map() // selector -> Map<prop, value>
  const conditionalSelectorTokens = new Map() // condPath -> Map<selector, Map<prop, value>>
  const condParents = new Map() // condPath -> parentCondPath ('' for top-level conditional)

  const mergeIntoMap = (target, decls) => {
    for (const { prop, value } of decls) {
      target.set(prop, value)
    }
  }

  const getCondChain = (condPath) => {
    const chain = []
    let cursor = condPath
    while (cursor) {
      chain.push(cursor)
      cursor = condParents.get(cursor) ?? ''
    }
    return chain.reverse()
  }

  const formatCondPath = (condPath) => condPath.split('\0').join(' > ')

  const collectScopedTokens = (ruleList, condPath = '') => {
    for (const { header, body } of ruleList) {
      if (header.startsWith('@keyframes') || header.startsWith('@-webkit-keyframes')) continue
      if (header.startsWith('@layer')) {
        // @layer always participates in the cascade unconditionally; keep the current condPath.
        collectScopedTokens(extractTopLevelRules(body), condPath)
        continue
      }
      if (header.startsWith('@media') || header.startsWith('@supports')) {
        const normalizedCond = header.replace(/\s+/g, ' ').trim()
        const nextCondPath = condPath ? `${condPath}\0${normalizedCond}` : normalizedCond
        if (!condParents.has(nextCondPath)) {
          condParents.set(nextCondPath, condPath)
        }
        collectScopedTokens(extractTopLevelRules(body), nextCondPath)
        continue
      }

      const customDecls = parseDeclarations(body).filter(({ prop }) => prop.startsWith('--tr-'))
      if (customDecls.length === 0) continue

      const selectors = splitSelectorList(header)
      for (const rawSelector of selectors) {
        const selector = rawSelector.replace(/\s+/g, ' ').trim()
        if (isGlobalThemeModeSelector(selector)) continue

        if (selector === ':root') {
          if (!condPath) {
            mergeIntoMap(unconditionalRootTokens, customDecls)
          } else {
            let condRoot = conditionalRootTokens.get(condPath)
            if (!condRoot) {
              condRoot = new Map()
              conditionalRootTokens.set(condPath, condRoot)
            }
            mergeIntoMap(condRoot, customDecls)
          }
          continue
        }

        if (!condPath) {
          let selMap = unconditionalSelectorTokens.get(selector)
          if (!selMap) {
            selMap = new Map()
            unconditionalSelectorTokens.set(selector, selMap)
          }
          mergeIntoMap(selMap, customDecls)
        } else {
          let bySel = conditionalSelectorTokens.get(condPath)
          if (!bySel) {
            bySel = new Map()
            conditionalSelectorTokens.set(condPath, bySel)
          }
          let selMap = bySel.get(selector)
          if (!selMap) {
            selMap = new Map()
            bySel.set(selector, selMap)
          }
          mergeIntoMap(selMap, customDecls)
        }
      }
    }
  }

  collectScopedTokens(rules)

  // 1. Check unconditional :root and unconditional per-selector scopes.
  // Per CSS Custom Properties Level 1, descendants inherit computed values from :root, so
  // non-:root selectors only cycle within declarations targeting the same element.
  if (unconditionalRootTokens.size > 0) {
    violations.push(...detectTokenCycles(unconditionalRootTokens, new Map(), ':root', fileLabel))
  }
  for (const [selector, tokens] of unconditionalSelectorTokens.entries()) {
    violations.push(...detectTokenCycles(tokens, new Map(), selector, fileLabel))
  }

  // 2. Check each conditional scope (@media/@supports) merged over its unconditional base
  //    and all enclosing conditional ancestors (outermost -> innermost).
  const allCondPaths = new Set([...conditionalRootTokens.keys(), ...conditionalSelectorTokens.keys()])
  for (const condPath of allCondPaths) {
    const chain = getCondChain(condPath)
    const displayCondPath = formatCondPath(condPath)

    if (conditionalRootTokens.has(condPath)) {
      const effectiveRoot = new Map(unconditionalRootTokens)
      for (const step of chain) {
        const stepRoot = conditionalRootTokens.get(step)
        if (!stepRoot) continue
        for (const [k, v] of stepRoot.entries()) effectiveRoot.set(k, v)
      }
      violations.push(...detectTokenCycles(effectiveRoot, new Map(), `${displayCondPath} :root`, fileLabel))
    }

    const condSelectors = conditionalSelectorTokens.get(condPath)
    if (condSelectors) {
      for (const selector of condSelectors.keys()) {
        const mergedSelectorTokens = new Map(unconditionalSelectorTokens.get(selector) ?? [])
        for (const step of chain) {
          const stepTokens = conditionalSelectorTokens.get(step)?.get(selector)
          if (!stepTokens) continue
          for (const [k, v] of stepTokens.entries()) mergedSelectorTokens.set(k, v)
        }
        violations.push(
          ...detectTokenCycles(mergedSelectorTokens, new Map(), `${displayCondPath} ${selector}`, fileLabel),
        )
      }
    }
  }

  if (options.knownTokens) {
    violations.push(...validateTokenReferences(css, options.knownTokens, fileLabel))
  }
  return violations
}

export function runStylesCheck(targetPkgDir = pkgDir) {
  const distDir = resolve(targetPkgDir, 'dist')
  const srcComponentsDir = resolve(targetPkgDir, 'src/components')
  const pkgJson = JSON.parse(readFileSync(resolve(targetPkgDir, 'package.json'), 'utf8'))
  const violations = []

  const tokensPath = resolve(distDir, 'tokens.css')
  const indexPath = resolve(distDir, 'index.css')
  const knownTokens = new Set()

  if (!existsSync(tokensPath)) {
    violations.push('dist/tokens.css is missing (run pnpm -F @opentiny/tiny-robot-styles build first)')
  } else {
    const tokensCss = readFileSync(tokensPath, 'utf8')
    violations.push(
      ...validateTokensCss(tokensCss, 'dist/tokens.css', {
        requiredTokens: REQUIRED_CORE_TOKENS,
        contrastContracts: CRITICAL_CONTRAST_CONTRACTS,
      }),
    )
    const { rootTokens, lightTokens, darkTokens } = extractTokenMaps(tokensCss)
    for (const token of [...rootTokens.keys(), ...lightTokens.keys(), ...darkTokens.keys()]) {
      knownTokens.add(token)
    }
  }

  if (!existsSync(indexPath)) {
    violations.push('dist/index.css is missing (run pnpm -F @opentiny/tiny-robot-styles build first)')
  } else {
    violations.push(
      ...validateBuiltStylesCss(readFileSync(indexPath, 'utf8'), 'dist/index.css', {
        knownTokens: knownTokens.size > 0 ? knownTokens : undefined,
      }),
    )
  }

  if (existsSync(srcComponentsDir)) {
    const componentFiles = readdirSync(srcComponentsDir)
      .filter((f) => f.endsWith('.less'))
      .sort()
    for (const file of componentFiles) {
      const name = basename(file, '.less')
      const cssFile = resolve(distDir, `${name}.css`)
      const exportKey = `./${name}.css`
      if (!existsSync(cssFile)) {
        violations.push(`src/components/${file}: missing compiled dist/${name}.css`)
      } else {
        violations.push(
          ...validateBuiltStylesCss(readFileSync(cssFile, 'utf8'), `dist/${name}.css`, {
            componentName: name,
            knownTokens: knownTokens.size > 0 ? knownTokens : undefined,
          }),
        )
      }
      if (pkgJson.exports?.[exportKey] !== `./dist/${name}.css`) {
        violations.push(
          `package.json: missing or mismatched export "${exportKey}": "./dist/${name}.css" for src/components/${file}`,
        )
      }
    }
  }

  return violations
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const targetDir = process.argv[2] ? resolve(process.argv[2]) : pkgDir
  const violations = runStylesCheck(targetDir)
  if (violations.length > 0) {
    console.error('[tiny-robot-styles] CSS contract check failed:')
    for (const v of violations) {
      console.error(`  - ${v}`)
    }
    process.exit(1)
  }
  console.log('[tiny-robot-styles] CSS token completeness, scoping, contrast, and export checks PASSED!')
}
