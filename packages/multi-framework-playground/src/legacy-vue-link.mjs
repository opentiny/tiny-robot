import { parse as parseImports } from 'es-module-lexer/js'
import { availablePath } from '../scripts/file-path.mjs'
import { isProjectPath, maxLinkLength, maxSourceBytes, readCompressedJson } from './project-link.mjs'
import { createVueDemoProject } from '../scripts/vue-demo.mjs'

const versionPattern = /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/
const tinyRobotModule = /^https:\/\/cdn\.jsdelivr\.net\/npm\/@opentiny\/tiny-robot@([^/]+)\/dist\/index\.min\.js$/

/** @param {string} hash */
export async function readLegacyVueLink(hash) {
  try {
    if (!hash.startsWith('#') || hash.length > maxLinkLength) throw new Error()
    const encoded = decodeURIComponent(hash.slice(1))
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error()
    const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0))
    // Vue REPL emitted zlib-compressed Base64. Its earlier snapshots stored UTF-8 directly.
    if (bytes.byteLength > maxSourceBytes) throw new Error()
    const state =
      bytes[0] === 0x78 && ((bytes[0] << 8) + bytes[1]) % 31 === 0
        ? await readCompressedJson(bytes, 'deflate')
        : JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error()
    const { _version, _tsVersion, 'import-map.json': map, ...files } = state
    const entry =
      ['App.vue', 'src/App.vue'].find((name) => Object.hasOwn(files, name)) ??
      Object.keys(files).find((name) => name.endsWith('.vue'))
    if (!entry || Object.entries(files).some(([name, source]) => !isProjectPath(name) || typeof source !== 'string')) {
      throw new Error()
    }

    const entries = JSON.parse(map ?? '{}').imports ?? {}
    const imports = Object.fromEntries(
      Object.entries(entries).flatMap(([name, value]) => {
        if (typeof value !== 'string') return []
        if (value.startsWith('https://')) return [[name, value]]
        if (!name.endsWith('.css') || !value.startsWith('data:text/javascript,')) return []
        const href = /link\.href\s*=\s*("(?:[^"\\]|\\.)*")/.exec(decodeURIComponent(value.split(',', 2)[1]))
        const css = href && JSON.parse(href[1])
        return typeof css === 'string' && css.startsWith('https://') ? [[name, css]] : []
      }),
    )
    const tinyRobotVersion = tinyRobotModule.exec(imports['@opentiny/tiny-robot'])?.[1] ?? 'latest'
    if (tinyRobotVersion === 'latest' && tinyRobotModule.test(imports['@opentiny/tiny-robot'])) {
      delete imports['@opentiny/tiny-robot']
    }
    if (typeof _version === 'string' && versionPattern.test(_version)) {
      imports.vue ??= `https://cdn.jsdelivr.net/npm/vue@${_version}/dist/vue.esm-browser.prod.js`
    }
    return createVueDemoProject({
      entry,
      ...(await restoreLegacySources(entry, files)),
      imports,
      tinyRobotVersion,
    })
  } catch {
    throw new Error('无法打开 Playground 项目。链接可能不完整或使用了不支持的格式。')
  }
}

/** @param {string} entry @param {Record<string, string>} files */
async function restoreLegacySources(entry, files) {
  const { parse } = await import('vue/compiler-sfc')
  /** @type {Map<string, Set<string>>} */
  const dependencies = new Map()
  const restored = Object.fromEntries(
    Object.entries(files).map(([name, source]) => {
      if (!/\.(?:vue|[jt]sx?)$/.test(name)) return [name, source]
      /** @type {Set<string>} */
      const imports = new Set()
      dependencies.set(name, imports)
      const rewrite = (/** @type {string} */ script) => {
        try {
          for (const { d, e, n, s } of parseImports(script)[0].reverse()) {
            if (!n?.startsWith('./') && !n?.startsWith('../')) continue
            const relative = new URL(n, 'https://playground.invalid/' + name).pathname.slice(1)
            const root = n.replace(/^\.\/+/, '')
            const paths = n.startsWith('./') ? ['src/' + root, root, relative] : [relative]
            const suffixes = ['', '.ts', '.tsx', '.js', '.jsx', '.vue', '/index.ts', '/index.js']
            for (const path of paths) {
              const suffix = suffixes.find((suffix) => Object.hasOwn(files, path + suffix))
              if (suffix === undefined) continue
              imports.add(path + suffix)
              if (path !== relative) {
                const target = relativeImport(name, path)
                script = script.slice(0, s) + (d === -1 ? target : JSON.stringify(target)) + script.slice(e)
              }
              break
            }
          }
        } catch {
          // Keep files with syntax errors editable.
        }
        return script
      }

      if (!name.endsWith('.vue')) return [name, rewrite(source)]
      const { descriptor } = parse(source, { filename: name, sourceMap: false })
      const scripts = [descriptor.script, descriptor.scriptSetup]
        .filter((script) => script !== null)
        .sort((a, b) => b.loc.start.offset - a.loc.start.offset)
      for (const script of scripts) {
        const { start, end } = script.loc
        source = source.slice(0, start.offset) + rewrite(script.content) + source.slice(end.offset)
      }
      return [name, source]
    }),
  )

  const reachable = new Set([entry])
  for (const name of reachable) {
    for (const imported of dependencies.get(name) ?? []) reachable.add(imported)
  }
  const standalone = Object.keys(files).filter((name) => name.endsWith('.css') && !reachable.has(name))
  if (standalone.length < 2) return { files: restored, stylesheet: standalone[0] ?? /** @type {const} */ (false) }
  const stylesheet = availablePath(restored, 'style.css')
  restored[stylesheet] = standalone.map((name) => `@import ${JSON.stringify('./' + name)};\n`).join('')
  return { files: restored, stylesheet }
}

/** @param {string} importer @param {string} target */
function relativeImport(importer, target) {
  const from = importer.split('/').slice(0, -1)
  const to = target.split('/')
  let common = 0
  while (common < from.length && common < to.length - 1 && from[common] === to[common]) common++
  const up = from.length - common
  return (up ? '../'.repeat(up) : './') + to.slice(common).join('/')
}
