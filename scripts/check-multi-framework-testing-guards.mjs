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

function extractEnclosingAssertionContext(execLines, overrideLine, fileLabel) {
  let startLine = Math.max(0, overrideLine - 25)
  for (let line = overrideLine; line >= 0; line -= 1) {
    if (/\b(?:test|it)\s*\(/.test(execLines[line])) {
      startLine = line
      break
    }
  }
  const endLine = Math.min(execLines.length - 1, overrideLine + 5)
  return `${fileLabel}\n${execLines.slice(startLine, endLine + 1).join('\n')}`.toLowerCase()
}

function matchesRegisteredVisualScope(scope, contextText) {
  // Scenario scope check
  if (scope.scenario && scope.scenario !== '*' && scope.scenario !== 'all') {
    const fullMatch = contextText.includes(scope.scenario)
    const partsMatch =
      hasTokenMatch(contextText, scope.component) &&
      (!scope.scenarioName || hasTokenMatch(contextText, scope.scenarioName))
    if (!fullMatch && !partsMatch) {
      return false
    }
  }

  // Framework scope check
  if (scope.framework && !['all', '*', '—', '-'].includes(scope.framework)) {
    const allowedFrameworks = scope.framework
      .split(/[,/\s]+/)
      .map((f) => f.trim())
      .filter(Boolean)
    const knownFrameworks = ['vue', 'react', 'angular']
    const referencedFrameworks = knownFrameworks.filter((fw) =>
      new RegExp(`['"\`]${fw}['"\`]`).test(contextText),
    )
    if (referencedFrameworks.length === 0) {
      return false
    }
    if (!referencedFrameworks.every((fw) => allowedFrameworks.includes(fw))) {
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
      const contextText = extractEnclosingAssertionContext(execLines, lineIdx, fileLabel)
      for (const issueRef of exceptionRefs) {
        if (registeredExceptions instanceof Map) {
          const scopes = registeredExceptions.get(issueRef)
          if (!scopes || scopes.length === 0) {
            violations.push(
              `${fileLabel}:${lineNumber}: visual exception "${issueRef}" is not registered in packages/test/visual/exceptions/README.md`,
            )
            continue
          }
          if (!scopes.some((scope) => matchesRegisteredVisualScope(scope, contextText))) {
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
