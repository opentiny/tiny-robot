import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const defaultRootDir = resolve(__dirname, '..')

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.cjs', '.vue'])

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

function stripComments(source) {
  return source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1')
}

export function extractImportSpecifiers(source, relPath = '') {
  const cleaned = stripComments(source)
  const specifiers = []
  const patterns = [
    // Side-effect imports: import 'pkg'
    /(?:^|[;\n])\s*import\s+['"]([^'"]+)['"]/gm,
    // Named / default / namespace imports & re-exports: import ... from 'pkg' / export ... from 'pkg'
    /(?:^|[;\n])\s*(?:import|export)\s+(?:type\s+)?[^;'"]*?\bfrom\s+['"]([^'"]+)['"]/gm,
    // Dynamic import() and CommonJS require()
    /\b(?:import|require)\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ]
  for (const pattern of patterns) {
    for (const match of cleaned.matchAll(pattern)) {
      specifiers.push(match[1])
    }
  }

  // Vue SFC external <script src="..."> / <style src="..."> blocks
  if (relPath.endsWith('.vue')) {
    for (const match of cleaned.matchAll(/<(?:script|style)\b[^>]*\bsrc\s*=\s*['"]([^'"]+)['"]/gi)) {
      specifiers.push(match[1])
    }
  }

  return specifiers
}

function isForbiddenPackage(specifier, forbiddenPkgs) {
  return forbiddenPkgs.some((pkg) => specifier === pkg || specifier.startsWith(`${pkg}/`))
}

/**
 * Checks a single multi-framework Playwright spec file against behavioral contract rules.
 */
export function checkMultiFrameworkSpecContent(content, fileLabel) {
  const violations = []
  const allowFrameworkDiff = /\/\/\s*@allow-framework-diff\([^)]+\)/.test(content)

  if (/\b(?:test|describe|it)\.only\s*\(/.test(content)) {
    violations.push(`${fileLabel}: must not contain .only() in multi-framework contract specs`)
  }

  if (/\bwaitForTimeout\s*\(/.test(content)) {
    violations.push(`${fileLabel}: avoid fixed waitForTimeout(); use Playwright web-first assertions instead`)
  }

  if (/['"`][^'"`]*(?:\.tr-[a-z0-9_-]+|data-v-|_ngcontent|_nghost)/i.test(content)) {
    violations.push(
      `${fileLabel}: avoid private .tr-* class selectors or framework-private attributes; prefer getByRole / aria-* / contract data-testid`,
    )
  }

  const hasFrameworkBranching =
    /\btestInfo\.project\b/.test(content) ||
    /\bproject\.name\b/.test(content) ||
    /\bproject\s*:\s*\{[^}]*\bname\b/.test(content) ||
    /getAttribute\(\s*['"]data-framework['"]\s*\)/.test(content)
  if (hasFrameworkBranching && !allowFrameworkDiff) {
    violations.push(
      `${fileLabel}: multi-framework contract spec must not branch by framework (add // @allow-framework-diff(issue#...) only for approved tracked diffs)`,
    )
  }

  // Require all multi-framework specs to use the shared harness `test` fixture so every
  // test case automatically asserts zero uncaught `pageerror` on teardown.
  const importsRawPlaywrightTest = /import\s+\{[^}]*\btest\b[^}]*\}\s+from\s+['"]@playwright\/test['"]/.test(content)
  const usesHarnessTestFixture =
    /import\s+\{[^}]*\btest\b[^}]*\}\s+from\s+['"]\.\/helpers\/harness(?:\.js|\.ts)?['"]/.test(content)

  if (importsRawPlaywrightTest || !usesHarnessTestFixture) {
    violations.push(
      `${fileLabel}: must import \`test\` from './helpers/harness' (not '@playwright/test') so every test case runs the automatic pageerror fixture`,
    )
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

  if (normalized.startsWith('packages/test/multi-framework/') || normalized.startsWith('packages/demos/')) {
    for (const spec of specifiers) {
      if (/(?:^|\/)(?:components|core|react|angular|styles|svgs|chat|kit)\/src(?:\/|$)/.test(spec)) {
        violations.push(`${normalized}: must consume public package entrypoints instead of relative src path "${spec}"`)
      }
    }
  }

  return violations
}

export function runMultiFrameworkGuards(rootDir = defaultRootDir) {
  const violations = []
  const scanDirs = [
    'packages/core',
    'packages/react',
    'packages/angular',
    'packages/demos',
    'packages/test/multi-framework',
  ]

  for (const dir of scanDirs) {
    for (const filePath of walkFiles(resolve(rootDir, dir))) {
      const relPath = relative(rootDir, filePath).replaceAll('\\', '/')
      const content = readFileSync(filePath, 'utf8')
      violations.push(...checkImportBoundaries(content, relPath))

      if (relPath.startsWith('packages/test/multi-framework/') && relPath.endsWith('.spec.ts')) {
        violations.push(...checkMultiFrameworkSpecContent(content, relPath))
      }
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
