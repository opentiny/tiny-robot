import { onBeforeUnmount, computed } from 'vue'
import { createAttachmentDownloader } from '@opentiny/tiny-robot-core/dom'
import type { ActionButton, Attachment, FileCardProps, FileCardEmits } from '../index.type'

export type FileCardInteractionEmits = FileCardEmits &
  ((e: 'preview-action', event: MouseEvent, file: Attachment, handler: ActionButton['handler']) => void)

/**
 * 管理文件卡片交互逻辑
 * @param props 组件属性
 * @param emit 组件事件触发器
 * @returns 交互处理器
 */
export function useFileCard(props: FileCardProps, emit: FileCardInteractionEmits) {
  const downloader = createAttachmentDownloader()
  let disposed = false

  const isImage = computed(() => props.file.fileType === 'image')

  /**
   * 处理文件预览
   */
  const handlePreview = (event: MouseEvent) => {
    emit('preview', event, props.file)
  }

  /**
   * 处理文件下载
   *
   * 策略：
   * 1. 总是先触发 download 事件
   * 2. 如果外部使用了 @download.prevent，则不执行默认行为
   * 3. 否则，对于本地文件执行内部下载逻辑
   */
  const downloadFile = (event: MouseEvent) => {
    // 总是触发 download 事件，让外部有机会处理
    emit('download', event, props.file)

    // 对于本地文件，执行内部下载逻辑（除非外部使用了 .prevent）
    if (!disposed) downloader.download(event, props.file)
    else if (props.file.rawFile && !props.file.url) event.preventDefault()
  }

  /**
   * 处理文件移除
   */
  const handleRemove = () => {
    emit('remove', props.file)
  }

  /**
   * 处理上传重试
   */
  const handleRetry = () => {
    emit('retry', props.file)
  }

  /**
   * 处理自定义操作
   * @param action 自定义操作按钮配置
   */
  const handleCustomAction = (action: ActionButton, event: MouseEvent) => {
    event.stopPropagation()
    if (action.type === 'preview') {
      emit('preview-action', event, props.file, action.handler)
      return
    }

    if (action.handler) {
      action.handler(props.file)
    }

    if (action.type === 'download') {
      downloadFile(event)
    } else {
      emit('action', { action, file: props.file })
    }
  }

  onBeforeUnmount(() => {
    disposed = true
    downloader.dispose()
  })

  return {
    isImage,
    handlePreview,
    handleRemove,
    handleRetry,
    handleCustomAction,
  }
}
