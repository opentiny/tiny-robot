import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const configPath = fileURLToPath(new URL('./tsconfig.angular.json', import.meta.url))

export async function compileAngular(generatedDir: string, outDir: string, angularFiles: string[]) {
  const output = new Map<string, string>()

  if (angularFiles.length) {
    const { createCompilerHost, exitCodeFromResult, formatDiagnostics, performCompilation, readConfiguration } =
      await import('@angular/compiler-cli')
    const { options, errors, emitFlags } = readConfiguration(configPath, {
      rootDir: generatedDir,
      outDir,
      noEmitOnError: true,
    })
    if (exitCodeFromResult(errors)) throw new Error(formatDiagnostics(errors))

    const host = createCompilerHost({ options })
    host.writeFile = (fileName, data, writeByteOrderMark) => {
      output.set(resolve(fileName), writeByteOrderMark ? `\ufeff${data}` : data)
    }

    const { diagnostics } = performCompilation({ rootNames: angularFiles, options, host, emitFlags })
    if (exitCodeFromResult(diagnostics)) throw new Error(formatDiagnostics(diagnostics))
  }

  return output
}
