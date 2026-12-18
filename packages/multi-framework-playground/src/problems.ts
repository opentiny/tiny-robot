import type { BuildFailure } from 'esbuild-wasm'
import { ImportMapError, importMapFile } from './import-map'

export type Problem = {
  kind: '编译错误' | '运行错误'
  text: string
  file?: string
  line?: number
  column?: number
}

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { ignoreBOM: true })

export function compilationProblems(error: unknown, files: Record<string, string>): Problem[] {
  if (error instanceof ImportMapError) {
    return [{ kind: '编译错误', text: error.message, file: importMapFile, line: 1, column: 0 }]
  }
  const messages = (error as Partial<BuildFailure> | null)?.errors
  if (!messages?.length) {
    return [{ kind: '编译错误', text: error instanceof Error ? error.message : String(error) }]
  }
  return messages.map(({ text, location, detail }) => {
    if (detail instanceof ImportMapError) {
      return { kind: '编译错误', text: detail.message, file: importMapFile, line: 1, column: 0 }
    }
    const file = location?.file.replace(/^example:/, '').replace(/^\//, '')
    // esbuild provides UTF-8 byte offsets when it attaches source text. Adapter diagnostics already use UTF-16.
    const column = location?.lineText
      ? decoder.decode(encoder.encode(location.lineText).subarray(0, location.column)).length
      : location?.column
    return {
      kind: '编译错误',
      text,
      file: file && Object.hasOwn(files, file) ? file : undefined,
      line: location?.line,
      column,
    }
  })
}
