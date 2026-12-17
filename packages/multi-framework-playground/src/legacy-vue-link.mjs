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
      files: restoreRootImports(files),
      imports,
      tinyRobotVersion,
      stylesheet: ['index.css', 'src/index.css'].find((name) => Object.hasOwn(files, name)) ?? false,
    })
  } catch {
    throw new Error('无法打开 Playground 项目。链接可能不完整或使用了不支持的格式。')
  }
}

/** @param {Record<string, string>} files */
function restoreRootImports(files) {
  const origin = 'https://playground.invalid/'
  const candidates = ['', '.ts', '.js', '.vue', '/index.ts', '/index.js']
  const exists = (/** @type {string} */ name) => candidates.some((suffix) => Object.hasOwn(files, name + suffix))
  return Object.fromEntries(
    Object.entries(files).map(([name, source]) => {
      const depth = name.split('/').length - 1
      if (!depth || !/\.(?:vue|[jt]sx?)$/.test(name)) return [name, source]
      // The old Docs adapter wrote some nested imports relative to the virtual source root.
      const restored = source.replaceAll(
        /(\b(?:from\s+|import\s+|import\(\s*))(['"])(\.\/[\w./-]+)\2/g,
        (match, prefix, quote, specifier) => {
          const local = new URL(specifier, origin + name).pathname.slice(1)
          const root = specifier.slice(2)
          return !exists(local) && exists(root) ? `${prefix}${quote}${'../'.repeat(depth)}${root}${quote}` : match
        },
      )
      return [name, restored]
    }),
  )
}
