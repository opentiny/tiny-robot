export function previewPagePath(example: string) {
  const path = example.replace(/\.vue$/, '')
  if (!/^[\w-]+(?:\/[\w-]+)*$/.test(path)) return
  if (/^(?:assets|angular-assets)(?:\/|$)/.test(path)) return
  return path + '/'
}
