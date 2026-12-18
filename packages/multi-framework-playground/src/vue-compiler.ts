import { shallowRef } from 'vue'
import { ImportMapError, mappedRuntimeVersion } from './import-map'

declare const __PLAYGROUND_VUE_VERSION__: string

type Compiler = typeof import('vue/compiler-sfc')
const compilers = new Map<string, Promise<Compiler>>()

function resolveVueVersion(runtime: string | undefined, base: string) {
  const version = mappedRuntimeVersion('vue', 'vue', runtime, base)
  if (!version) {
    throw new ImportMapError('编译 .vue 文件需要 import-map.json 中的 vue 指向受支持来源的固定版本。')
  }
  return version
}

function loadVueCompiler(version: string): Promise<Compiler> {
  if (version === __PLAYGROUND_VUE_VERSION__) return import('vue/compiler-sfc')
  let promise = compilers.get(version)
  if (!promise) {
    const url = `https://cdn.jsdelivr.net/npm/@vue/compiler-sfc@${version}/dist/compiler-sfc.esm-browser.js`
    promise = import(/* @vite-ignore */ url).catch(() => {
      compilers.delete(version)
      throw new Error(`无法加载 Vue ${version} 的 SFC 编译器。`)
    })
    compilers.set(version, promise)
  }
  return promise
}

export async function createVueCompiler(sfc?: { runtime: string | undefined; base: string }) {
  const vue = await import('@vue/repl/core')
  const compiler = sfc ? shallowRef(await loadVueCompiler(resolveVueVersion(sfc.runtime, sfc.base))) : undefined

  return async (path: string, source: string) => {
    const file = new vue.File(path, source)
    // REPL reports style errors on the store. Each file needs its own store because esbuild loads files concurrently.
    const store = vue.useStore({ compiler })
    store.errors = []
    const compileErrors = await vue.compileFile(store, file)
    const errors = [...compileErrors, ...store.errors]
    if (errors.length) {
      return {
        errors: errors.map((error) => {
          const start =
            typeof error === 'object'
              ? (error as Error & { loc?: { start?: { line: number; column: number } } }).loc?.start
              : undefined
          return {
            text: String(error),
            location: { file: path, line: start?.line ?? 0, column: start ? start.column - 1 : 0 },
          }
        }),
      }
    }
    return { js: file.compiled.js, css: file.compiled.css }
  }
}
