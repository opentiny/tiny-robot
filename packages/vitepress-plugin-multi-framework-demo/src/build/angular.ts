import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rewriteCssReferences } from './dependencies.js'

const configPath = fileURLToPath(new URL('./tsconfig.angular.json', import.meta.url))

export async function compileAngular(
  generatedDir: string,
  outDir: string,
  angularFiles: string[],
  publishAsset: (file: string) => string,
) {
  const output = new Map<string, string>()

  if (angularFiles.length) {
    const { createCompilerHost, exitCodeFromResult, formatDiagnostics, performCompilation, readConfiguration } =
      await import('@angular/compiler-cli').catch((error: NodeJS.ErrnoException) => {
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
    const { options, errors, emitFlags } = readConfiguration(configPath, {
      rootDir: generatedDir,
      outDir,
      noEmitOnError: true,
    })
    if (exitCodeFromResult(errors)) throw new Error(formatDiagnostics(errors))

    const host = createCompilerHost({ options })
    function readResource(filename: string) {
      const content = host.readFile(filename)
      if (content === undefined) throw new Error(`找不到 Angular 示例资源：${filename}`)
      return content
    }

    function readStylesheet(filename: string, importing = new Set<string>()): string {
      filename = resolve(filename)
      if (importing.has(filename)) return ''
      importing.add(filename)
      const [component, example] = relative(generatedDir, filename).split(sep)
      const caseDir = join(generatedDir, component, example ?? '')
      try {
        // Inline local imports before Angular scopes the component's styles.
        return rewriteCssReferences(readResource(filename), ({ name, kind }) => {
          const [path] = name.split(/[?#]/, 1)
          const file = resolve(dirname(filename), path)
          if (!file.startsWith(caseDir + sep) || !caseDir.startsWith(generatedDir + sep)) {
            throw new Error(`Angular 示例样式引用了当前用例目录外的文件：${name}（${filename}）`)
          }
          if (kind === 'stylesheet') {
            return host.fileExists(file) ? readStylesheet(file, importing) : undefined
          }
          return publishAsset(file) + name.slice(path.length)
        })
      } finally {
        importing.delete(filename)
      }
    }

    host.readResource = (filename) => (extname(filename) === '.css' ? readStylesheet(filename) : readResource(filename))
    host.writeFile = (fileName, data, writeByteOrderMark) => {
      output.set(resolve(fileName), writeByteOrderMark ? `\ufeff${data}` : data)
    }

    const { diagnostics } = performCompilation({ rootNames: angularFiles, options, host, emitFlags })
    if (exitCodeFromResult(diagnostics)) throw new Error(formatDiagnostics(diagnostics))
  }

  return output
}
