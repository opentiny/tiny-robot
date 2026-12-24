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
  options: ImagePreviewOptions = {},
) {
  // 状态管理
  const selectedId = shallowRef<string>()
  // 过滤出所有图片类型且非错误状态的文件
  const previewImages = computed(() =>
    fileList.value
      .filter((item) => item.fileType === 'image' && item.status === 'success')
      // 更新文件列表中的文件信息（主要针对新创建的 blob url）
      .map((item) => ({ id: item.id, name: item.name, url: getImageSource(item) }))
      .filter((image) => image.url),
  )
  const previewCurrentIndex = computed(() => previewImages.value.findIndex((item) => item.id === selectedId.value))

  // 更新当前索引
  const updateCurrentIndex = (index: number) => {
    selectedId.value = previewImages.value[index]?.id
  }

  const defaultShowImagePreviews = (file: Attachment) => {
    // 如果是图片，则打开图片预览器
    if (
      file.fileType === 'image' &&
      file.status === 'success' &&
      previewImages.value.some(({ id }) => id === file.id)
    ) {
      selectedId.value = file.id
    }
  }

  // 显示预览
  const show = (event: MouseEvent, file: Attachment) => {
    emit('preview', event, file)

    if (event.defaultPrevented) return

    defaultShowImagePreviews(file)
  }

  // 关闭预览
  const close = () => {
    selectedId.value = undefined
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
    return selectedId.value !== undefined && previewCurrentIndex.value >= 0
      ? h(ImagePreview, {
          images: previewImages.value,
          currentIndex: previewCurrentIndex.value,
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
