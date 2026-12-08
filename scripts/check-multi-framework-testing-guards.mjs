import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const defaultRootDir = resolve(__dirname, '..')

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.cjs', '.vue', '.css', '.less'])

function walkFiles(dir, result = []) {
  if (!existsSync(dir)) return result
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === 'coverage' || entry.startsWith('.')) {
      continue
    }
    const fullPath = resolve(dir, entry)
    const stat = statSync(fullPath)
    if (stat.isDirectory()) {
      walkFiles(fullPath, result)
    } else if (SOURCE_EXTENSIONS.has(entry.slice(entry.lastIndexOf('.')))) {
      result.push(fullPath)
    }
  }
  return result
}

/**
 * Strips JS/TS line (`//`) and block (`/* ... *\/`) comments while preserving
 * string and template literals so comment-like characters inside strings
 * (e.g. `'/*'` or `'https://...'`) never swallow executable code.
 */
export function stripJsComments(source) {
  let out = ''
  let i = 0
  const len = source.length
  let quote = ''

  while (i < len) {
    const ch = source[i]
    const next = i + 1 < len ? source[i + 1] : ''

    if (quote) {
      out += ch
      if (ch === '\\' && i + 1 < len) {
        out += next
        i += 2
        continue
      }
      if (ch === quote) {
        quote = ''
      }
      i += 1
      continue
    }

    if (ch === '/' && next === '/') {
      i += 2
      while (i < len && source[i] !== '\n') i += 1
      continue
    }

    if (ch === '/' && next === '*') {
      i += 2
      while (i + 1 < len && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n'
        i += 1
      }
      i = Math.min(len, i + 2)
      continue
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
    }
    out += ch
    i += 1
  }

  return out
}

function stripCssComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '')
}

function extractJsImportSpecifiers(jsSource) {
  const cleaned = stripJsComments(jsSource)
  const specifiers = []
  const patterns = [
    // Side-effect imports: import 'pkg'
    /(?:^|[;\n])\s*import\s+['"]([^'"]+)['"]/gm,
    // Named / default / namespace imports & re-exports: import ... from 'pkg' / export ... from 'pkg'
    /(?:^|[;\n])\s*(?:import|export)\s+(?:type\s+)?[^;'"]*?\bfrom\s+['"]([^'"]+)['"]/gm,
    // Dynamic import() and CommonJS require(), including no-substitution template literals
    /\b(?:import|require)\s*\(\s*(['"`])([^'"`$]+)\1\s*\)/g,
  ]
  for (const pattern of patterns) {
    for (const match of cleaned.matchAll(pattern)) {
      specifiers.push(match[2] ?? match[1])
    }
  }
  return specifiers
}

function extractCssImportSpecifiers(cssSource) {
  const cleaned = stripCssComments(cssSource)
  const specifiers = []
  for (const match of cleaned.matchAll(
    /@import\s+(?:url\(\s*(?:['"]([^'"]+)['"]|([^)\s'"]+))\s*\)|['"]([^'"]+)['"])/gi,
  )) {
    specifiers.push(match[1] ?? match[2] ?? match[3])
  }
  return specifiers
}

export function extractImportSpecifiers(source, relPath = '') {
  if (relPath.endsWith('.css') || relPath.endsWith('.less')) {
    return extractCssImportSpecifiers(source)
  }

  if (relPath.endsWith('.vue')) {
    const withoutHtmlComments = source.replace(/<!--[\s\S]*?-->/g, '')
    const specifiers = []

    // External <script src="..."> / <style src="...">
    for (const match of withoutHtmlComments.matchAll(/<(?:script|style)\b[^>]*\bsrc\s*=\s*['"]([^'"]+)['"]/gi)) {
      specifiers.push(match[1])
    }

    // Inline <script ...>...</script> contents (including imports immediately after `>`)
    for (const match of withoutHtmlComments.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
      specifiers.push(...extractJsImportSpecifiers(match[1]))
    }

    // Inline <style ...>...</style> CSS @import rules
    for (const match of withoutHtmlComments.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
      specifiers.push(...extractCssImportSpecifiers(match[1]))
    }

    return specifiers
  }

  return extractJsImportSpecifiers(source)
}

function isForbiddenPackage(specifier, forbiddenPkgs) {
  return forbiddenPkgs.some((pkg) => specifier === pkg || specifier.startsWith(`${pkg}/`))
}

const ALLOW_FRAMEWORK_DIFF_COMMENT = /^\s*@allow-framework-diff\(\s*[^)\s][^)]*\)/

const FRAMEWORK_BRANCH_PATTERNS = [
  /\btestInfo\.project\b/g,
  /\bproject\.name\b/g,
  /\bproject\s*:\s*\{[^}]*\bname\b/g,
  /getAttribute\(\s*['"]data-framework['"]\s*\)/g,
]

function extractAllowFrameworkDiffLines(source) {
  const lines = new Set()
  let i = 0
  let line = 0
  const len = source.length
  let quote = ''

  while (i < len) {
    const ch = source[i]
    const next = i + 1 < len ? source[i + 1] : ''

    if (quote) {
      if (ch === '\\' && i + 1 < len) {
        if (next === '\n') line += 1
        i += 2
        continue
      }
      if (ch === '\n') line += 1
      if (ch === quote) quote = ''
      i += 1
      continue
    }

    if (ch === '/' && next === '/') {
      const start = i + 2
      i = start
      while (i < len && source[i] !== '\n') i += 1
      if (ALLOW_FRAMEWORK_DIFF_COMMENT.test(source.slice(start, i))) {
        lines.add(line)
      }
      continue
    }

    if (ch === '/' && next === '*') {
      i += 2
      while (i + 1 < len && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') line += 1
        i += 1
      }
      i = Math.min(len, i + 2)
      continue
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
    } else if (ch === '\n') {
      line += 1
    }
    i += 1
  }

  return lines
}

function indexToLine(source, index) {
  let line = 0
  for (let i = 0; i < index; i += 1) {
    if (source[i] === '\n') line += 1
  }
  return line
}

function hasScopedFrameworkDiffAnnotation(rawLines, execLines, annotationLines, startLine, endLine) {
  for (let line = startLine; line <= endLine; line += 1) {
    if (annotationLines.has(line)) return true
  }
  for (let line = startLine - 1; line >= 0; line -= 1) {
    if (rawLines[line].trim() === '' || execLines[line].trim() !== '') {
      break
    }
    if (annotationLines.has(line)) return true
  }
  return false
}

function findFrameworkBranchSpans(executableCode) {
  const rawSpans = []
  for (const pattern of FRAMEWORK_BRANCH_PATTERNS) {
    for (const match of executableCode.matchAll(pattern)) {
      rawSpans.push({
        start: match.index,
        end: match.index + match[0].length,
      })
    }
  }
  rawSpans.sort((a, b) => a.start - b.start || a.end - b.end)

  // Merge overlapping spans (e.g. `testInfo.project` + `project.name` inside `testInfo.project.name`)
  // so one branch expression counts as one span while distinct same-line branches remain separate.
  const merged = []
  for (const span of rawSpans) {
    const prev = merged[merged.length - 1]
    if (prev && span.start <= prev.end) {
      prev.end = Math.max(prev.end, span.end)
    } else {
      merged.push({ ...span })
    }
  }

  return merged.map((span) => ({
    ...span,
    startLine: indexToLine(executableCode, span.start),
    endLine: indexToLine(executableCode, Math.max(span.start, span.end - 1)),
  }))
}

/**
 * Checks a single multi-framework Playwright spec file against behavioral contract rules.
 */
export function checkMultiFrameworkSpecContent(content, fileLabel) {
  const violations = []
  const executableCode = stripJsComments(content)

  if (/\b(?:test|describe|it)\.only\s*\(/.test(executableCode)) {
    violations.push(`${fileLabel}: must not contain .only() in multi-framework contract specs`)
  }

  if (/\bwaitForTimeout\s*\(/.test(executableCode)) {
    violations.push(`${fileLabel}: avoid fixed waitForTimeout(); use Playwright web-first assertions instead`)
  }

  if (/['"`][^'"`]*(?:\.tr-[a-z0-9_-]+|data-v-|_ngcontent|_nghost)/i.test(executableCode)) {
    violations.push(
      `${fileLabel}: avoid private .tr-* class selectors or framework-private attributes; prefer getByRole / aria-* / contract data-testid`,
    )
  }

  const rawLines = content.split(/\r?\n/)
  const execLines = executableCode.split(/\r?\n/)
  const annotationLines = extractAllowFrameworkDiffLines(content)
  const branchSpans = findFrameworkBranchSpans(executableCode)
  const lineSpanCounts = new Map()

  for (const span of branchSpans) {
    for (let line = span.startLine; line <= span.endLine; line += 1) {
      lineSpanCounts.set(line, (lineSpanCounts.get(line) ?? 0) + 1)
    }
  }

  const unannotatedBranchLines = new Set()
  const ambiguousBranchLines = new Set()

  for (const span of branchSpans) {
    let touchesSharedLine = false
    for (let line = span.startLine; line <= span.endLine; line += 1) {
      if ((lineSpanCounts.get(line) ?? 0) > 1) {
        touchesSharedLine = true
        break
      }
    }

    if (touchesSharedLine) {
      ambiguousBranchLines.add(span.startLine + 1)
      continue
    }

    if (!hasScopedFrameworkDiffAnnotation(rawLines, execLines, annotationLines, span.startLine, span.endLine)) {
      unannotatedBranchLines.add(span.startLine + 1)
    }
  }

  for (const lineNumber of [...ambiguousBranchLines].sort((a, b) => a - b)) {
    violations.push(
      `${fileLabel}:${lineNumber}: ambiguous same-line framework branches cannot share // @allow-framework-diff(...) (place each approved framework diff on its own annotated line)`,
    )
  }

  for (const lineNumber of [...unannotatedBranchLines].sort((a, b) => a - b)) {
    violations.push(
      `${fileLabel}:${lineNumber}: multi-framework contract spec must not branch by framework (add // @allow-framework-diff(issue#...) directly on or above an approved tracked diff)`,
    )
  }

  // Require all multi-framework specs to use the shared harness `test` fixture so every
  // test case automatically asserts zero uncaught `pageerror` on teardown.
  const importsRawPlaywrightTest =
    /import\s+(?:\{[^}]*\btest\b[^}]*\}|\*\s+as\s+\w+)\s+from\s+['"]@playwright\/test['"]/.test(executableCode)
  const usesHarnessTestFixture =
    /import\s+\{[^}]*\btest\b[^}]*\}\s+from\s+['"]\.\/helpers\/harness(?:\.js|\.ts)?['"]/.test(executableCode)

  if (importsRawPlaywrightTest || !usesHarnessTestFixture) {
    violations.push(
      `${fileLabel}: must import \`test\` from './helpers/harness' (not '@playwright/test') so every test case runs the automatic pageerror fixture`,
    )
  }

  return violations
}

/**
 * Parses registered visual exception scopes from the Markdown table in
 * `packages/test/visual/exceptions/README.md`.
 * Returns a Map from tracking issue key (e.g. `issue#123`) to an array of
 * `{ scenario, component, scenarioName, framework }` scope records.
 */
export function parseRegisteredVisualExceptions(markdown) {
  const registered = new Map()
  for (const line of markdown.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('|') || /^\|[\s-|]+$/.test(trimmed)) continue
    const cells = trimmed
      .slice(1, trimmed.endsWith('|') ? -1 : undefined)
      .split('|')
      .map((cell) => cell.trim())
    // Table columns: Component / Scenario | Framework | Tracking Issue | Reason | Reviewer | Mitigation
    const rawScenario = (cells[0] ?? '').replace(/^`|`$/g, '').trim()
    const rawFramework = (cells[1] ?? '').replace(/^`|`$/g, '').trim().toLowerCase()
    const issueCell = (cells[2] ?? '').replace(/^`|`$/g, '').trim()
    if (!issueCell || issueCell === 'Tracking Issue' || issueCell === '—' || issueCell === '-') continue
    const slashIdx = rawScenario.indexOf('/')
    const component = (slashIdx === -1 ? rawScenario : rawScenario.slice(0, slashIdx)).trim().toLowerCase()
    const scenarioName = slashIdx === -1 ? null : rawScenario.slice(slashIdx + 1).trim().toLowerCase() || null
    const entries = registered.get(issueCell) ?? []
    entries.push({
      scenario: rawScenario.toLowerCase(),
      component,
      scenarioName,
      framework: rawFramework || 'all',
    })
    registered.set(issueCell, entries)
  }
  return registered
}

const ALLOW_VISUAL_EXCEPTION_COMMENT = /^\s*@allow-visual-exception\(\s*([^)\s][^)]*)\)/

function extractAllowVisualExceptionLines(source) {
  const byLine = new Map()
  let i = 0
  let line = 0
  const len = source.length
  let quote = ''

  while (i < len) {
    const ch = source[i]
    const next = i + 1 < len ? source[i + 1] : ''

    if (quote) {
      if (ch === '\\' && i + 1 < len) {
        if (next === '\n') line += 1
        i += 2
        continue
      }
      if (ch === '\n') line += 1
      if (ch === quote) quote = ''
      i += 1
      continue
    }

    if (ch === '/' && next === '/') {
      const start = i + 2
      i = start
      while (i < len && source[i] !== '\n') i += 1
      const match = ALLOW_VISUAL_EXCEPTION_COMMENT.exec(source.slice(start, i))
      if (match) {
        const list = byLine.get(line) ?? []
        list.push(match[1].trim())
        byLine.set(line, list)
      }
      continue
    }

    if (ch === '/' && next === '*') {
      i += 2
      while (i + 1 < len && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') line += 1
        i += 1
      }
      i = Math.min(len, i + 2)
      continue
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
    } else if (ch === '\n') {
      line += 1
    }
    i += 1
  }

  return byLine
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function hasTokenMatch(haystack, token) {
  if (!token) return false
  return new RegExp(`(?:^|[^a-z0-9-])${escapeRegExp(token)}(?:$|[^a-z0-9-])`, 'i').test(haystack)
}

function findScopedVisualExceptionRefs(rawLines, execLines, annotationMap, overrideLine) {
  // 1. Inline annotation on the override line itself
  if (annotationMap.has(overrideLine)) {
    return annotationMap.get(overrideLine)
  }

  // 2. Immediately preceding comment lines above the override line
  for (let line = overrideLine - 1; line >= 0; line -= 1) {
    if (rawLines[line].trim() === '' || execLines[line].trim() !== '') break
    if (annotationMap.has(line)) return annotationMap.get(line)
  }

  // 3. If the override sits inside a multi-line `toHaveScreenshot(...)` options object,
  //    allow an annotation immediately above the enclosing `expect(` / `toHaveScreenshot(` call.
  for (let callLine = overrideLine - 1; callLine >= Math.max(0, overrideLine - 15); callLine -= 1) {
    const execText = execLines[callLine]
    if (/\b(?:test|it|describe)\s*\(/.test(execText)) break
    if (/\btoHaveScreenshot\s*\(/.test(execText)) {
      if (annotationMap.has(callLine)) return annotationMap.get(callLine)
      for (let line = callLine - 1; line >= 0; line -= 1) {
        if (rawLines[line].trim() === '' || execLines[line].trim() !== '') break
        if (annotationMap.has(line)) return annotationMap.get(line)
      }
      break
    }
  }

  return []
}

function splitTopLevelArgs(argSource) {
  const args = []
  let current = ''
  let parenDepth = 0
  let bracketDepth = 0
  let braceDepth = 0
  let quote = ''

  for (let i = 0; i < argSource.length; i += 1) {
    const ch = argSource[i]
    if (quote) {
      current += ch
      if (ch === '\\' && i + 1 < argSource.length) {
        i += 1
        current += argSource[i]
      } else if (ch === quote) {
        quote = ''
      }
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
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
    } else if (ch === '{') {
      braceDepth += 1
      current += ch
    } else if (ch === '}') {
      braceDepth = Math.max(0, braceDepth - 1)
      current += ch
    } else if (ch === ',' && parenDepth === 0 && bracketDepth === 0 && braceDepth === 0) {
      args.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  if (current.trim()) args.push(current.trim())
  return args
}

function lineStartOffset(source, targetLine) {
  let line = 0
  for (let i = 0; i < source.length; i += 1) {
    if (line === targetLine) return i
    if (source[i] === '\n') line += 1
  }
  return source.length
}

function extractEnclosingScreenshotAssertion(executableCode, overrideOffset) {
  const callRegex = /\btoHaveScreenshot\s*\(/g
  let matched = null

  for (const match of executableCode.matchAll(callRegex)) {
    const callStart = match.index
    const openParenIdx = callStart + match[0].length - 1
    if (openParenIdx > overrideOffset) break

    let depth = 1
    let quote = ''
    let i = openParenIdx + 1
    while (i < executableCode.length && depth > 0) {
      const ch = executableCode[i]
      if (quote) {
        if (ch === '\\' && i + 1 < executableCode.length) {
          i += 2
          continue
        }
        if (ch === quote) quote = ''
      } else if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
      } else if (ch === '(') {
        depth += 1
      } else if (ch === ')') {
        depth -= 1
      }
      i += 1
    }

    const callEnd = i
    if (callStart <= overrideOffset && overrideOffset < callEnd) {
      const innerArgs = executableCode.slice(openParenIdx + 1, callEnd - 1)
      const args = splitTopLevelArgs(innerArgs)
      matched = {
        callStart,
        snapshotArg: args[0] ?? '',
        optionsArg: args.slice(1).join(', '),
      }
    }
  }

  return matched
}

function extractEnclosingIfConditions(executableCode, targetOffset) {
  const blockStack = []
  let i = 0
  let quote = ''

  while (i < targetOffset && i < executableCode.length) {
    const ch = executableCode[i]
    if (quote) {
      if (ch === '\\' && i + 1 < executableCode.length) {
        i += 2
        continue
      }
      if (ch === quote) quote = ''
      i += 1
      continue
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      i += 1
      continue
    }

    if (ch === '{') {
      // Check whether this `{` immediately follows an `if (...)` header
      let cursor = i - 1
      while (cursor >= 0 && /\s/.test(executableCode[cursor])) cursor -= 1
      let condition = null
      if (cursor >= 0 && executableCode[cursor] === ')') {
        let depth = 1
        let j = cursor - 1
        let revQuote = ''
        while (j >= 0 && depth > 0) {
          const c = executableCode[j]
          if (revQuote) {
            if (c === revQuote && executableCode[j - 1] !== '\\') revQuote = ''
          } else if (c === "'" || c === '"' || c === '`') {
            revQuote = c
          } else if (c === ')') {
            depth += 1
          } else if (c === '(') {
            depth -= 1
          }
          j -= 1
        }
        const openIdx = j + 1
        const beforeParen = executableCode.slice(Math.max(0, openIdx - 32), openIdx)
        if (/(?:^|[^\w$])if\s*$/.test(beforeParen)) {
          condition = executableCode.slice(openIdx + 1, cursor)
        }
      }
      blockStack.push(condition)
      i += 1
      continue
    }

    if (ch === '}') {
      blockStack.pop()
      i += 1
      continue
    }

    i += 1
  }

  return blockStack.filter(Boolean)
}

function extractStringLiterals(expr) {
  const literals = []
  for (const match of expr.matchAll(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)) {
    literals.push(match[2])
  }
  return literals
}

function stripOuterParens(expr) {
  let trimmed = expr.trim()
  while (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    let depth = 0
    let quote = ''
    let wrapsEntire = true
    for (let i = 0; i < trimmed.length; i += 1) {
      const ch = trimmed[i]
      if (quote) {
        if (ch === '\\' && i + 1 < trimmed.length) {
          i += 1
          continue
        }
        if (ch === quote) quote = ''
        continue
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
      } else if (ch === '(') {
        depth += 1
      } else if (ch === ')') {
        depth -= 1
        if (depth === 0 && i < trimmed.length - 1) {
          wrapsEntire = false
          break
        }
      }
    }
    if (!wrapsEntire) break
    trimmed = trimmed.slice(1, -1).trim()
  }
  return trimmed
}

function splitTopLevelLogical(expr, operator) {
  const parts = []
  let current = ''
  let parenDepth = 0
  let bracketDepth = 0
  let braceDepth = 0
  let quote = ''

  for (let i = 0; i < expr.length; i += 1) {
    const ch = expr[i]
    if (quote) {
      current += ch
      if (ch === '\\' && i + 1 < expr.length) {
        i += 1
        current += expr[i]
      } else if (ch === quote) {
        quote = ''
      }
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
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
    } else if (ch === '{') {
      braceDepth += 1
      current += ch
    } else if (ch === '}') {
      braceDepth = Math.max(0, braceDepth - 1)
      current += ch
    } else if (
      parenDepth === 0 &&
      bracketDepth === 0 &&
      braceDepth === 0 &&
      expr.slice(i, i + operator.length) === operator
    ) {
      parts.push(current.trim())
      current = ''
      i += operator.length - 1
    } else {
      current += ch
    }
  }
  if (current.trim()) parts.push(current.trim())
  return parts
}

/**
 * Parses the enclosing `test(...)` / `it(...)` callback's 2nd parameter (`TestInfo`)
 * and returns the exact list of valid unshadowed expressions that read the active
 * Playwright project name (e.g. `testInfo.project.name`, `project.name`, or a
 * destructured `project: { name: alias }` identifier).
 */
function extractActiveProjectNameExprs(executableCode, targetOffset) {
  const before = executableCode.slice(0, targetOffset)
  const testCallRegex = /\b(?:test|it)\s*(?:\.\s*(?:skip|fixme|slow|fail)\s*)?\(/g
  let lastTestCall = null
  for (const match of before.matchAll(testCallRegex)) {
    lastTestCall = match
  }
  if (!lastTestCall) return []

  const callStart = lastTestCall.index
  const openParenIdx = callStart + lastTestCall[0].length - 1
  const afterOpen = executableCode.slice(openParenIdx + 1, targetOffset)
  // Find the callback function parameter list inside `test(title, async (fixtures, testInfo) => { ... })`
  // or `test(title, { ... }, async (fixtures, testInfo) => { ... })`
  const callbackMatch = /(?:async\s+)?\(([^)]*)\)\s*=>\s*\{|function\s*(?:\w+\s*)?\(([^)]*)\)\s*\{/.exec(afterOpen)
  if (!callbackMatch) return []

  const rawParams = callbackMatch[1] ?? callbackMatch[2] ?? ''
  const params = splitTopLevelArgs(rawParams)
  if (params.length < 2) return []

  const secondParam = params[1]
    .replace(/\s*:\s*[^=]+(?==|$)/g, '') // strip TS type annotation on top-level param if simple
    .replace(/=[\s\S]*$/, '') // strip default initializer
    .trim()

  const bodyStart = openParenIdx + 1 + callbackMatch.index + callbackMatch[0].length
  const bodyBeforeTarget = executableCode.slice(bodyStart, targetOffset)
  const isShadowed = (ident) =>
    new RegExp(`\\b(?:const|let|var|function)\\s+${escapeRegExp(ident)}\\b`).test(bodyBeforeTarget) ||
    new RegExp(`\\b(?:const|let|var)\\s*\\{[^}]*\\b${escapeRegExp(ident)}\\b[^}]*\\}`).test(bodyBeforeTarget) ||
    new RegExp(`\\b${escapeRegExp(ident)}(?:\\.[a-z_$][\\w$]*)*\\s*=(?!=)`).test(bodyBeforeTarget)

  // Case 1: Identifier parameter `testInfo` (possibly typed `testInfo: TestInfo`)
  const identMatch = /^([a-z_$][\w$]*)(?:\s*:\s*[\s\S]+)?$/i.exec(params[1].trim())
  if (identMatch) {
    const infoIdent = identMatch[1]
    return isShadowed(infoIdent) ? [] : [`${infoIdent}.project.name`]
  }

  // Case 2: Destructured TestInfo `{ project }`, `{ project: proj }`, or `{ project: { name } }`
  if (secondParam.startsWith('{') && secondParam.endsWith('}')) {
    const inner = secondParam.slice(1, -1)
    const nestedNameMatch = /\bproject\s*:\s*\{\s*name(?:\s*:\s*([a-z_$][\w$]*))?\s*\}/i.exec(inner)
    if (nestedNameMatch) {
      const nameIdent = nestedNameMatch[1] ?? 'name'
      return isShadowed(nameIdent) ? [] : [nameIdent]
    }
    const projectAliasMatch = /\bproject\s*:\s*([a-z_$][\w$]*)/i.exec(inner)
    if (projectAliasMatch) {
      const projIdent = projectAliasMatch[1]
      return isShadowed(projIdent) ? [] : [`${projIdent}.name`]
    }
    if (/(?:^|,)\s*project(?:\s*,|\s*$)/i.test(inner)) {
      return isShadowed('project') ? [] : ['project.name']
    }
  }

  return []
}

/**
 * Extracts the exact set of frameworks (`vue` | `react` | `angular`) that a single
 * positive boolean expression strictly restricts execution to using one of the active
 * Playwright `projectNameExprs`, or `null` if the expression does not strictly restrict
 * to known frameworks (e.g. negated `!(...)`, `!==`, widened `||`, or unrelated identifiers).
 */
function extractStrictlyRestrictedFrameworks(rawExpr, projectNameExprs) {
  if (!projectNameExprs || projectNameExprs.length === 0) return null
  const expr = stripOuterParens(rawExpr)
  if (!expr || expr.startsWith('!')) return null

  // Respect JS operator precedence: `||` binds looser than `&&`, so split `||` first.
  const orParts = splitTopLevelLogical(expr, '||')
  if (orParts.length > 1) {
    const union = new Set()
    for (const part of orParts) {
      const restricted = extractStrictlyRestrictedFrameworks(part, projectNameExprs)
      if (!restricted) return null
      for (const fw of restricted) union.add(fw)
    }
    return union.size > 0 ? union : null
  }

  const andParts = splitTopLevelLogical(expr, '&&')
  if (andParts.length > 1) {
    let intersected = null
    for (const part of andParts) {
      const restricted = extractStrictlyRestrictedFrameworks(part, projectNameExprs)
      if (!restricted) continue
      intersected = intersected
        ? new Set([...intersected].filter((fw) => restricted.has(fw)))
        : new Set(restricted)
    }
    return intersected && intersected.size > 0 ? intersected : null
  }

  const activeProjectPattern = `(?:${projectNameExprs.map(escapeRegExp).join('|')})`
  const eqMatch = new RegExp(
    `^(?:${activeProjectPattern}\\s*===?\\s*['"\`](vue|react|angular)['"\`]|['"\`](vue|react|angular)['"\`]\\s*===?\\s*${activeProjectPattern})$`,
    'i',
  ).exec(expr)
  if (eqMatch) {
    return new Set([(eqMatch[1] ?? eqMatch[2]).toLowerCase()])
  }

  const arrIncludesMatch = new RegExp(
    `^\\[\\s*((?:['"\`](?:vue|react|angular)['"\`]\\s*(?:,\\s*['"\`](?:vue|react|angular)['"\`]\\s*)*))\\]\\s*\\.\\s*includes\\(\\s*${activeProjectPattern}\\s*\\)$`,
    'i',
  ).exec(expr)
  if (arrIncludesMatch) {
    const fws = [...arrIncludesMatch[1].matchAll(/['"`](vue|react|angular)['"`]/gi)].map((m) => m[1].toLowerCase())
    return fws.length > 0 ? new Set(fws) : null
  }

  return null
}

function extractOverridePropertyValue(optionsArg, propMatchIndex, matchLength) {
  const start = propMatchIndex + matchLength
  let parenDepth = 0
  let bracketDepth = 0
  let braceDepth = 0
  let quote = ''

  for (let i = start; i < optionsArg.length; i += 1) {
    const ch = optionsArg[i]
    if (quote) {
      if (ch === '\\' && i + 1 < optionsArg.length) {
        i += 1
        continue
      }
      if (ch === quote) quote = ''
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
    } else if (ch === '(') {
      parenDepth += 1
    } else if (ch === ')') {
      if (parenDepth === 0) return optionsArg.slice(start, i).trim()
      parenDepth -= 1
    } else if (ch === '[') {
      bracketDepth += 1
    } else if (ch === ']') {
      if (bracketDepth === 0) return optionsArg.slice(start, i).trim()
      bracketDepth -= 1
    } else if (ch === '{') {
      braceDepth += 1
    } else if (ch === '}') {
      if (braceDepth === 0) return optionsArg.slice(start, i).trim()
      braceDepth -= 1
    } else if (ch === ',' && parenDepth === 0 && bracketDepth === 0 && braceDepth === 0) {
      return optionsArg.slice(start, i).trim()
    }
  }
  return optionsArg.slice(start).trim()
}

function splitTopLevelTernary(expr) {
  const trimmed = stripOuterParens(expr)
  let parenDepth = 0
  let bracketDepth = 0
  let braceDepth = 0
  let quote = ''
  let qIdx = -1
  let ternaryDepth = 0

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i]
    const next = i + 1 < trimmed.length ? trimmed[i + 1] : ''
    if (quote) {
      if (ch === '\\' && i + 1 < trimmed.length) {
        i += 1
        continue
      }
      if (ch === quote) quote = ''
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
    } else if (ch === '(') {
      parenDepth += 1
    } else if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1)
    } else if (ch === '[') {
      bracketDepth += 1
    } else if (ch === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1)
    } else if (ch === '{') {
      braceDepth += 1
    } else if (ch === '}') {
      braceDepth = Math.max(0, braceDepth - 1)
    } else if (parenDepth === 0 && bracketDepth === 0 && braceDepth === 0) {
      if (ch === '?' && next !== '.' && next !== '?') {
        if (qIdx === -1) qIdx = i
        ternaryDepth += 1
      } else if (ch === ':' && ternaryDepth > 0) {
        ternaryDepth -= 1
        if (ternaryDepth === 0 && qIdx !== -1) {
          return {
            condition: trimmed.slice(0, qIdx).trim(),
            whenTrue: trimmed.slice(qIdx + 1, i).trim(),
            whenFalse: trimmed.slice(i + 1).trim(),
          }
        }
      }
    }
  }
  return null
}

function isNonWeakeningFallback(propName, branchExpr) {
  const val = stripOuterParens(branchExpr)
  if (val === 'undefined') return true
  if (propName === 'maxDiffPixels' || propName === 'maxDiffPixelRatio') {
    return val === '0'
  }
  if (propName === 'mask') {
    return /^\[\s*\]$/.test(val)
  }
  return false
}

function extractInlineTernaryFrameworkRestriction(optionsArg, projectNameExprs) {
  if (!optionsArg) return null
  const propRegex = /\b(maxDiffPixels|maxDiffPixelRatio|threshold|mask)\s*:/g
  const matches = [...optionsArg.matchAll(propRegex)]
  if (matches.length === 0) return null

  let combinedAllowed = null
  for (const match of matches) {
    const propName = match[1]
    const valueExpr = extractOverridePropertyValue(optionsArg, match.index, match[0].length)
    const ternary = splitTopLevelTernary(valueExpr)
    if (!ternary) return null
    const condFrameworks = extractStrictlyRestrictedFrameworks(ternary.condition, projectNameExprs)
    if (!condFrameworks) return null
    if (!isNonWeakeningFallback(propName, ternary.whenFalse)) return null
    if (combinedAllowed === null) {
      combinedAllowed = new Set(condFrameworks)
    } else {
      for (const fw of condFrameworks) combinedAllowed.add(fw)
    }
  }
  return combinedAllowed
}
function normalizeSnapshotScenarioPath(rawPath) {
  return rawPath
    .replaceAll('\\', '/')
    .replace(/^\.?\//, '')
    .replace(/(?:\.(?:dark|light))?(?:\.(?:mobile|desktop))?\.png$/i, '')
    .toLowerCase()
}

function matchesDynamicScenarioCondition(enclosingConditions, scope) {
  for (const cond of enclosingConditions) {
    const stripped = stripOuterParens(cond)
    if (!stripped || stripped.startsWith('!')) continue
    if (splitTopLevelLogical(stripped, '||').length > 1) continue
    const andParts = splitTopLevelLogical(stripped, '&&')
    const hasExactLiteralEq = (val) =>
      andParts.some((part) => {
        const p = stripOuterParens(part)
        if (p.startsWith('!')) return false
        const escaped = escapeRegExp(val)
        return new RegExp(
          `^(?:[a-z_$][\\w$.]*\\s*===?\\s*['"\`]${escaped}['"\`]|['"\`]${escaped}['"\`]\\s*===?\\s*[a-z_$][\\w$.]*)$`,
          'i',
        ).test(p)
      })
    if (hasExactLiteralEq(scope.scenario)) return true
    if (hasExactLiteralEq(scope.component) && (!scope.scenarioName || hasExactLiteralEq(scope.scenarioName))) {
      return true
    }
  }
  return false
}

function matchesRegisteredVisualScope(scope, assertionInfo) {
  const { snapshotArg, optionsArg, enclosingConditions, projectNameExprs, fileLabel } = assertionInfo

  // 1. Scenario scope check — exact match against the affected assertion's snapshot target
  //    (stripping `.dark`/`.mobile`/`.png` suffixes), or exact equality inside enclosing `if`
  //    guards when the snapshot argument is dynamic.
  if (scope.scenario && scope.scenario !== '*' && scope.scenario !== 'all') {
    const snapshotLiterals = extractStringLiterals(snapshotArg)
    if (snapshotLiterals.length > 0) {
      const normalizedPath = normalizeSnapshotScenarioPath(snapshotLiterals.join('/'))
      const slashIdx = normalizedPath.indexOf('/')
      if (slashIdx !== -1) {
        const targetComponent = normalizedPath.slice(0, slashIdx)
        const targetScenario = normalizedPath.slice(slashIdx + 1)
        const expectedExact = scope.scenarioName ? `${scope.component}/${scope.scenarioName}` : scope.component
        if (scope.scenarioName) {
          if (normalizedPath !== expectedExact) return false
        } else if (targetComponent !== scope.component && normalizedPath !== scope.component) {
          return false
        }
        void targetScenario
      } else {
        // Bare filename without component directory (e.g. `'default.png'`): match scenario exactly
        // and require the spec filename itself to match the component.
        if (scope.scenarioName) {
          if (normalizedPath !== scope.scenarioName) return false
          if (!hasTokenMatch(fileLabel.toLowerCase(), scope.component)) return false
        } else if (normalizedPath !== scope.component) {
          return false
        }
      }
    } else if (!matchesDynamicScenarioCondition(enclosingConditions, scope)) {
      return false
    }
  }

  // 2. Framework scope check — require an unnegated enclosing `if (...)` guard (or positive
  //    ternary condition on the override option itself) that strictly restricts execution
  //    to a subset of the registered allowed frameworks.
  if (scope.framework && !['all', '*', '—', '-'].includes(scope.framework)) {
    const allowedFrameworks = new Set(
      scope.framework
        .split(/[,/\s]+/)
        .map((f) => f.trim().toLowerCase())
        .filter(Boolean),
    )

    let restricted = null
    for (const cond of enclosingConditions) {
      const condRestricted = extractStrictlyRestrictedFrameworks(cond, projectNameExprs)
      if (!condRestricted) continue
      restricted = restricted
        ? new Set([...restricted].filter((fw) => condRestricted.has(fw)))
        : new Set(condRestricted)
    }

    // Also allow inline positive ternary directly on every override option, e.g.
    // `{ maxDiffPixels: testInfo.project.name === 'angular' ? 4 : 0 }` (fallback must be non-weakening).
    if (!restricted && optionsArg) {
      restricted = extractInlineTernaryFrameworkRestriction(optionsArg, projectNameExprs)
    }

    if (!restricted || restricted.size === 0) {
      return false
    }
    if (![...restricted].every((fw) => allowedFrameworks.has(fw))) {
      return false
    }
  }

  return true
}

/**
 * Checks a Playwright visual regression spec file against baseline governance rules.
 */
export function checkVisualSpecContent(content, fileLabel, registeredExceptions = null) {
  const violations = []
  const executableCode = stripJsComments(content)

  if (/\b(?:test|describe|it)\.only\s*\(/.test(executableCode)) {
    violations.push(`${fileLabel}: must not contain .only() in visual specs`)
  }

  if (/\bwaitForTimeout\s*\(/.test(executableCode)) {
    violations.push(`${fileLabel}: avoid fixed waitForTimeout(); rely on visualHarness readiness checks`)
  }

  const importsRawPlaywrightTest =
    /import\s+(?:\{[^}]*\btest\b[^}]*\}|\*\s+as\s+\w+)\s+from\s+['"]@playwright\/test['"]/.test(executableCode)
  if (importsRawPlaywrightTest) {
    violations.push(
      `${fileLabel}: must use '../helpers/visualHarness' instead of importing test directly from '@playwright/test'`,
    )
  }

  const rawLines = content.split(/\r?\n/)
  const execLines = executableCode.split(/\r?\n/)
  const annotationMap = extractAllowVisualExceptionLines(content)

  const overridePattern = /\b(?:maxDiffPixels|maxDiffPixelRatio|threshold|mask)\s*:/
  for (let lineIdx = 0; lineIdx < execLines.length; lineIdx += 1) {
    if (!overridePattern.test(execLines[lineIdx])) continue

    const lineNumber = lineIdx + 1
    const exceptionRefs = findScopedVisualExceptionRefs(rawLines, execLines, annotationMap, lineIdx)
    if (exceptionRefs.length === 0) {
      violations.push(
        `${fileLabel}:${lineNumber}: must not weaken visual thresholds or add masks without // @allow-visual-exception(issue#...) directly on/above the override and registered in packages/test/visual/exceptions/README.md`,
      )
      continue
    }

    if (registeredExceptions) {
      const overrideCol = execLines[lineIdx].search(overridePattern)
      const overrideOffset = lineStartOffset(executableCode, lineIdx) + Math.max(0, overrideCol)
      const screenshotCall = extractEnclosingScreenshotAssertion(executableCode, overrideOffset)
      const targetOffset = screenshotCall ? screenshotCall.callStart : overrideOffset
      const assertionInfo = {
        snapshotArg: screenshotCall?.snapshotArg ?? '',
        optionsArg: screenshotCall?.optionsArg ?? execLines[lineIdx],
        enclosingConditions: extractEnclosingIfConditions(executableCode, targetOffset),
        projectNameExprs: extractActiveProjectNameExprs(executableCode, targetOffset),
        fileLabel,
      }
      for (const issueRef of exceptionRefs) {
        if (registeredExceptions instanceof Map) {
          const scopes = registeredExceptions.get(issueRef)
          if (!scopes || scopes.length === 0) {
            violations.push(
              `${fileLabel}:${lineNumber}: visual exception "${issueRef}" is not registered in packages/test/visual/exceptions/README.md`,
            )
            continue
          }
          if (!scopes.some((scope) => matchesRegisteredVisualScope(scope, assertionInfo))) {
            const registeredSummary = scopes.map((s) => `${s.scenario} (${s.framework})`).join(', ')
            violations.push(
              `${fileLabel}:${lineNumber}: visual exception "${issueRef}" is registered for [${registeredSummary}] and does not match this assertion's scenario/framework scope`,
            )
          }
        } else if (!registeredExceptions.has(issueRef)) {
          violations.push(
            `${fileLabel}:${lineNumber}: visual exception "${issueRef}" is not registered in packages/test/visual/exceptions/README.md`,
          )
        }
      }
    }
  }

  return violations
}

/**
 * Checks a workspace file's imports for boundary and public-entry rules.
 */
export function checkImportBoundaries(content, relPath) {
  const normalized = relPath.replaceAll('\\', '/')
  const violations = []
  const specifiers = extractImportSpecifiers(content, normalized)

  if (normalized.startsWith('packages/core/')) {
    for (const spec of specifiers) {
      if (isForbiddenPackage(spec, ['vue', 'react', 'react-dom', '@angular'])) {
        violations.push(`${normalized}: packages/core must remain framework-agnostic (forbidden import "${spec}")`)
      }
    }
  }

  if (normalized.startsWith('packages/react/')) {
    for (const spec of specifiers) {
      if (isForbiddenPackage(spec, ['vue', '@angular'])) {
        violations.push(`${normalized}: packages/react must not import "${spec}"`)
      }
    }
  }

  if (normalized.startsWith('packages/angular/')) {
    for (const spec of specifiers) {
      if (isForbiddenPackage(spec, ['vue', 'react', 'react-dom', 'zone.js'])) {
        violations.push(`${normalized}: packages/angular must not import "${spec}"`)
      }
    }
  }

  if (
    normalized.startsWith('packages/test/multi-framework/') ||
    normalized.startsWith('packages/test/visual/') ||
    normalized.startsWith('packages/demos/')
  ) {
    for (const spec of specifiers) {
      if (/(?:^|\/)(?:components|core|react|angular|styles|svgs|chat|kit)\/src(?:\/|$)/.test(spec)) {
        violations.push(`${normalized}: must consume public package entrypoints instead of relative src path "${spec}"`)
      }
    }
  }

  return violations
}

/**
 * Verifies that every `src/<subpath>/index.ts` entry in `packages/core` and `packages/react`
 * has matching ESM + CJS `exports` in `package.json`, and every `./<subpath>` export points
 * to an existing `src/<subpath>/index.ts` entry.
 */
export function checkPackageSubpathExports(pkgJson, srcSubpaths, pkgLabel) {
  const violations = []
  const exportsMap = pkgJson.exports ?? {}

  const checkEntry = (key, distPrefix) => {
    const entry = exportsMap[key]
    if (!entry || typeof entry !== 'object') {
      violations.push(`${pkgLabel}: package.json exports missing subpath "${key}"`)
      return
    }
    const expectedImportJs = `./dist/${distPrefix}index.js`
    const expectedImportDts = `./dist/${distPrefix}index.d.ts`
    const expectedRequireCjs = `./dist/${distPrefix}index.cjs`
    const expectedRequireDcts = `./dist/${distPrefix}index.d.cts`
    if (entry.import?.default !== expectedImportJs || entry.import?.types !== expectedImportDts) {
      violations.push(
        `${pkgLabel}: exports["${key}"].import must map to { types: "${expectedImportDts}", default: "${expectedImportJs}" }`,
      )
    }
    if (entry.require?.default !== expectedRequireCjs || entry.require?.types !== expectedRequireDcts) {
      violations.push(
        `${pkgLabel}: exports["${key}"].require must map to { types: "${expectedRequireDcts}", default: "${expectedRequireCjs}" }`,
      )
    }
  }

  checkEntry('.', '')
  const subpathSet = new Set(srcSubpaths)
  for (const name of srcSubpaths) {
    checkEntry(`./${name}`, `${name}/`)
  }

  for (const key of Object.keys(exportsMap)) {
    if (key === '.') continue
    if (!key.startsWith('./')) continue
    const subpathName = key.slice(2)
    if (!subpathSet.has(subpathName)) {
      violations.push(`${pkgLabel}: package.json exports["${key}"] has no matching src/${subpathName}/index.ts entry`)
    }
  }

  return violations
}

function discoverSubpaths(srcDir) {
  if (!existsSync(srcDir)) return []
  return readdirSync(srcDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(resolve(srcDir, entry.name, 'index.ts')))
    .map((entry) => entry.name)
    .sort()
}

export function runMultiFrameworkGuards(rootDir = defaultRootDir) {
  const violations = []
  const scanDirs = [
    'packages/core',
    'packages/react',
    'packages/angular',
    'packages/demos',
    'packages/test/multi-framework',
    'packages/test/visual',
  ]

  const exceptionsReadmePath = resolve(rootDir, 'packages/test/visual/exceptions/README.md')
  const registeredVisualExceptions = existsSync(exceptionsReadmePath)
    ? parseRegisteredVisualExceptions(readFileSync(exceptionsReadmePath, 'utf8'))
    : new Map()

  for (const dir of scanDirs) {
    for (const filePath of walkFiles(resolve(rootDir, dir))) {
      const relPath = relative(rootDir, filePath).replaceAll('\\', '/')
      const content = readFileSync(filePath, 'utf8')
      violations.push(...checkImportBoundaries(content, relPath))

      if (relPath.startsWith('packages/test/multi-framework/') && relPath.endsWith('.spec.ts')) {
        violations.push(...checkMultiFrameworkSpecContent(content, relPath))
      }

      if (relPath.startsWith('packages/test/visual/specs/') && relPath.endsWith('.spec.ts')) {
        violations.push(...checkVisualSpecContent(content, relPath, registeredVisualExceptions))
      }
    }
  }

  for (const pkgRel of ['packages/core', 'packages/react']) {
    const pkgPath = resolve(rootDir, pkgRel, 'package.json')
    if (existsSync(pkgPath)) {
      const pkgJson = JSON.parse(readFileSync(pkgPath, 'utf8'))
      const srcSubpaths = discoverSubpaths(resolve(rootDir, pkgRel, 'src'))
      violations.push(...checkPackageSubpathExports(pkgJson, srcSubpaths, pkgRel))
    }
  }

  return violations
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const violations = runMultiFrameworkGuards()
  if (violations.length > 0) {
    console.error('[multi-framework-guards] Testing standard guardrails failed:')
    for (const v of violations) {
      console.error(`  - ${v}`)
    }
    process.exit(1)
  }
  console.log('[multi-framework-guards] All cross-framework boundary and contract guardrails PASSED!')
}
