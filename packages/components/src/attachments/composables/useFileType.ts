import { computed } from 'vue'
import type { Component } from 'vue'
import { getAttachmentIcon, type BaseFileType } from '@opentiny/tiny-robot-core/attachments'
import type { FileCardProps } from '../index.type'
import {
  IconFileImage,
  IconFilePdf,
  IconFileWord,
  IconFileExcel,
  IconFilePpt,
  IconFileFolder,
  IconFileOther,
} from '@opentiny/tiny-robot-svgs'

// 默认图标组件映射
const DefaultIcons: Record<BaseFileType, Component> = {
  image: IconFileImage,
  pdf: IconFilePdf,
  word: IconFileWord,
  excel: IconFileExcel,
  ppt: IconFilePpt,
  folder: IconFileFolder,
  other: IconFileOther,
}

interface UseFileTypeOptions {
  /**
   * 自定义图标
   */
  customIcons?: FileCardProps['fileIcons']

  /**
   * 自定义文件类型匹配器
   */
  fileMatchers?: FileCardProps['fileMatchers']
}

export function useFileType(props: FileCardProps) {
  const options = computed<UseFileTypeOptions>(() => ({
    customIcons: props.fileIcons,
    fileMatchers: props.fileMatchers,
  }))
  // 获取指定文件类型的图标组件
  const getIconComponent = () =>
    computed(() =>
      getAttachmentIcon<Component>(
        props.file.fileType ?? 'other',
        options.value.customIcons,
        options.value.fileMatchers,
        DefaultIcons,
      ),
    )
  return { getIconComponent }
}
