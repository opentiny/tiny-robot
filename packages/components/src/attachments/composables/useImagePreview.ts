import { computed, shallowRef, watch, Ref, h } from 'vue'
import type { Attachment, AttachmentListEmits } from '../index.type'
import ImagePreview from '../components/ImagePreview.vue'

export interface ImagePreviewOptions {
  /**
   * 是否启用下载功能
   */
  enableDownload?: boolean

  /**
   * 自定义下载处理函数
   */
  onDownload?: (event: MouseEvent, file: Attachment) => void
}

export function useImagePreview(
  fileList: Ref<Attachment[]>,
  emit: AttachmentListEmits,
  getImageSource: (file: Attachment) => string | undefined,
  getAttachmentKey: (file: Attachment) => symbol | undefined,
  options: ImagePreviewOptions = {},
) {
  // 状态管理
  const selected = shallowRef<{
    key: symbol | undefined
    rawFile: File | undefined
    url: string | undefined
    trigger: HTMLElement | null
  }>()
  // 过滤出所有图片类型且非错误状态的文件
  const previewImages = computed(() =>
    fileList.value
      .filter((item) => item.fileType === 'image' && item.status === 'success')
      // 更新文件列表中的文件信息（主要针对新创建的 blob url）
      .map((item) => ({
        id: item.id,
        key: getAttachmentKey(item),
        name: item.name,
        url: getImageSource(item),
        rawFile: item.rawFile,
        hostUrl: item.url,
      }))
      .filter((image) => image.url),
  )
  const previewCurrentIndex = computed(() => {
    if (!selected.value) return -1
    const selection = selected.value
    return previewImages.value.findIndex(
      (item) => item.key === selection.key && item.rawFile === selection.rawFile && item.hostUrl === selection.url,
    )
  })

  // 更新当前索引
  const updateCurrentIndex = (index: number) => {
    const image = previewImages.value[index]
    if (!image) return
    selected.value = {
      key: image.key,
      rawFile: image.rawFile,
      url: image.hostUrl,
      trigger: selected.value?.trigger || null,
    }
  }

  const defaultShowImagePreviews = (file: Attachment, trigger: HTMLElement | null) => {
    // 如果是图片，则打开图片预览器
    if (
      file.fileType === 'image' &&
      file.status === 'success' &&
      previewImages.value.some(({ id }) => id === file.id)
    ) {
      selected.value = {
        key: getAttachmentKey(file),
        rawFile: file.rawFile,
        url: file.url,
        trigger,
      }
    }
  }

  const getPreviewTrigger = (event: MouseEvent) => {
    const currentTarget = event.currentTarget
    if (typeof HTMLElement !== 'undefined' && currentTarget instanceof HTMLElement) {
      if (currentTarget.matches('button, a')) return currentTarget
      const button = currentTarget.querySelector<HTMLButtonElement>('.tr-file-card__picture-overlay')
      if (button) return button
    }
    if (typeof HTMLElement !== 'undefined') {
      return (
        (event.composedPath().find((target) => target instanceof HTMLElement && target.matches('button, a')) as
          HTMLElement | undefined) || null
      )
    }
    return null
  }

  // 显示预览
  const show = (event: MouseEvent, file: Attachment) => {
    emit('preview', event, file)

    if (event.defaultPrevented) return

    defaultShowImagePreviews(file, getPreviewTrigger(event))
  }

  // 关闭预览
  const close = () => {
    selected.value = undefined
  }

  watch(previewCurrentIndex, (index) => {
    if (index === -1) close()
  })

  // 处理下载
  const handleDownload = (event: MouseEvent, file: Attachment) => {
    if (options.onDownload) {
      options.onDownload(event, file)
    } else {
      emit('download', event, file)
    }
  }

  // 渲染预览组件
  const renderPreview = () => {
    return selected.value !== undefined && previewCurrentIndex.value >= 0
      ? h(ImagePreview, {
          images: previewImages.value,
          currentIndex: previewCurrentIndex.value,
          trigger: selected.value.trigger,
          'onUpdate:currentIndex': updateCurrentIndex,
          onClose: close,
          onDownload: handleDownload,
        })
      : null
  }

  return {
    // 显示预览
    handlePreview: show,

    // 渲染预览组件
    renderPreview,
  }
}
