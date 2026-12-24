import type {
  Attachment,
  AttachmentAction,
  AttachmentFile,
  AttachmentMatcher,
  DisplayVariant,
  FileType,
  NormalizedAttachment,
} from './types'
import { getStringDetectionCandidates, getUrlDisplayName } from './url'

// 默认文件类型匹配器
const defaultMatchers: AttachmentMatcher[] = [
  {
    type: 'image',
    matcher: (file) =>
      typeof file === 'string' ? /[.](png|jpe?g|gif|webp|bmp|svg)$/i.test(file) : file.type.startsWith('image/'),
  },
  {
    type: 'pdf',
    matcher: (file) => (typeof file === 'string' ? /[.]pdf$/i.test(file) : file.type === 'application/pdf'),
  },
  {
    type: 'word',
    matcher: (file) =>
      typeof file === 'string'
        ? /[.]docx?$/i.test(file)
        : ['application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(
            file.type,
          ),
  },
  {
    type: 'excel',
    matcher: (file) =>
      typeof file === 'string'
        ? /[.]xlsx?$/i.test(file)
        : ['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'].includes(
            file.type,
          ),
  },
  {
    type: 'ppt',
    matcher: (file) =>
      typeof file === 'string'
        ? /[.]pptx?$/i.test(file)
        : [
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          ].includes(file.type),
  },
  { type: 'folder', matcher: (file) => typeof file === 'string' && /folder$/i.test(file) },
]

/**
 * 根据文件名或File对象检测文件类型
 */
export function detectFileType(source: AttachmentFile | string, matchers: readonly AttachmentMatcher[] = []): FileType {
  return (
    matchFileType(typeof source === 'string' ? getStringDetectionCandidates(source) : [source], [
      ...matchers,
      ...defaultMatchers,
    ]) ?? 'other'
  )
}

/**
 * 获取所有匹配器（合并默认和自定义）
 *
 * 自定义匹配器优先级高于默认匹配器
 */
function matchFileType(sources: readonly (AttachmentFile | string)[], matchers: readonly AttachmentMatcher[]) {
  return matchers.find((entry) => sources.some((source) => entry.matcher(source)))?.type
}

/**
 * 更新文件附件对象列表
 * @param items 输入的文件附件原始数据列表
 * @returns 标准化的文件附件对象列表
 */
export function normalizeAttachments(
  items: readonly Partial<Attachment>[] = [],
  matchers: readonly AttachmentMatcher[] = [],
): NormalizedAttachment[] {
  const ids = new Set(items.map(({ id }) => id))
  return items.flatMap<NormalizedAttachment>((item, index) => {
    const { rawFile, url } = item
    if (!rawFile && !url) return []

    /**
     * 生成唯一标识符
     */
    let id = item.id || `attachment-${index}`
    while (!item.id && ids.has(id)) id += '-'
    ids.add(id)

    const name = item.name || rawFile?.name || getUrlDisplayName(url!)
    const fileType =
      item.fileType ?? (rawFile ? detectFileType(rawFile, matchers) : detectRemoteFileType(name, url!, matchers))
    const common = {
      id,
      name,
      status: item.status ?? 'success',
      message: item.message ?? '',
      fileType,
      size: item.size ?? rawFile?.size,
    } as const

    /**
     * 根据rawFile文件更新文件附件对象
     * @param item 含rawFile的原始数据
     * @returns 标准化的RawFileAttachment对象
     */
    if (rawFile) return [{ ...item, ...common, rawFile, url }]

    /**
     * 根据文件URL更新文件附件对象
     * @param item 含url的原始数据
     * @returns 标准化的UrlAttachment对象
     */
    return [{ ...item, ...common, url: url! }]
  })
}

function detectRemoteFileType(name: string, url: string, matchers: readonly AttachmentMatcher[]): FileType {
  const names = getStringDetectionCandidates(name)
  const urls = getStringDetectionCandidates(url)
  return (
    matchFileType([...new Set([...names, ...urls])], matchers) ??
    matchFileType(names, defaultMatchers) ??
    matchFileType(urls, defaultMatchers) ??
    'other'
  )
}

/**
 * 格式化文件大小
 */
export function formatFileSize(size: number): string {
  if (size < 1024) return size + ' B'
  if (size < 1024 * 1024) return (size / 1024).toFixed(2) + ' KB'
  return (size / (1024 * 1024)).toFixed(2) + ' MB'
}

/**
 * 处理listType自动检测的组合函数
 * @param fileList 文件列表的响应式引用
 * @param specifiedListType 用户指定的listType
 * @returns 实际使用的listType
 */
export function getAttachmentVariant(
  items: readonly Attachment[],
  variant: DisplayVariant = 'auto',
): 'picture' | 'card' {
  // 如果明确指定了listType且不是auto，直接使用
  if (variant !== 'auto') return variant

  // 自动检测逻辑
  if (items.length === 0) return 'card' // 默认卡片模式

  // 检查是否所有文件都是图片
  const allImages = items.every((file) => file.fileType === 'image')

  // 只有当所有文件都是图片时，才使用picture模式
  // 如果有任何非图片文件，使用card模式
  return allImages ? 'picture' : 'card'
}

export function getAttachmentPreview<T extends Attachment>(items: readonly T[], selected: Attachment) {
  // 过滤出所有图片类型且非错误状态的文件
  const images = items.filter((item) => item.fileType === 'image' && (item.status ?? 'success') === 'success')
  const identityIndex = images.findIndex((item) => item === selected)
  const index =
    identityIndex >= 0
      ? identityIndex
      : selected.id === undefined
        ? -1
        : images.findIndex((item) => item.id === selected.id)
  return index < 0 ? undefined : { images, index }
}

export function getAttachmentIcon<T>(
  fileType: FileType,
  icons: Record<string, T | undefined> | undefined,
  matchers: readonly (AttachmentMatcher & { icon?: T })[] | undefined,
  defaults: Record<string, T | undefined> & { other: T },
): T {
  // 优先使用自定义图标
  if (icons && Object.hasOwn(icons, fileType) && icons[fileType] != null) return icons[fileType]

  // 查找匹配器中的图标
  const matcher = matchers?.find((item) => item.type === fileType)
  if (matcher?.icon != null) return matcher.icon

  // 使用默认图标
  if (Object.hasOwn(defaults, fileType) && defaults[fileType] != null) return defaults[fileType]

  // 最后使用 other 图标
  return defaults.other
}

export const DEFAULT_ATTACHMENT_ACTIONS: readonly AttachmentAction[] = [
  { label: '下载', type: 'download' },
  { label: '预览', type: 'preview' },
]
