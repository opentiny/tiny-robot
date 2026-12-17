import type { PlaygroundProject } from './project-link.mjs'
import { build, initialize, type Loader, type Plugin } from 'esbuild-wasm'
import wasmURL from 'esbuild-wasm/esbuild.wasm?url'
import { componentEntry } from './component-entry'
import { importMapFile, readProjectImports } from './import-map'
import { fileExtension, type EditableExtension } from './project-files'
import { createVueCompiler } from './vue-compiler'

const loaders = {
  css: 'css',
  html: 'text',
  js: 'js',
  jsx: 'jsx',
  json: 'json',
  ts: 'ts',
  tsx: 'tsx',
  svg: 'dataurl',
} as const satisfies Record<EditableExtension, Loader>
const virtualOrigin = 'https://playground.invalid'
const componentEntryPath = 'playground:component-entry'
const vueStylePrefix = 'playground:vue-style:'
let compiler: Promise<void> | undefined

export async function compileExample({ framework, entry, componentExport, files }: PlaygroundProject, base: string) {
  const imports = readProjectImports(files[importMapFile], base, framework)
  const prefixes = Object.keys(imports)
    .filter((key) => key.endsWith('/'))
    .sort((left, right) => right.length - left.length)
  function mappedKey(name: string) {
    return Object.hasOwn(imports, name) ? name : prefixes.find((prefix) => name.startsWith(prefix))
  }

  compiler ??= initialize({ wasmURL }).catch((error) => {
    compiler = undefined
    throw error
  })
  await compiler

  const sources = new Map(Object.entries(files).map(([path, code]) => ['/' + path, code]))
  const generatedStyles = new Map<string, string>()
  const compileVue =
    framework === 'vue' && Object.keys(files).some((path) => path.endsWith('.vue'))
      ? await createVueCompiler(imports.vue, base)
      : undefined
  const virtualFiles: Plugin = {
    name: 'playground-files',
    setup({ onResolve, onLoad }) {
      if (componentExport) {
        onResolve({ filter: /^playground:component-entry$/ }, ({ kind }) =>
          kind === 'entry-point' ? { path: '/preview', namespace: 'bootstrap' } : undefined,
        )
        onLoad({ filter: /.*/, namespace: 'bootstrap' }, () => ({
          contents: componentEntry(framework, entry, componentExport),
          loader: framework === 'react' ? 'tsx' : 'ts',
        }))
      }
      onResolve({ filter: /^playground:vue-style:/ }, ({ path, importer }) => {
        return path === vueStylePrefix + importer && generatedStyles.has(path)
          ? { path, namespace: 'vue-style' }
          : { errors: [{ text: '找不到 Vue 组件的编译样式。' }] }
      })
      onLoad({ filter: /.*/, namespace: 'vue-style' }, ({ path }) => ({
        contents: generatedStyles.get(path),
        loader: 'css',
      }))
      onLoad({ filter: /.*/, namespace: 'external-style' }, ({ path }) => ({
        contents: `@import ${JSON.stringify(path)};`,
        loader: 'css',
      }))
      onLoad({ filter: /.*/, namespace: 'raw' }, ({ path }) => ({
        contents: sources.get(path),
        loader: 'text',
      }))
      onResolve({ filter: /.*/ }, ({ path, importer, kind }) => {
        const key = mappedKey(path)
        if (kind === 'import-statement' && key && new URL(imports[key]).pathname.endsWith('.css')) {
          const url = path === key ? imports[key] : new URL(path.slice(key.length), imports[key]).href
          return { path: url, namespace: 'external-style' }
        }
        if ((kind === 'import-statement' || kind === 'dynamic-import') && key) {
          return { path, external: true }
        }
        if (kind === 'import-rule' && path.startsWith('https://') && URL.canParse(path)) {
          const url = new URL(path)
          if (!url.username && !url.password) return { path: url.href, external: true }
        }

        if (kind !== 'entry-point' && !path.startsWith('.')) {
          return { errors: [{ text: `此用例不支持导入 ${path}` }] }
        }
        const sourcePath = importer.startsWith(vueStylePrefix) ? importer.slice(vueStylePrefix.length) : importer
        const target = new URL(path, virtualOrigin + (sourcePath || '/'))
        if (target.origin === virtualOrigin && target.search === '?raw' && sources.has(target.pathname)) {
          return { path: target.pathname, namespace: 'raw' }
        }
        const resolved = [
          target.pathname,
          target.pathname + '.ts',
          target.pathname + '.tsx',
          target.pathname + '.js',
          target.pathname + '.jsx',
          target.pathname + '/index.ts',
          target.pathname + '/index.js',
        ].find((name) => target.origin === virtualOrigin && sources.has(name))
        return resolved
          ? { path: resolved, namespace: 'example' }
          : { errors: [{ text: `找不到 ${path}（${importer}）` }] }
      })

      onLoad({ filter: /.*/, namespace: 'example' }, async ({ path }) => {
        const source = sources.get(path)!
        if (compileVue && path.endsWith('.vue')) {
          const result = await compileVue(path, source)
          if (result.errors) return { errors: result.errors }
          const stylePath = vueStylePrefix + path
          generatedStyles.set(stylePath, result.css)
          return {
            contents: `import ${JSON.stringify(stylePath)}\n${result.js}`,
            loader: 'js',
          }
        }
        const extension = fileExtension(path) as keyof typeof loaders
        if (!Object.hasOwn(loaders, extension)) return { errors: [{ text: `此用例不支持编辑 ${path}` }] }
        return { contents: source, loader: loaders[extension] }
      })
    },
  }

  const { outputFiles, metafile } = await build({
    entryPoints: [componentExport ? componentEntryPath : './' + entry],
    bundle: true,
    format: 'esm',
    target: 'es2022',
    jsx: 'automatic',
    tsconfigRaw: { compilerOptions: { experimentalDecorators: true } },
    outdir: '/',
    write: false,
    logLevel: 'silent',
    metafile: true,
    plugins: [virtualFiles],
  })
  const externalImports = Object.values(metafile.outputs).flatMap(({ imports }) =>
    imports.filter(({ external }) => external),
  )
  const projectDependencies = externalImports.flatMap(({ path, kind }) => {
    if (kind !== 'import-statement' && kind !== 'dynamic-import') return []
    const key = mappedKey(path)
    if (!key) return []
    const url = path === key ? imports[key] : new URL(path.slice(key.length), imports[key]).href
    return [{ name: path, url, staticImport: kind === 'import-statement' }]
  })
  return {
    js: outputFiles.find(({ path }) => path.endsWith('.js'))!.text,
    css: outputFiles.find(({ path }) => path.endsWith('.css'))?.text ?? '',
    imports,
    dependencies: projectDependencies,
    stylesheets: externalImports.filter(({ kind }) => kind === 'import-rule').map(({ path }) => path),
  }
}
