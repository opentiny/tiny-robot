/**
 * Zero-dependency CSS color parsing, custom property resolution, alpha compositing,
 * and WCAG 2.1 contrast ratio evaluation for `@opentiny/tiny-robot-styles`.
 */

const NAMED_COLORS = new Map([
  ['transparent', [0, 0, 0, 0]],
  ['black', [0, 0, 0, 1]],
  ['white', [255, 255, 255, 1]],
])

/**
 * Parses hex (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`), `rgb(...)`, `rgba(...)`,
 * and basic named colors into an `[r, g, b, a]` tuple (RGB in 0..255, alpha in 0..1).
 * Returns `null` if the value is not a concrete CSS color.
 */
export function parseCssColor(raw) {
  if (typeof raw !== 'string') return null
  const value = raw.trim().toLowerCase()
  if (!value) return null

  if (NAMED_COLORS.has(value)) {
    return [...NAMED_COLORS.get(value)]
  }

  if (value.startsWith('#')) {
    const hex = value.slice(1)
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16)
      const g = parseInt(hex[1] + hex[1], 16)
      const b = parseInt(hex[2] + hex[2], 16)
      const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1
      if ([r, g, b, a].some(Number.isNaN)) return null
      return [r, g, b, a]
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16)
      const g = parseInt(hex.slice(2, 4), 16)
      const b = parseInt(hex.slice(4, 6), 16)
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1
      if ([r, g, b, a].some(Number.isNaN)) return null
      return [r, g, b, a]
    }
    return null
  }

  // Legacy comma syntax: rgb(r, g, b) / rgba(r, g, b, a)
  const commaMatch =
    /^rgba?\(\s*([+-]?\d*\.?\d+%?)\s*,\s*([+-]?\d*\.?\d+%?)\s*,\s*([+-]?\d*\.?\d+%?)(?:\s*,\s*([+-]?\d*\.?\d+%?))?\s*\)$/.exec(
      value,
    )
  if (commaMatch) {
    return parseRgbChannels(commaMatch[1], commaMatch[2], commaMatch[3], commaMatch[4])
  }

  // Modern CSS Color 4 space syntax: rgb(r g b / a)
  const spaceMatch =
    /^rgba?\(\s*([+-]?\d*\.?\d+%?)\s+([+-]?\d*\.?\d+%?)\s+([+-]?\d*\.?\d+%?)(?:\s*\/\s*([+-]?\d*\.?\d+%?))?\s*\)$/.exec(
      value,
    )
  if (spaceMatch) {
    return parseRgbChannels(spaceMatch[1], spaceMatch[2], spaceMatch[3], spaceMatch[4])
  }

  return null
}

function parseChannel(token) {
  const num = parseFloat(token)
  if (Number.isNaN(num)) return NaN
  const scaled = token.endsWith('%') ? (num / 100) * 255 : num
  return Math.max(0, Math.min(255, scaled))
}

function parseAlpha(token) {
  if (token === undefined) return 1
  const num = parseFloat(token)
  if (Number.isNaN(num)) return NaN
  const scaled = token.endsWith('%') ? num / 100 : num
  return Math.max(0, Math.min(1, scaled))
}

function parseRgbChannels(rToken, gToken, bToken, aToken) {
  const r = parseChannel(rToken)
  const g = parseChannel(gToken)
  const b = parseChannel(bToken)
  const a = parseAlpha(aToken)
  if ([r, g, b, a].some(Number.isNaN)) return null
  return [r, g, b, a]
}

/**
 * Splits `var(--name, fallback)` into `{ name, fallback }` respecting nested parentheses.
 */
export function parseSingleVarExpression(raw) {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('var(') || !trimmed.endsWith(')')) return null

  let depth = 0
  let commaIdx = -1
  for (let i = 4; i < trimmed.length - 1; i += 1) {
    const ch = trimmed[i]
    if (ch === '(') {
      depth += 1
    } else if (ch === ')') {
      depth -= 1
      if (depth < 0) return null
    } else if (ch === ',' && depth === 0 && commaIdx === -1) {
      commaIdx = i
    }
  }
  if (depth !== 0) return null

  const inner = trimmed.slice(4, -1)
  const name = (commaIdx === -1 ? inner : trimmed.slice(4, commaIdx)).trim()
  if (!/^--[a-z0-9-]+$/i.test(name)) return null

  const fallback = commaIdx === -1 ? undefined : trimmed.slice(commaIdx + 1, -1).trim()
  return { name, fallback }
}

/**
 * Extracts all CSS custom property names referenced via `var(--name[, fallback])`
 * anywhere inside a CSS value string, including inside functions like `calc(...)`
 * and nested fallback arguments.
 */
export function extractVarReferences(rawValue) {
  const refs = []
  if (typeof rawValue !== 'string' || !rawValue.includes('var(')) return refs

  let idx = 0
  while (idx < rawValue.length) {
    const start = rawValue.indexOf('var(', idx)
    if (start === -1) break

    let depth = 0
    let end = rawValue.length
    let commaIdx = -1
    for (let i = start + 3; i < rawValue.length; i += 1) {
      const ch = rawValue[i]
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

    const tokenName = (commaIdx === -1 ? rawValue.slice(start + 4, end) : rawValue.slice(start + 4, commaIdx)).trim()
    if (/^--[a-z0-9-]+$/i.test(tokenName)) {
      refs.push(tokenName)
    }

    idx = start + 4
  }

  return refs
}

/**
 * Detects cyclic custom-property dependencies across `tokenMap` (with optional `fallbackMap`)
 * by following all `var(--*)` references in each declaration, including function arguments and fallbacks.
 */
export function detectTokenCycles(tokenMap, fallbackMap = new Map(), scopeLabel = 'styles', fileLabel = 'styles.css') {
  const violations = []
  const visited = new Set()
  const reportedCycles = new Set()

  const getValue = (name) => (tokenMap.has(name) ? tokenMap.get(name) : fallbackMap.get(name))

  function dfs(token, stack) {
    const cycleStart = stack.indexOf(token)
    if (cycleStart !== -1) {
      const cycle = [...stack.slice(cycleStart), token]
      const canonical = [...cycle.slice(0, -1)].sort().join('|')
      if (!reportedCycles.has(canonical)) {
        reportedCycles.add(canonical)
        violations.push(`${fileLabel} [${scopeLabel}]: cyclic token reference detected: ${cycle.join(' -> ')}`)
      }
      return
    }
    if (visited.has(token)) return

    const raw = getValue(token)
    if (raw === undefined) return

    stack.push(token)
    for (const dep of extractVarReferences(raw)) {
      dfs(dep, stack)
    }
    stack.pop()
    visited.add(token)
  }

  for (const token of tokenMap.keys()) {
    dfs(token, [])
  }

  return violations
}

/**
 * Resolves a CSS custom property value by recursively expanding `var(--token)` references.
 * Returns `{ value, error }`.
 */
export function resolveTokenValue(tokenName, tokenMap, fallbackMap = new Map(), trail = new Set()) {
  if (trail.has(tokenName)) {
    return { value: null, error: `cyclic reference detected: ${[...trail, tokenName].join(' -> ')}` }
  }

  const raw = tokenMap.has(tokenName) ? tokenMap.get(tokenName) : fallbackMap.get(tokenName)
  if (raw === undefined) {
    return { value: null, error: `token "${tokenName}" is not declared` }
  }

  const nextTrail = new Set(trail)
  nextTrail.add(tokenName)
  return resolveCssValue(raw, tokenMap, fallbackMap, nextTrail)
}

function resolveCssValue(raw, tokenMap, fallbackMap, trail) {
  const parsed = parseSingleVarExpression(raw)
  if (!parsed) {
    return { value: raw.trim(), error: null }
  }

  const resolved = resolveTokenValue(parsed.name, tokenMap, fallbackMap, trail)
  if (!resolved.error) return resolved

  if (parsed.fallback !== undefined && !resolved.error.startsWith('cyclic reference')) {
    return resolveCssValue(parsed.fallback, tokenMap, fallbackMap, trail)
  }

  return resolved
}

/**
 * Alpha-composites `fg` over an opaque `bg` color (Porter-Duff source-over).
 */
export function compositeOver(fg, bg) {
  const alpha = fg[3]
  const inv = 1 - alpha
  const outAlpha = alpha + bg[3] * inv
  if (outAlpha === 0) return [0, 0, 0, 0]
  return [
    (fg[0] * alpha + bg[0] * bg[3] * inv) / outAlpha,
    (fg[1] * alpha + bg[1] * bg[3] * inv) / outAlpha,
    (fg[2] * alpha + bg[2] * bg[3] * inv) / outAlpha,
    outAlpha,
  ]
}

/**
 * Computes WCAG 2.1 relative luminance for an sRGB `[r, g, b]` color.
 */
export function relativeLuminance([r, g, b]) {
  const linearize = (channel) => {
    const srgb = channel / 255
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b)
}

/**
 * Computes the WCAG 2.1 contrast ratio between two opaque colors (1.0 .. 21.0).
 */
export function computeContrastRatio(fg, bg) {
  const l1 = relativeLuminance(fg)
  const l2 = relativeLuminance(bg)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

/**
 * Evaluates a list of foreground/background token contrast contracts against a single theme mode.
 */
export function evaluateContrastContracts(modeTokens, rootTokens, contracts, modeLabel, fileLabel) {
  const violations = []
  const baseBgResolved = resolveTokenValue('--tr-container-bg-default', modeTokens, rootTokens)
  const baseBgColor = baseBgResolved.value ? parseCssColor(baseBgResolved.value) : null

  for (const contract of contracts) {
    const { fg, bg, minRatio, base = '--tr-container-bg-default' } = contract

    const fgRes = resolveTokenValue(fg, modeTokens, rootTokens)
    if (fgRes.error) {
      violations.push(`${fileLabel} [${modeLabel}]: contrast check failed for ${fg} on ${bg}: ${fgRes.error}`)
      continue
    }

    const bgRes = resolveTokenValue(bg, modeTokens, rootTokens)
    if (bgRes.error) {
      violations.push(`${fileLabel} [${modeLabel}]: contrast check failed for ${fg} on ${bg}: ${bgRes.error}`)
      continue
    }

    const fgColor = parseCssColor(fgRes.value)
    const bgColor = parseCssColor(bgRes.value)
    if (!fgColor) {
      violations.push(
        `${fileLabel} [${modeLabel}]: contrast check cannot parse foreground token ${fg}="${fgRes.value}"`,
      )
      continue
    }
    if (!bgColor) {
      violations.push(
        `${fileLabel} [${modeLabel}]: contrast check cannot parse background token ${bg}="${bgRes.value}"`,
      )
      continue
    }

    let surfaceColor = bgColor
    if (surfaceColor[3] < 1) {
      const surfaceBaseRes = resolveTokenValue(base, modeTokens, rootTokens)
      const surfaceBaseColor = surfaceBaseRes.value ? parseCssColor(surfaceBaseRes.value) : baseBgColor
      if (!surfaceBaseColor || surfaceBaseColor[3] < 1) {
        violations.push(
          `${fileLabel} [${modeLabel}]: semi-transparent background ${bg}="${bgRes.value}" lacks opaque base ${base}`,
        )
        continue
      }
      surfaceColor = compositeOver(surfaceColor, surfaceBaseColor)
    }

    const effectiveFg = fgColor[3] < 1 ? compositeOver(fgColor, surfaceColor) : fgColor
    const ratio = computeContrastRatio(effectiveFg, surfaceColor)
    if (ratio < minRatio) {
      violations.push(
        `${fileLabel} [${modeLabel}]: contrast ratio ${ratio.toFixed(2)}:1 for ${fg} (${fgRes.value}) on ${bg} (${bgRes.value}) is below required ${minRatio}:1`,
      )
    }
  }

  return violations
}
