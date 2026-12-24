import { processFiles, resolveDropzoneOptions, type DropzoneOptions, type FileRejection } from '../drag-overlay'

export interface DropzoneBinding extends DropzoneOptions {
  /**
   * 拖拽完成后的回调
   * @param files 上传的文件
   */
  onDrop: (files: File[]) => void
  /**
   * 拖拽失败后的回调
   * @param rejection 拒绝信息
   */
  onError: (rejection: FileRejection<File>) => void
  /**
   * 拖拽开始时的回调
   * @param dragging 是否正在拖拽
   * @param element 拖拽目标元素
   */
  onDraggingChange: (dragging: boolean, element: HTMLElement | null) => void
}

function resolveBinding(binding: DropzoneBinding) {
  return {
    ...resolveDropzoneOptions(binding),
    onDrop: binding.onDrop,
    onError: binding.onError,
    onDraggingChange: binding.onDraggingChange,
  }
}

export function bindDropzone(target: HTMLElement, binding: DropzoneBinding) {
  let options = resolveBinding(binding)
  let dragCounter = 0
  let destroyed = false

  function finishDrag() {
    dragCounter = 0
    options.onDraggingChange(false, null)
  }

  const handlers = {
    /**
     * 拖拽进入
     */
    handleDragEnter: () => {
      if (options.disabled) return
      dragCounter++
      if (dragCounter === 1) {
        options.onDraggingChange(true, target)
      }
    },
    /**
     * 拖拽覆盖
     * @param e 事件
     */
    handleDragOver: (e: DragEvent) => {
      if (options.disabled) return
      e.preventDefault()
    },
    /**
     * 拖拽离开
     */
    handleDragLeave: () => {
      if (options.disabled || dragCounter === 0) return
      dragCounter--
      if (dragCounter === 0) {
        options.onDraggingChange(false, null)
      }
    },
    /**
     * 拖拽放下
     * @param e 事件
     */
    handleDrop: (e: DragEvent) => {
      if (options.disabled) return
      e.preventDefault()
      finishDrag()
      const files = e.dataTransfer?.files
      if (destroyed) return
      const { onDrop, onError } = options
      if (files && files.length > 0) {
        const fileArray = Array.from(files)
        const { acceptedFiles, rejectedFiles, rejectionReason } = processFiles(fileArray, options)

        if (rejectionReason) {
          onError({ files: rejectedFiles, ...rejectionReason })
        }

        if (!destroyed && acceptedFiles.length > 0) {
          onDrop(acceptedFiles)
        }
      }
    },
  }

  target.addEventListener('dragenter', handlers.handleDragEnter)
  target.addEventListener('dragover', handlers.handleDragOver)
  target.addEventListener('dragleave', handlers.handleDragLeave)
  target.addEventListener('drop', handlers.handleDrop)

  return {
    update(binding: DropzoneBinding) {
      if (destroyed) return
      options = resolveBinding(binding)
      if (options.disabled && dragCounter > 0) finishDrag()
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      target.removeEventListener('dragenter', handlers.handleDragEnter)
      target.removeEventListener('dragover', handlers.handleDragOver)
      target.removeEventListener('dragleave', handlers.handleDragLeave)
      target.removeEventListener('drop', handlers.handleDrop)
      if (dragCounter > 0) finishDrag()
    },
  }
}
