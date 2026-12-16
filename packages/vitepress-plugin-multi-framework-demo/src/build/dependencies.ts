import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, extname, isAbsolute, join, relative, resolve, sep, win32 } from 'node:path'
import ts from 'typescript'
import { parse, type SFCTemplateBlock } from 'vue/compiler-sfc'

export type DemoSourceFile = { file: string; label: string }
export type DemoSnippet = DemoSourceFile & { files: DemoSourceFile[] }

type Reference = { name: string; kind: 'module' | 'resource' | 'stylesheet' }
type TemplateChild = NonNullable<SFCTemplateBlock['ast']>['children'][number]

const sourceExtensions = ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json']
const textExtensions = new Set([
  ...sourceExtensions,
  '.vue',
  '.css',
  '.cjs',
  '.cts',
  '.html',
  '.svg',
  '.xml',
  '.scss',
  '.sass',
  '.less',
  '.md',
  '.txt',
])
const assetAttrs: Record<string, string[]> = {
  img: ['src'],
  image: ['href', 'xlink:href'],
  use: ['href', 'xlink:href'],
  video: ['src', 'poster'],
  audio: ['src'],
  source: ['src'],
}

function inside(directory: string, path: string) {
  const offset = relative(directory, path)
  return !isAbsolute(offset) && offset !== '..' && !offset.startsWith(`..${sep}`)
}

const cssString = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/.source
const cssComment = /\/\*[\s\S]*?\*\//.source
const cssReference =
  /(?:(@import)\s+)?\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)|@import\s+(?:"([^"]*)"|'([^']*)')/.source

function cssBoundary(source: string, start: number, separator: ')' | ';') {
  const tokens = new RegExp(`${cssString}|[();]`, 'g')
  tokens.lastIndex = start
  let depth = 0
  for (let match = tokens.exec(source); match; match = tokens.exec(source)) {
    const [token] = match
    if (!depth && token === separator) return match.index
    if (token === '(') depth++
    if (token === ')') depth--
  }
  return source.length
}

function* scanCssReferences(
  source: string,
): IterableIterator<Reference & { start: number; end: number; conditions: string }> {
  // Mask comments without changing offsets or the contents of strings.
  const css = source.replace(new RegExp(`${cssComment}|${cssString}`, 'g'), (token) =>
    token.startsWith('/*') ? ' '.repeat(token.length) : token,
  )
  const pattern = new RegExp(`${cssReference}|${cssString}`, 'gi')
  for (let match = pattern.exec(css); match; match = pattern.exec(css)) {
    const [, importUrl, doubleUrl, singleUrl, bareUrl, doubleImport, singleImport] = match
    const name = doubleUrl ?? singleUrl ?? bareUrl ?? doubleImport ?? singleImport
    if (name === undefined) continue
    const stylesheet = importUrl !== undefined || doubleImport !== undefined || singleImport !== undefined
    const urlEnd = pattern.lastIndex
    const ruleEnd = stylesheet ? cssBoundary(css, urlEnd, ';') : urlEnd
    const end = stylesheet ? Math.min(ruleEnd + 1, css.length) : urlEnd
    pattern.lastIndex = end
    yield {
      name,
      kind: stylesheet ? 'stylesheet' : 'resource',
      start: match.index,
      end,
      conditions: css.slice(urlEnd, ruleEnd).trim(),
    }
  }
}

function cssReferences(source: string, output: Reference[]) {
  for (const { name, kind } of scanCssReferences(source)) output.push({ name, kind })
}

function wrapImportedStyles(source: string, conditions: string) {
  const wrappers: string[] = []
  const layer = /^layer(?:\(([^)]*)\))?(?=\s|$)/i.exec(conditions)
  if (layer) {
    wrappers.push(layer[1] ? `@layer ${layer[1]}` : '@layer')
    conditions = conditions.slice(layer[0].length).trimStart()
  }
  const supports = /^supports\(/i.exec(conditions)
  if (supports) {
    const end = cssBoundary(conditions, supports[0].length, ')')
    wrappers.push(`@supports (${conditions.slice(supports[0].length, end)})`)
    conditions = conditions.slice(end + 1).trimStart()
  }
  if (conditions) wrappers.push(`@media ${conditions}`)
  return wrappers.reduceRight((css, rule) => `${rule} {\n${css}\n}`, source)
}

export function rewriteCssReferences(source: string, resolveReference: (reference: Reference) => string | undefined) {
  let rewritten = ''
  let offset = 0
  for (const { name, kind, start, end, conditions } of scanCssReferences(source)) {
    if (isExternalResource(name)) continue
    const replacement = resolveReference({ name, kind })
    if (replacement === undefined) continue
    rewritten += source.slice(offset, start)
    rewritten +=
      kind === 'stylesheet' ? wrapImportedStyles(replacement, conditions) : `url(${JSON.stringify(replacement)})`
    offset = end
  }
  return rewritten + source.slice(offset)
}

function isExternalResource(name: string) {
  return (
    !name ||
    name.startsWith('#') ||
    name.startsWith('//') ||
    (/^[a-z][a-z\d+.-]*:/i.test(name) && !/^file:/i.test(name) && !win32.isAbsolute(name))
  )
}

export function usesBundledStyles(styles: string) {
  const references: Reference[] = []
  cssReferences(styles, references)
  return references.some(({ name }) => !isExternalResource(name))
}

function jsxAsset(node: ts.Node) {
  if (!ts.isJsxAttribute(node) || !node.initializer || !ts.isStringLiteral(node.initializer)) return
  const tag = node.parent.parent.tagName
  if (ts.isIdentifier(tag) && ts.isIdentifier(node.name) && assetAttrs[tag.text]?.includes(node.name.text)) {
    return node.initializer
  }
}

export function rewriteJsxAssets(file: string, source: string) {
  if (!/\.[jt]sx$/.test(file)) return source
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const assets: ts.StringLiteral[] = []

  function visit(node: ts.Node) {
    const asset = jsxAsset(node)
    if (asset && !isExternalResource(asset.text)) assets.push(asset)
    ts.forEachChild(node, visit)
  }

  visit(ast)
  for (const asset of assets.reverse()) {
    const path = asset.text.startsWith('.') ? asset.text : `./${asset.text}`
    source =
      source.slice(0, asset.getStart(ast)) +
      `{new URL(${JSON.stringify(path)}, import.meta.url).href}` +
      source.slice(asset.end)
  }
  return source
}

function templateReferences(nodes: TemplateChild[], output: Reference[]) {
  for (const node of nodes) {
    if (!('tag' in node)) continue
    for (const prop of node.props) {
      if ('value' in prop && prop.value && assetAttrs[node.tag]?.includes(prop.name)) {
        output.push({ name: prop.value.content, kind: 'resource' })
      }
    }
    templateReferences(node.children, output)
  }
}

function scriptReferences(file: string, source: string, output: Reference[], scriptKind?: ts.ScriptKind) {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, scriptKind)

  function add(node: ts.Node | undefined, kind: Reference['kind']) {
    if (node && ts.isStringLiteralLike(node)) output.push({ name: node.text, kind })
  }

  function visit(node: ts.Node) {
    add(jsxAsset(node), 'resource')
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) add(node.moduleSpecifier, 'module')
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      add(node.moduleReference.expression, 'module')
    }
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) add(node.argument.literal, 'module')

    if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(ast) === 'require') {
        if (!node.arguments[0] || !ts.isStringLiteralLike(node.arguments[0])) {
          throw new Error(`Demo 的动态导入须使用字符串字面量：${file}`)
        }
        add(node.arguments[0], 'module')
      }
      if (node.expression.getText(ast) === 'import.meta.glob') {
        throw new Error(`Demo 请使用明确的文件导入：${file}`)
      }
    }

    if (
      ts.isNewExpression(node) &&
      node.expression.getText(ast) === 'URL' &&
      node.arguments?.[1]?.getText(ast) === 'import.meta.url'
    ) {
      if (!ts.isStringLiteralLike(node.arguments[0])) {
        throw new Error(`Demo 的资源 URL 须使用字符串字面量：${file}`)
      }
      add(node.arguments[0], 'resource')
    }

    if (ts.isDecorator(node) && ts.isCallExpression(node.expression)) {
      for (const argument of node.expression.arguments) {
        if (!ts.isObjectLiteralExpression(argument)) continue
        for (const property of argument.properties) {
          if (!ts.isPropertyAssignment(property)) continue
          const name = property.name.getText(ast).replace(/^['"]|['"]$/g, '')
          if (name === 'templateUrl' || name === 'styleUrl') add(property.initializer, 'resource')
          if (name === 'styleUrls' && ts.isArrayLiteralExpression(property.initializer)) {
            for (const item of property.initializer.elements) add(item, 'resource')
          }
          if (name === 'styles') {
            const values = ts.isArrayLiteralExpression(property.initializer)
              ? property.initializer.elements
              : [property.initializer]
            for (const value of values) {
              if (ts.isStringLiteralLike(value)) cssReferences(value.text, output)
            }
          }
        }
      }
    }

    ts.forEachChild(node, visit)
  }

  visit(ast)
}

function references(file: string) {
  const extension = extname(file)
  const output: Reference[] = []
  if (extension === '.vue') {
    const { descriptor } = parse(readFileSync(file, 'utf8'), { filename: file })
    for (const script of [descriptor.script, descriptor.scriptSetup]) {
      if (!script) continue
      if (script.src) output.push({ name: script.src, kind: 'resource' })
      const kind =
        script.lang === 'tsx' ? ts.ScriptKind.TSX : script.lang === 'jsx' ? ts.ScriptKind.JSX : ts.ScriptKind.TS
      scriptReferences(file, script.content, output, kind)
    }
    for (const style of descriptor.styles) {
      if (style.src) output.push({ name: style.src, kind: 'resource' })
      cssReferences(style.content, output)
    }
    if (descriptor.template?.src) output.push({ name: descriptor.template.src, kind: 'resource' })
    templateReferences(descriptor.template?.ast?.children ?? [], output)
  } else if (/^\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(extension)) {
    scriptReferences(file, readFileSync(file, 'utf8'), output)
  } else if (/^\.(?:css|scss|sass|less)$/.test(extension)) {
    cssReferences(readFileSync(file, 'utf8'), output)
  }
  return output
}

export function createDemoFileScope(caseDir: string, examplesDir: string) {
  const canonicalCase = realpathSync(caseDir)
  const canonicalExamples = realpathSync(examplesDir)

  function checkPath(path: string, importer: string, reference: string, root = caseDir, examples = examplesDir) {
    if (inside(root, path)) return
    const scope = inside(examples, path) ? '示例根目录内、当前用例目录外' : '示例根目录外'
    throw new Error(`Demo 引用了${scope}的文件：${reference}（${importer}）`)
  }

  function checkFile(file: string, importer = file, reference = file) {
    checkPath(file, importer, reference)
    const canonicalFile = realpathSync(file)
    checkPath(canonicalFile, importer, reference, canonicalCase, canonicalExamples)
    const segments = relative(caseDir, file).split(sep)
    if (canonicalFile !== join(canonicalCase, ...segments)) {
      throw new Error(`Demo 请引用用例目录中的实际文件：${reference}（${importer}）`)
    }
    if (
      !statSync(canonicalFile).isFile() ||
      segments.some((segment) => segment.startsWith('.') || segment === 'node_modules')
    ) {
      throw new Error(`Demo 请引用用例目录中的普通文件：${reference}（${importer}）`)
    }
    return segments.join('/')
  }

  return { checkPath, checkFile }
}

export function demoFiles(entry: string, caseDir: string, examplesDir: string, styles: string): string[] {
  const visited = new Set<string>([entry])
  const files: string[] = []
  const scope = createDemoFileScope(caseDir, examplesDir)

  function follow({ name, kind }: Reference, importer: string) {
    if (!name || (kind !== 'module' && isExternalResource(name))) return

    const value = name.split(/[?#]/)[0]
    if (value === '@multi-framework-demo/registry') {
      throw new Error(`Demo 引用了示例根目录内、当前用例目录外的注册表：${name}（${importer}）`)
    }
    const bareSpecifier = /^(?:@[^/]+\/)?[a-z\d_][\w./-]*$/i.test(value)
    if (kind === 'module' && bareSpecifier) return
    if (/^file:/i.test(value) || (win32.isAbsolute(value) && !isAbsolute(value))) {
      throw new Error(`Demo 引用了示例根目录外的文件：${name}（${importer}）`)
    }
    if (/^[@~]\//.test(value) || !value) {
      throw new Error(`Demo 的本地文件须使用相对路径：${name}（${importer}）`)
    }
    const path = resolve(dirname(importer), value)
    scope.checkPath(path, importer, name)
    if (isAbsolute(value)) throw new Error(`Demo 的本地文件须使用相对路径：${name}（${importer}）`)

    const candidates =
      kind === 'module'
        ? [
            path,
            ...sourceExtensions.map((extension) => path + extension),
            ...sourceExtensions.map((extension) => join(path, 'index' + extension)),
            ...(path.endsWith('.js') ? [path.slice(0, -3) + '.ts', path.slice(0, -3) + '.tsx'] : []),
            ...(path.endsWith('.mjs') ? [path.slice(0, -4) + '.mts'] : []),
            ...(path.endsWith('.jsx') ? [path.slice(0, -4) + '.tsx'] : []),
            ...(path.endsWith('.cjs') ? [path.slice(0, -4) + '.cts'] : []),
          ]
        : [path]
    const file = candidates.find((candidate) => existsSync(candidate) && statSync(candidate).isFile())
    if (!file && kind === 'stylesheet' && bareSpecifier) return
    if (!file) throw new Error(`找不到 Demo 引用的文件：${name}（${importer}）`)

    const label = scope.checkFile(file, importer, name)
    if (visited.has(file)) return

    visited.add(file)
    if (textExtensions.has(extname(file))) files.push(label)
    for (const dependency of references(file)) follow(dependency, file)
  }

  for (const reference of references(entry)) follow(reference, entry)
  const styleFile = join(caseDir, 'styles.css')
  const styleDependencies: Reference[] = []
  cssReferences(styles, styleDependencies)
  for (const dependency of styleDependencies) follow(dependency, styleFile)
  return files.sort((a, b) => a.localeCompare(b))
}
