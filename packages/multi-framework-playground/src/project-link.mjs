/** @typedef {'vue' | 'react' | 'angular'} Framework */
/** @typedef {{ framework: Framework, entry: string, componentExport?: string, stylesheet?: string, files: Record<string, string>, title?: string, openFile?: string }} PlaygroundProject */

export const projectHashPrefix = '#code=v2.'
export const maxLinkLength = 32 * 1024
export const maxSourceBytes = 256 * 1024

/** @param {string} path */
export function isProjectPath(path) {
  return path.split('/').every((part) => /^[\w.-]+$/.test(part) && part !== '.' && part !== '..')
}

/** @param {unknown} value @returns {value is { entry: string, componentExport?: string, files: Record<string, string> }} */
export function isProjectFiles(value) {
  if (!value || typeof value !== 'object' || !('entry' in value) || !('files' in value)) return false
  const { entry, files } = value
  return (
    typeof entry === 'string' &&
    ('componentExport' in value
      ? typeof value.componentExport === 'string' &&
        /^[A-Za-z_$][\w$]*$/.test(value.componentExport) &&
        /\.(?:[jt]sx?|vue)$/.test(entry)
      : /\.[jt]sx?$/.test(entry)) &&
    !!files &&
    typeof files === 'object' &&
    !Array.isArray(files) &&
    Object.hasOwn(files, entry) &&
    Object.entries(files).every(([name, source]) => isProjectPath(name) && typeof source === 'string')
  )
}

/** @param {unknown} value @returns {value is PlaygroundProject} */
function isProject(value) {
  return (
    isProjectFiles(value) &&
    'framework' in value &&
    ['vue', 'react', 'angular'].some((name) => name === value.framework) &&
    (!value.entry.endsWith('.vue') || value.framework === 'vue') &&
    Object.hasOwn(value.files, 'import-map.json') &&
    (!('stylesheet' in value) ||
      (typeof value.stylesheet === 'string' &&
        value.stylesheet.endsWith('.css') &&
        Object.hasOwn(value.files, value.stylesheet) &&
        !!value.componentExport)) &&
    (!('title' in value) || typeof value.title === 'string') &&
    (!('openFile' in value) || (typeof value.openFile === 'string' && Object.hasOwn(value.files, value.openFile)))
  )
}

/** @param {URL} base @param {PlaygroundProject} project */
export async function makeProjectLink(base, project) {
  if (!isProject(project)) throw new Error('Playground 项目格式无效。')
  const source = new Blob([JSON.stringify(project)])
  const tooLong = '源码过长，无法保存到链接。'
  if (source.size > maxSourceBytes) throw new Error(tooLong)
  const compressed = await new Response(source.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
  if (compressed.byteLength > maxLinkLength) throw new Error(tooLong)
  const encoded = btoa(String.fromCharCode(...new Uint8Array(compressed)))
  const url = new URL(base)
  url.hash = projectHashPrefix + encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  if (url.href.length > maxLinkLength) throw new Error(tooLong)
  return url.href
}

/** @param {string} hash @returns {Promise<PlaygroundProject>} */
export async function readProjectSnapshot(hash) {
  try {
    if (!hash.startsWith(projectHashPrefix) || hash.length > maxLinkLength) throw new Error()
    const encoded = hash.slice(projectHashPrefix.length)
    if (!/^[\w-]+$/.test(encoded)) throw new Error()
    const compressed = Uint8Array.from(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')), (byte) =>
      byte.charCodeAt(0),
    )
    const project = await readCompressedJson(compressed, 'gzip')
    if (!isProject(project)) throw new Error()
    return project
  } catch {
    throw new Error('无法打开 Playground 项目。链接可能不完整或使用了不支持的格式。')
  }
}

/** @param {Uint8Array<ArrayBuffer>} bytes @param {'gzip' | 'deflate'} format */
export async function readCompressedJson(bytes, format) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format)).getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let json = ''
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      size += chunk.value.byteLength
      if (size > maxSourceBytes) throw new Error('Playground 项目源码过长。')
      json += decoder.decode(chunk.value, { stream: true })
    }
  } finally {
    await reader.cancel()
  }
  return JSON.parse(json + decoder.decode())
}
