import type { Directive } from 'vue'
import { type Handlers, type DropzoneBinding, type RejectionReason } from '../index.type'
import { DragZoneErrorCode } from '../constants'

/**
 * 验证文件类型
 * @param file 文件
 * @param accept 接受的文件类型
 * @returns 是否接受
 */
function validateFileType(file: File, accept: string): boolean {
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
function validateFileSize(file: File, maxSize: number): boolean {
  return file.size <= maxSize
}

/**
 * 验证文件数量
 * @param files 文件数组
 * @param maxFiles 最大文件数量
 * @returns 是否接受
 */
function validateFileCount(files: File[], maxFiles: number): boolean {
  return files.length <= maxFiles
}

/**
 * 处理文件
 * @param files 文件数组
 * @param options 选项
 * @returns 处理结果
 */
function processFiles(
  files: File[],
  options: {
    accept: string
    multiple: boolean
    maxSize: number
    maxFiles: number
  },
): {
  acceptedFiles: File[]
  rejectedFiles: File[]
  rejectionReason: RejectionReason | null
} {
  const { accept, multiple, maxSize, maxFiles } = options
  const acceptedFiles: File[] = []
  const rejectedFiles: File[] = []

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

interface DragAwareElement extends HTMLElement {
  __vDropzoneHandlers__?: Handlers
  __vDropzoneState__?: { options: Required<DropzoneBinding>; dragCounter: number }
}

/**
 * 创建拖拽区域指令的配置
 * @param binding 绑定
 * @returns 配置
 */
function createDragOptions(binding: DropzoneBinding): Required<DropzoneBinding> {
  return {
    accept: binding.accept || '*',
    multiple: binding.multiple ?? true,
    maxSize: binding.maxSize || 1024 * 1024 * 10,
    maxFiles: binding.maxFiles || 3,
    onDrop: binding.onDrop,
    onError: binding.onError,
    onDraggingChange: binding.onDraggingChange,
    disabled: binding.disabled || false,
  }
}

/**
 * 拖拽区域指令
 * @param el 元素
 * @param binding 绑定
 */
export const vDropzone: Directive<DragAwareElement, DropzoneBinding> = {
  /**
   * 挂载指令
   * @param el 元素
   * @param binding 绑定
   */
  mounted(el, binding) {
    const state = { options: createDragOptions(binding.value), dragCounter: 0 }
    el.__vDropzoneState__ = state

    const handlers: Handlers = {
      /**
       * 拖拽进入
       */
      handleDragEnter: () => {
        if (state.options.disabled) return
        state.dragCounter++
        if (state.dragCounter === 1) {
          state.options.onDraggingChange(true, el)
        }
      },
      /**
       * 拖拽覆盖
       * @param e 事件
       */
      handleDragOver: (e: DragEvent) => {
        if (state.options.disabled) return
        e.preventDefault()
      },
      /**
       * 拖拽离开
       */
      handleDragLeave: () => {
        if (state.options.disabled || state.dragCounter === 0) return
        state.dragCounter--
        if (state.dragCounter === 0) {
          state.options.onDraggingChange(false, null)
        }
      },
      /**
       * 拖拽放下
       * @param e 事件
       */
      handleDrop: (e: DragEvent) => {
        if (state.options.disabled) return
        e.preventDefault()
        state.dragCounter = 0
        state.options.onDraggingChange(false, null)
        const files = e.dataTransfer?.files
        const { onDrop, onError, accept, multiple, maxSize, maxFiles } = state.options
        if (files && files.length > 0) {
          const fileArray = Array.from(files)
          const { acceptedFiles, rejectedFiles, rejectionReason } = processFiles(fileArray, {
            accept,
            multiple,
            maxSize,
            maxFiles,
          })

          if (rejectionReason) {
            onError({ files: rejectedFiles, ...rejectionReason })
          }

          if (acceptedFiles.length > 0) {
            onDrop(acceptedFiles)
          }
        }
      },
    }

    el.__vDropzoneHandlers__ = handlers

    el.addEventListener('dragenter', handlers.handleDragEnter)
    el.addEventListener('dragover', handlers.handleDragOver)
    el.addEventListener('dragleave', handlers.handleDragLeave)
    el.addEventListener('drop', handlers.handleDrop)
  },
  updated(el, binding) {
    // 更新指令的配置
    const state = el.__vDropzoneState__
    if (!state) return

    state.options = createDragOptions(binding.value)
    if (state.options.disabled && state.dragCounter > 0) {
      state.dragCounter = 0
      state.options.onDraggingChange(false, null)
    }
  },
  /**
   * 卸载指令
   * @param el 元素
   */
  unmounted(el) {
    if (el.__vDropzoneHandlers__) {
      el.removeEventListener('dragenter', el.__vDropzoneHandlers__.handleDragEnter)
      el.removeEventListener('dragover', el.__vDropzoneHandlers__.handleDragOver)
      el.removeEventListener('dragleave', el.__vDropzoneHandlers__.handleDragLeave)
      el.removeEventListener('drop', el.__vDropzoneHandlers__.handleDrop)
      delete el.__vDropzoneHandlers__
    }

    const state = el.__vDropzoneState__
    delete el.__vDropzoneState__
    if (state && state.dragCounter > 0) {
      state.options.onDraggingChange(false, null)
    }
  },
}
