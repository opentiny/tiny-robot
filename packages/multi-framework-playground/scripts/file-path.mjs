/** @param {Record<string, string>} files @param {string} filename */
export function availablePath(files, filename) {
  const dot = filename.lastIndexOf('.')
  const stem = filename.slice(0, dot)
  const extension = filename.slice(dot)
  const paths = Object.keys(files)
  let name = filename
  let suffix = 2
  while (paths.some((path) => path === name || path.startsWith(name + '/'))) {
    name = stem + '-' + suffix++ + extension
  }
  return name
}
