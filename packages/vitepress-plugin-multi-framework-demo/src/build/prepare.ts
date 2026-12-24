import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import ts from 'typescript'
import type { Framework } from '../frameworks.js'
import {
  createDemoFileScope,
  demoFiles,
  rewriteJsxAssets,
  usesBundledStyles,
  type DemoSnippet,
} from './dependencies.js'
import type { GeneratedContent } from './generated-files.js'

const styleMarker = /^([ \t]*)\/\* @example-styles \*\/$/m
const extensions = [
  ['vue', '.vue'],
  ['react', '.tsx'],
  ['angular', '.component.ts'],
] as const satisfies ReadonlyArray<readonly [Framework, string]>

function directories(path: string) {
  return readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort()
}

function readStyles(path: string, checkFile: (file: string) => string) {
  const filename = join(path, 'styles.css')
  if (!existsSync(filename)) return ''
  checkFile(filename)
  return readFileSync(filename, 'utf8').trim()
}

function namedExport(filename: string) {
  return filename
    .replace(/\.(?:tsx|component\.ts)$/, '')
    .split(/[._-]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

function demoLoader(framework: Framework, directory: string, filename: string) {
  const path =
    framework === 'angular'
      ? `../.angular/${directory}/${filename.replace(/\.ts$/, '.js')}`
      : `./${directory}/${filename}`
  const access =
    framework === 'vue' ? 'module.default' : `module.default ?? module[${JSON.stringify(namedExport(filename))}]`
  return `() => import(${JSON.stringify(path)}).then((module) => ${access})`
}

function validateExports(inputs: string[]) {
  if (!inputs.length) return
  const program = ts.createProgram(inputs, {
    allowJs: true,
    jsx: ts.JsxEmit.Preserve,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    noLib: true,
    types: [],
  })
  const checker = program.getTypeChecker()

  function hasRuntimeExport(module: ts.Symbol, name: string, visited = new Set<ts.Symbol>()): boolean {
    if (visited.has(module)) return false
    visited.add(module)

    const namespace = checker.getTypeOfSymbol(module)
    if (checker.getPropertyOfType(namespace, name)) return true
    if (name === 'default') return false

    const explicitExport = module.exports?.get(ts.escapeLeadingUnderscores(name))
    // An erased type-only export does not shadow a runtime star export.
    if (explicitExport && !explicitExport.getDeclarations()?.every(ts.isTypeOnlyExportDeclaration)) return false

    // A barrel reached first through a type-only star can hide a second, ordinary star
    // in the checker's namespace type. Follow ordinary stars to recover that value path.
    for (const declaration of module.getDeclarations() ?? []) {
      const body = ts.isModuleDeclaration(declaration) ? declaration.body : declaration
      if (!body || (!ts.isSourceFile(body) && !ts.isModuleBlock(body))) continue
      for (const statement of body.statements) {
        if (
          ts.isExportDeclaration(statement) &&
          !statement.exportClause &&
          !statement.isTypeOnly &&
          statement.moduleSpecifier
        ) {
          const target = checker.getSymbolAtLocation(statement.moduleSpecifier)
          if (target && hasRuntimeExport(target, name, visited)) return true
        }
      }
    }
    return false
  }

  for (const input of inputs) {
    const source = program.getSourceFile(input)
    const symbol = source && checker.getSymbolAtLocation(source)
    const name = namedExport(input.split(/[\\\\/]/).at(-1)!)
    const hasComponent = symbol && (hasRuntimeExport(symbol, 'default') || hasRuntimeExport(symbol, name))
    if (!hasComponent) {
      const framework = input.endsWith('.tsx') ? 'React' : 'Angular'
      throw new Error(`${framework} 示例 ${input} 缺少默认导出或命名导出 ${name}`)
    }
  }
}

function copyUseCaseFiles(source: string, output: string, files: Map<string, GeneratedContent>) {
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue

    const input = join(source, entry.name)
    const target = join(output, entry.name)
    if (entry.isDirectory()) copyUseCaseFiles(input, target, files)
    if (entry.isFile() && !files.has(target)) {
      const content = /\.[jt]sx$/.test(input)
        ? rewriteJsxAssets(input, readFileSync(input, 'utf8'))
        : readFileSync(input)
      files.set(target, content)
    }
  }
}

export function demoRegistryPath(examplesDir: string) {
  return join(examplesDir, '.generated', 'registry.ts')
}

export type PlaygroundExample = { entry: string; files: Record<string, string> }

export function collectPlaygroundExamples(examplesDir: string, examples: readonly string[]) {
  return Object.fromEntries(prepareExamples(examplesDir, true, examples).playground)
}

export function prepareExamples(examplesDir: string, autoRegister = true, playgroundExamples: readonly string[] = []) {
  const files = new Map<string, GeneratedContent>()
  const snippets = new Map<string, DemoSnippet>()
  const angularFiles: string[] = []
  const inputsToValidate: string[] = []
  const registered = new Map<string, string>()
  const entries: string[] = []
  const playground = new Map<string, Partial<Record<Framework, PlaygroundExample>>>()

  for (const component of directories(examplesDir)) {
    const componentPath = join(examplesDir, component)

    for (const example of directories(componentPath)) {
      const examplePath = join(componentPath, example)
      const id = component + '-' + example
      const includePlayground = playgroundExamples.includes(id)
      const { checkFile } = createDemoFileScope(examplePath, examplesDir)
      const styles = readStyles(examplePath, checkFile)
      const names = new Map<Framework, string>()

      for (const filename of readdirSync(examplePath).sort()) {
        const match = extensions.find(([, extension]) => filename.endsWith(extension))
        if (!match) continue
        const [framework] = match
        const previous = names.get(framework)
        if ((autoRegister || includePlayground) && previous) {
          throw new Error(`示例 ${examplePath} 有多个 ${framework} 入口：${previous}、${filename}`)
        }
        names.set(framework, filename)

        const input = join(examplePath, filename)
        checkFile(input)
        const source = readFileSync(input, 'utf8')
        if (styles && !styleMarker.test(source)) throw new Error(`缺少示例样式标记：${input}`)
        const importStyles = framework !== 'vue' && usesBundledStyles(styles)
        const css = framework === 'vue' ? styles : styles.replace(/\\|`|\$\{/g, '\\$&')
        const inline = source.replace(styleMarker, (_marker, indent: string) =>
          css
            .split('\n')
            .map((line) => (line ? indent + line : ''))
            .join('\n'),
        )
        const styleBlock =
          framework === 'react'
            ? /^[ \t]*<style>\{`\s*\/\* @example-styles \*\/\s*`\}<\/style>[ \t]*\r?\n/m
            : /^[ \t]*styles:\s*`\s*\/\* @example-styles \*\/\s*`,?[ \t]*\r?\n/m
        const prepared = importStyles
          ? `import './styles.css'\n${source.replace(styleBlock.test(source) ? styleBlock : styleMarker, '')}`
          : inline
        const output = join(component, example, filename)
        files.set(output, rewriteJsxAssets(input, prepared))
        const dependencies = demoFiles(input, examplePath, examplesDir, styles)
        if (importStyles && !dependencies.includes('styles.css')) dependencies.push('styles.css')
        snippets.set(input, {
          file: output,
          label: filename,
          files: dependencies.map((label) => ({ file: join(component, example, label), label })),
        })
        if (framework === 'angular') angularFiles.push(output)
        if (autoRegister && framework !== 'vue') inputsToValidate.push(input)
      }

      if (!names.size) continue
      copyUseCaseFiles(examplePath, join(component, example), files)
      if (!autoRegister && !includePlayground) continue

      const previous = registered.get(id)
      if (previous) throw new Error(`示例 ID ${id} 重复：${previous}、${examplePath}`)
      registered.set(id, examplePath)
      if (includePlayground) {
        const sources: Partial<Record<Framework, PlaygroundExample>> = {}
        for (const [framework, filename] of names) {
          const snippet = snippets.get(join(examplePath, filename))!
          sources[framework] = {
            entry: snippet.label,
            files: Object.fromEntries(
              [snippet, ...snippet.files].map(({ file, label }) => {
                const source = files.get(file)!
                return [label, typeof source === 'string' ? source : Buffer.from(source).toString('utf8')]
              }),
            ),
          }
        }
        playground.set(id, sources)
      }
      if (autoRegister) {
        const loaders = Array.from(
          names,
          ([framework, filename]) =>
            `    ${framework}: ${demoLoader(framework, posix.join(component, example), filename)},`,
        )
        entries.push(`  ${JSON.stringify(id)}: {\n${loaders.join('\n')}\n  },`)
      }
    }
  }

  validateExports(inputsToValidate)
  for (const id of playgroundExamples) {
    if (!playground.has(id)) throw new Error(`找不到 Playground 示例：${id}`)
  }

  const registry = autoRegister ? `export const examples = {\n${entries.join('\n')}\n}\n` : undefined
  const exampleIds = autoRegister ? [...registered.keys()] : []
  return { files, angularFiles, snippets, registry, playground, exampleIds }
}
