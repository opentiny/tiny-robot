import { DragZoneErrorCode, type DragOverlayFile, type DropzoneOptions, type RejectionReason } from './types'

/**
 * 创建拖拽区域指令的配置
 * @param binding 绑定
 * @returns 配置
 */
export function resolveDropzoneOptions(binding: DropzoneOptions = {}): Required<DropzoneOptions> {
  return {
    accept: binding.accept || '*',
    multiple: binding.multiple ?? true,
    maxSize: binding.maxSize || 1024 * 1024 * 10,
    maxFiles: binding.maxFiles || 3,
    disabled: binding.disabled || false,
  }
}

/**
 * 验证文件类型
 * @param file 文件
 * @param accept 接受的文件类型
 * @returns 是否接受
 */
function validateFileType(file: DragOverlayFile, accept: string): boolean {
  if (!accept) return true
  const acceptTypes = accept.split(',').map((type) => type.trim())

  if (acceptTypes.includes('*')) return true

  return acceptTypes.some((acceptType) => {
    if (acceptType.startsWith('.')) {
      return file.name.toLowerCase().endsWith(acceptType.toLowerCase())
    } else if (acceptType.includes('/*')) {
      const baseType = acceptType.split('/')[0]
      return file.type.startsWith(baseType + '/')
    } else {
      return file.type === acceptType
    }
  })
}

/**
 * 验证文件大小
 * @param file 文件
 * @param maxSize 最大文件大小
 * @returns 是否接受
 */
function validateFileSize(file: DragOverlayFile, maxSize: number): boolean {
  return file.size <= maxSize
}

/**
 * 验证文件数量
 * @param files 文件数组
 * @param maxFiles 最大文件数量
 * @returns 是否接受
 */
function validateFileCount(files: DragOverlayFile[], maxFiles: number): boolean {
  return files.length <= maxFiles
}

/**
 * 处理文件
 * @param files 文件数组
 * @param options 选项
 * @returns 处理结果
 */
export function processFiles<TFile extends DragOverlayFile>(
  files: TFile[],
  options: Required<DropzoneOptions>,
): {
  acceptedFiles: TFile[]
  rejectedFiles: TFile[]
  rejectionReason: RejectionReason | null
} {
  const { accept, multiple, maxSize, maxFiles } = resolveDropzoneOptions(options)
  const acceptedFiles: TFile[] = []
  const rejectedFiles: TFile[] = []

  if (!validateFileCount(files, maxFiles)) {
    return {
      acceptedFiles,
      rejectedFiles: Array.from(files),
      rejectionReason: {
        code: DragZoneErrorCode.FileCountExceeded,
        message: `文件数量不能超过 ${maxFiles} 个`,
      },
    }
  }

  files.forEach((file) => {
    if (validateFileType(file, accept) && validateFileSize(file, maxSize)) {
      acceptedFiles.push(file)
    } else {
      rejectedFiles.push(file)
    }
  })

  if (!multiple && acceptedFiles.length > 1) {
    return {
      acceptedFiles: [],
      rejectedFiles: acceptedFiles,
      rejectionReason: {
        code: DragZoneErrorCode.FileCountExceeded,
        message: '只允许上传一个文件',
      },
    }
  }

  if (rejectedFiles.length > 0) {
    const isSizeExceeded = rejectedFiles.some((file) => !validateFileSize(file, maxSize))
    const code = isSizeExceeded ? DragZoneErrorCode.FileSizeExceeded : DragZoneErrorCode.FileTypeNotAllowed
    const message = isSizeExceeded
      ? `文件大小不能超过 ${maxSize / 1024 / 1024}MB`
      : `文件类型不匹配 (accept: ${accept})`

    return {
      acceptedFiles,
      rejectedFiles,
      rejectionReason: { code, message },
    }
  }

  return { acceptedFiles, rejectedFiles, rejectionReason: null }
}
