import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { parse } from 'es-module-lexer/js'
import { parseAst } from 'vite'
import { echartsPreset, tinyRobotPreset } from './dependency-presets.mjs'

const packageDir = fileURLToPath(new URL('../', import.meta.url))
const outdir = resolve(packageDir, 'vendor/dependencies')
const modulePrefix = 'https://playground.invalid/dependencies/'
const release = 'tinyrobot-playground-release'

function name(node) {
  return node.name ?? node.value
}

async function releaseEntries() {
  const barrel = fileURLToPath(import.meta.resolve(release))
  const manifest = JSON.parse(await readFile(fileURLToPath(import.meta.resolve(release + '/package.json')), 'utf8'))
  const sideEffects = manifest.sideEffects
  if (sideEffects !== false && !(Array.isArray(sideEffects) && sideEffects.every((path) => path.endsWith('.css')))) {
    return { barrel, manifest, facades: {} }
  }
  const { body } = parseAst(await readFile(barrel, 'utf8'))
  const bindings = new Map()
  const groups = new Map()
  for (const statement of body) {
    if (statement.type !== 'ImportDeclaration' || !/^\.\/[\w-]+\/index\.js$/.test(statement.source.value)) continue
    for (const specifier of statement.specifiers) {
      if (specifier.type === 'ImportNamespaceSpecifier') continue
      bindings.set(specifier.local.name, {
        source: statement.source.value,
        imported: specifier.type === 'ImportDefaultSpecifier' ? 'default' : name(specifier.imported),
      })
    }
  }
  for (const statement of body) {
    if (statement.type !== 'ExportNamedDeclaration' || statement.source) continue
    for (const specifier of statement.specifiers) {
      const binding = bindings.get(name(specifier.local))
      if (!binding) continue
      const group = groups.get(binding.source) ?? []
      group.push({ name: name(specifier.exported), imported: binding.imported })
      groups.set(binding.source, group)
    }
  }
  const facades = Object.fromEntries(
    [...groups].map(([source, exports]) => ['tinyrobot-' + source.split('/')[1], { source, exports }]),
  )
  return { barrel, manifest, facades }
}

export async function prepareDependencies() {
  const { barrel, manifest, facades } = await releaseEntries()
  const { metafile, outputFiles } = await build({
    absWorkingDir: packageDir,
    entryPoints: { echarts: 'echarts', ...Object.fromEntries(Object.keys(facades).map((id) => [id, 'facade:' + id])) },
    outdir,
    entryNames: '[name]-[hash]',
    chunkNames: 'chunk-[hash]',
    publicPath: modulePrefix.slice(0, -1),
    external: ['@opentiny/vue', ...Object.keys(manifest.peerDependencies)],
    bundle: true,
    splitting: true,
    format: 'esm',
    target: 'es2022',
    define: { 'process.env.NODE_ENV': '"production"' },
    minify: true,
    metafile: true,
    write: false,
    plugins: [
      {
        name: 'published-component-exports',
        setup({ onResolve, onLoad }) {
          onResolve({ filter: /^facade:/ }, ({ path }) => ({ path: path.slice(7), namespace: 'facade' }))
          onLoad({ filter: /.*/, namespace: 'facade' }, ({ path }) => {
            const { source, exports } = facades[path]
            return {
              contents:
                'export { ' +
                exports.map(({ name, imported }) => imported + ' as ' + name).join(', ') +
                ' } from ' +
                JSON.stringify(source),
              resolveDir: dirname(barrel),
            }
          })
        },
      },
    ],
  })

  const entryIds = {}
  const modules = {}
  const assets = []
  const outputs = new Map(Object.entries(metafile.outputs).map(([path, info]) => [resolve(packageDir, path), info]))
  for (const output of outputFiles) {
    if (!output.path.endsWith('.js')) continue
    const { entryPoint, cssBundle } = outputs.get(output.path)
    if (cssBundle) continue
    const module = modulePrefix + relative(outdir, output.path)
    const imports = parse(output.text, module)[0]
    // Only publish modules that can run from data URLs.
    if (imports.some(({ n, d, at }) => !n || d !== -1 || at || n.startsWith('.'))) continue
    const digest = createHash('sha256').update(output.contents).digest('hex')
    const path = 'vendor/dependencies/' + digest + '.mjs'
    modules[module] = { path, digest, imports: [...new Set(imports.map(({ n }) => n))] }
    if (entryPoint?.startsWith('facade:')) entryIds[entryPoint.slice(7)] = module
    else if (entryPoint) entryIds.echarts = module
    assets.push([path, output.text])
  }
  const echartsVersion = JSON.parse(
    await readFile(fileURLToPath(import.meta.resolve('echarts/package.json')), 'utf8'),
  ).version
  return {
    assets,
    manifest: {
      modules,
      aliases: entryIds.echarts
        ? {
            [echartsPreset(echartsVersion)]: {
              module: entryIds.echarts,
              whenImported: ['@opentiny/vue', '@opentiny/tiny-robot', '@opentiny/tiny-robot-chat'],
            },
          }
        : {},
      tinyRobot: {
        version: manifest.version,
        pinned: tinyRobotPreset(manifest.version),
        latest: tinyRobotPreset('latest'),
        exports: Object.fromEntries(
          Object.entries(facades).flatMap(([group, { exports }]) =>
            entryIds[group] ? exports.map(({ name }) => [name, entryIds[group]]) : [],
          ),
        ),
      },
    },
  }
}
