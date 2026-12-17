import { isProjectPath, type Framework } from './project-link.mjs'

const editableExtensions = ['css', 'html', 'js', 'jsx', 'json', 'ts', 'tsx', 'svg'] as const
export type EditableExtension = (typeof editableExtensions)[number]

export function fileExtension(path: string) {
  return (
    path
      .split('/')
      .at(-1)
      ?.match(/[^.]+\.(\w+)$/)?.[1] ?? ''
  )
}

export function checkNewFile(path: string, files: string[], framework: Framework) {
  if (!isProjectPath(path)) {
    return '请输入有效的相对文件路径。'
  }
  if (files.some((file) => file === path || file.startsWith(path + '/') || path.startsWith(file + '/'))) {
    return '文件或目录已存在。'
  }
  const extensions: readonly string[] = framework === 'vue' ? [...editableExtensions, 'vue'] : editableExtensions
  if (!extensions.includes(fileExtension(path))) {
    return '可添加 ' + extensions.map((extension) => '.' + extension).join('、') + ' 文件。'
  }
}
