import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkgDir = resolve(__dirname, '..')

const FORBIDDEN_GLOBAL_SELECTOR_RE =
  /^(?:\*|html|body|a|p|div|span|ul|ol|li|button|input|textarea|select|h[1-6]|img|svg)(?:$|\s|,|:|\.|\[)/i

function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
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
    while (i < len && css[i] !== '{' && css[i] !== ';') i += 1
    if (i >= len) break

    const header = css.slice(start, i).trim()
    if (css[i] === ';') {
      i += 1
      continue
    }

    // Matching balanced braces for rule body
    let depth = 1
    const bodyStart = i + 1
    i += 1
    while (i < len && depth > 0) {
      if (css[i] === '{') depth += 1
      else if (css[i] === '}') depth -= 1
      i += 1
    }
    const body = css.slice(bodyStart, i - 1)
    rules.push({ header, body })
  }

  return rules
}

function isAllowedSelector(selector) {
  const trimmed = selector.trim()
  if (!trimmed) return true
  if (trimmed === ':root') return true
  if (trimmed.startsWith(':host')) return true
  if (
    trimmed.includes('.tr-') ||
    trimmed.includes('[data-tr-') ||
    trimmed.includes("[class^='tr-']") ||
    trimmed.includes('[class^="tr-"]')
  ) {
    return true
  }
  return !FORBIDDEN_GLOBAL_SELECTOR_RE.test(trimmed)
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

    const selectors = header
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    for (const selector of selectors) {
      if (selector === ':root') {
        const declarations = body
          .split(';')
          .map((d) => d.trim())
          .filter(Boolean)
        for (const decl of declarations) {
          const prop = decl.split(':')[0]?.trim()
          if (prop && !prop.startsWith('--tr-')) {
            violations.push(`${fileLabel}: :root must only declare --tr-* custom properties, found "${prop}"`)
          }
        }
        continue
      }

      if (!isAllowedSelector(selector)) {
        violations.push(`${fileLabel}: unscoped global selector "${selector}" risks polluting host apps`)
      }

      if (/(?:^|\s)tr-[a-z0-9-]+\s*>|>\s*tr-[a-z0-9-]+/i.test(selector)) {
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
    if (header === ':root') hasRootBlock = true
    if (header.includes("data-tr-color-mode='light'") || header.includes('data-tr-color-mode="light"')) {
      hasLightBlock = true
      for (const match of body.matchAll(/(--tr-color-[a-z0-9-]+)\s*:/gi)) {
        lightColorTokens.add(match[1])
      }
    }
    if (header.includes("data-tr-color-mode='dark'") || header.includes('data-tr-color-mode="dark"')) {
      hasDarkBlock = true
      for (const match of body.matchAll(/(--tr-color-[a-z0-9-]+)\s*:/gi)) {
        darkColorTokens.add(match[1])
      }
    }
  }

  if (!hasRootBlock) violations.push(`${fileLabel}: missing :root token block`)
  if (!hasLightBlock) violations.push(`${fileLabel}: missing [data-tr-color-mode='light'] block`)
  if (!hasDarkBlock) violations.push(`${fileLabel}: missing [data-tr-color-mode='dark'] block`)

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
