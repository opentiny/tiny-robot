import { dirname, extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rewriteCssAssetUrls } from './dependencies.js'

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
    host.readResource = (filename) => {
      const content = host.readFile(filename)
      if (content === undefined) throw new Error(`找不到 Angular 示例资源：${filename}`)
      if (extname(filename) !== '.css') return content

      // Angular inlines component styles into JS, where Vite cannot resolve CSS URLs.
      return rewriteCssAssetUrls(content, (name) => {
        const [path] = name.split(/[?#]/, 1)
        return publishAsset(resolve(dirname(filename), path)) + name.slice(path.length)
      })
    }
    host.writeFile = (fileName, data, writeByteOrderMark) => {
      output.set(resolve(fileName), writeByteOrderMark ? `\ufeff${data}` : data)
    }

    const { diagnostics } = performCompilation({ rootNames: angularFiles, options, host, emitFlags })
    if (exitCodeFromResult(diagnostics)) throw new Error(formatDiagnostics(diagnostics))
  }

  return output
}
