import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { rewriteCssReferences, scanCssReferences, splitReferencePath } from './dependencies.js'

const stylesheetMarker = '--multi-framework-demo-styles-'
const stylesheetBoundary = /^\s*@layer\s+(--multi-framework-demo-styles-\d+)\s*;/gm

function renderStylesheet(css: string, importedSheets: ReadonlyMap<string, string>, imported = false): string {
  const parts: string[] = []
  let offset = 0
  for (const { name, kind, start, targetEnd } of scanCssReferences(css)) {
    const sheet = kind === 'stylesheet' ? importedSheets.get(name) : undefined
    let url: string
    if (sheet !== undefined) {
      const child = renderStylesheet(sheet, importedSheets, true)
      // Leave Angular's component ID placeholder visible to its runtime style shim.
      url = `("data:text/css;charset=utf-8," + globalThis.encodeURIComponent(${child}).replaceAll("%25COMP%25", "%COMP%"))`
    } else if (imported && name && !/^[a-z][a-z\d+.-]*:/i.test(name)) {
      // Imported data URLs have no base for resolving assets or protocol-relative imports.
      url = `new globalThis.URL(${JSON.stringify(name)}, globalThis.document.baseURI).href`
    } else {
      continue
    }
    const directive = kind === 'stylesheet' ? '@import ' : ''
    parts.push(
      JSON.stringify(css.slice(offset, start) + directive + 'url('),
      `globalThis.JSON.stringify(${url})`,
      JSON.stringify(')'),
    )
    offset = targetEnd
  }
  parts.push(JSON.stringify(css.slice(offset)))
  return parts.join(' + ')
}

function restoreStyleImports(filename: string, code: string) {
  if (!code.includes(stylesheetMarker) || !filename.endsWith('.js')) return code
  const source = ts.createSourceFile(filename, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  const replacements: { start: number; end: number; value: string }[] = []
  function visit(node: ts.Node) {
    if (
      ts.isStringLiteral(node) &&
      ts.isArrayLiteralExpression(node.parent) &&
      ts.isPropertyAssignment(node.parent.parent) &&
      node.parent.parent.name.getText(source) === 'styles' &&
      node.text.includes(stylesheetMarker)
    ) {
      const [parent, ...imports] = node.text.split(stylesheetBoundary)
      if (imports.length) {
        const sheets = new Map<string, string>()
        for (let index = 0; index < imports.length; index += 2) sheets.set(imports[index], imports[index + 1])
        replacements.push({ start: node.getStart(source), end: node.getEnd(), value: renderStylesheet(parent, sheets) })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  for (const { start, end, value } of replacements.reverse()) code = code.slice(0, start) + value + code.slice(end)
  return code
}

const configPath = fileURLToPath(new URL('./tsconfig.angular.json', import.meta.url))

export async function compileAngular(
  generatedDir: string,
  outDir: string,
  angularFiles: string[],
  publishAsset: (file: string) => string,
) {
  const output = new Map<string, string>()

  if (angularFiles.length) {
    const {
      createCompilerHost,
      createProgram,
      defaultGatherDiagnostics,
      exitCodeFromResult,
      formatDiagnostics,
      readConfiguration,
    } = await import('@angular/compiler-cli').catch((error: NodeJS.ErrnoException) => {
      if (
        error.code === 'ERR_MODULE_NOT_FOUND' &&
        error.message.startsWith("Cannot find package '@angular/compiler-cli'")
      ) {
        throw new Error('缺少 Angular 构建依赖 @angular/compiler-cli。请安装与 Angular 运行时版本一致的编译器。', {
          cause: error,
        })
      }
      throw error
    })
    function checkDiagnostics(diagnostics: readonly ts.Diagnostic[]) {
      if (exitCodeFromResult(diagnostics)) throw new Error(formatDiagnostics(diagnostics))
    }

    const sourceRoot = resolve(generatedDir)
    const { options, errors, emitFlags } = readConfiguration(configPath, {
      rootDir: sourceRoot,
      outDir,
      noEmitOnError: true,
    })
    checkDiagnostics(errors)

    const host = createCompilerHost({ options })
    function readResource(filename: string) {
      const content = host.readFile(filename)
      if (content === undefined) throw new Error(`找不到 Angular 示例资源：${filename}`)
      return content
    }

    let nextStyle = 0
    function rewriteStylesheet(filename: string, content: string): string {
      const importedSheets = new Map<string, string>()
      const importing = new Set<string>()
      const [component, example] = relative(sourceRoot, filename).split(sep)
      const caseDir = join(sourceRoot, component, example ?? '')

      function read(file: string, source?: string): string {
        if (importing.has(file)) return ''
        importing.add(file)
        try {
          return rewriteCssReferences(source ?? readResource(file), (reference) => {
            const { name, kind } = reference
            const { path, suffix } = splitReferencePath(reference)
            const dependency = resolve(dirname(file), path)
            if (!dependency.startsWith(caseDir + sep) || !caseDir.startsWith(sourceRoot + sep)) {
              throw new Error(`Angular 示例样式引用了当前用例目录外的文件：${name}（${file}）`)
            }
            if (kind === 'stylesheet') {
              if (!host.fileExists(dependency)) return
              const marker = stylesheetMarker + nextStyle++
              importedSheets.set(marker, read(dependency))
              return marker
            }
            return publishAsset(dependency) + suffix
          })
        } finally {
          importing.delete(file)
        }
      }

      const primary = read(filename, content)
      // Angular scopes all sheets in one pass. Split the compiled styles back into
      // their original imports so the browser applies native import order and conditions.
      const imports = [...importedSheets].map(([marker, content]) => `@layer ${marker};\n${content}`)
      return [primary, ...imports].join('\n')
    }

    host.readResource = readResource
    host.transformResource = async (content, { containingFile, resourceFile }) => {
      if (resourceFile !== null && extname(resourceFile) !== '.css') return null
      const filename = resolve(resourceFile ?? containingFile)
      if (!filename.startsWith(sourceRoot + sep)) return null
      return { content: rewriteStylesheet(filename, content) }
    }
    host.writeFile = (fileName, data, writeByteOrderMark) => {
      const code = restoreStyleImports(fileName, data)
      output.set(resolve(fileName), writeByteOrderMark ? `\ufeff${code}` : code)
    }

    const program = createProgram({ rootNames: angularFiles, options, host })
    await program.loadNgStructureAsync()
    checkDiagnostics(defaultGatherDiagnostics(program))
    checkDiagnostics(program.emit({ emitFlags }).diagnostics)
  }

  return output
}
