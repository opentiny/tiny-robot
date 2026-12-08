import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkgDir = resolve(__dirname, '..')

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
 * everything inside `(...)`, `[...]`, or quotes. A sibling combinator targets an
 * element outside the preceding compound selector's subtree, so the segment after
 * the last sibling combinator must still carry a component scope marker unless
 * the entire sibling expression is nested inside a scoped ancestor.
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
 * combinator (` ` or `>` outside `(...)`, `[...]`, and quotes), or `''` if the segment
 * is a single compound selector (e.g. `.tr-list[data-label="hello world"]`).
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
      // Only treat whitespace/> as a combinator when followed by a non-whitespace token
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

  // Standalone `[data-tr-color-mode='light'|'dark']` token blocks are allowed
  if (isGlobalThemeModeSelector(trimmed)) return true

  // Strip a leading global theme attribute prefix so `[data-tr-color-mode="dark"] button`
  // must still have a real component scope in the remainder.
  const withoutLeadingTheme = trimmed.replace(/^(?::root)?\[data-tr-color-mode=['"][^'"]+['"]\]\s*/i, '').trim()
  if (!withoutLeadingTheme) return true

  // If the selector contains top-level sibling combinators (`+` / `~`), the final
  // sibling target (e.g. `button` in `.tr-list + button`) is NOT a descendant of the
  // left-hand component unless the left-hand side already has an outer scoped ancestor
  // (e.g. `.tr-parent .tr-a + button` is still inside `.tr-parent`). Check that either
  // the last sibling segment is itself scoped, or a preceding segment has a descendant/child
  // ancestor scope before the sibling pair.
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

  // If the outer selector (outside functional pseudo-class arguments) carries a component
  // root scope (e.g. `.tr-list :is(input, button:disabled)` or `tr-welcome`), every match is scoped.
  if (hasComponentScopeMarker(stripFunctionalArgs(withoutLeadingTheme))) {
    return true
  }

  // Otherwise, if the selector is a top-level `:is(...)` / `:where(...)` wrapper, every
  // branch inside it must itself be component-scoped.
  const fnMatch = /^:(?:is|where)\(([\s\S]+)\)$/.exec(withoutLeadingTheme)
  if (fnMatch) {
    const branches = splitSelectorList(fnMatch[1])
    return branches.length > 0 && branches.every((branch) => isScopedSelector(branch))
  }

  return false
}

function collectRuleViolations(rules, fileLabel, violations) {
  for (const { header, body } of rules) {
    if (header.startsWith('@keyframes') || header.startsWith('@-webkit-keyframes')) {
      continue
    }

    if (header.startsWith('@media') || header.startsWith('@supports') || header.startsWith('@layer')) {
      collectRuleViolations(extractTopLevelRules(body), fileLabel, violations)
      continue
    }

    const selectors = splitSelectorList(header)

    for (const selector of selectors) {
      if (isRootTokenSelector(selector) || isGlobalThemeModeSelector(selector)) {
        const allowColorScheme = selector.includes('data-tr-color-mode')
        const declarations = body
          .split(';')
          .map((d) => d.trim())
          .filter(Boolean)
        for (const decl of declarations) {
          const prop = decl.split(':')[0]?.trim()
          if (!prop) continue
          if (prop.startsWith('--tr-')) continue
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

export function validateTokensCss(tokensCss, fileLabel = 'dist/tokens.css') {
  const violations = []
  const rules = extractTopLevelRules(tokensCss)
  collectRuleViolations(rules, fileLabel, violations)

  const lightColorTokens = new Set()
  const darkColorTokens = new Set()
  let hasRootBlock = false
  let hasLightBlock = false
  let hasDarkBlock = false

  for (const { header, body } of rules) {
    const selectors = splitSelectorList(header)
    if (selectors.some((s) => s === ':root')) hasRootBlock = true
    if (selectors.some((s) => isGlobalThemeModeSelector(s, 'light'))) {
      hasLightBlock = true
      for (const match of body.matchAll(/(--tr-color-[a-z0-9-]+)\s*:/gi)) {
        lightColorTokens.add(match[1])
      }
    }
    if (selectors.some((s) => isGlobalThemeModeSelector(s, 'dark'))) {
      hasDarkBlock = true
      for (const match of body.matchAll(/(--tr-color-[a-z0-9-]+)\s*:/gi)) {
        darkColorTokens.add(match[1])
      }
    }
  }

  if (!hasRootBlock) violations.push(`${fileLabel}: missing :root token block`)
  if (!hasLightBlock) violations.push(`${fileLabel}: missing [data-tr-color-mode='light'] block`)
  if (!hasDarkBlock) violations.push(`${fileLabel}: missing [data-tr-color-mode='dark'] block`)
  if (hasLightBlock && lightColorTokens.size === 0) {
    violations.push(`${fileLabel}: light mode block declares zero --tr-color-* tokens`)
  }
  if (hasDarkBlock && darkColorTokens.size === 0) {
    violations.push(`${fileLabel}: dark mode block declares zero --tr-color-* tokens`)
  }

  for (const token of lightColorTokens) {
    if (!darkColorTokens.has(token)) {
      violations.push(`${fileLabel}: color token "${token}" is declared in light mode but missing in dark mode`)
    }
  }
  for (const token of darkColorTokens) {
    if (!lightColorTokens.has(token)) {
      violations.push(`${fileLabel}: color token "${token}" is declared in dark mode but missing in light mode`)
    }
  }

  return violations
}

export function validateBuiltStylesCss(css, fileLabel) {
  const violations = []
  if (!css.trim()) {
    violations.push(`${fileLabel}: built CSS output is empty`)
    return violations
  }
  collectRuleViolations(extractTopLevelRules(css), fileLabel, violations)
  return violations
}

export function runStylesCheck(targetPkgDir = pkgDir) {
  const distDir = resolve(targetPkgDir, 'dist')
  const srcComponentsDir = resolve(targetPkgDir, 'src/components')
  const pkgJson = JSON.parse(readFileSync(resolve(targetPkgDir, 'package.json'), 'utf8'))
  const violations = []

  const tokensPath = resolve(distDir, 'tokens.css')
  const indexPath = resolve(distDir, 'index.css')

  if (!existsSync(tokensPath)) {
    violations.push('dist/tokens.css is missing (run pnpm -F @opentiny/tiny-robot-styles build first)')
  } else {
    violations.push(...validateTokensCss(readFileSync(tokensPath, 'utf8'), 'dist/tokens.css'))
  }

  if (!existsSync(indexPath)) {
    violations.push('dist/index.css is missing (run pnpm -F @opentiny/tiny-robot-styles build first)')
  } else {
    violations.push(...validateBuiltStylesCss(readFileSync(indexPath, 'utf8'), 'dist/index.css'))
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
        violations.push(...validateBuiltStylesCss(readFileSync(cssFile, 'utf8'), `dist/${name}.css`))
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
  const violations = runStylesCheck()
  if (violations.length > 0) {
    console.error('[tiny-robot-styles] CSS contract check failed:')
    for (const v of violations) {
      console.error(`  - ${v}`)
    }
    process.exit(1)
  }
  console.log('[tiny-robot-styles] CSS token parity, scoping, and export checks PASSED!')
}
