import { Component } from 'vue'
import type {
  Attachment,
  DisplayVariant,
  AttachmentAction,
  AttachmentMatcher,
} from '@opentiny/tiny-robot-core/attachments'

export type {
  Attachment,
  BaseAttachment,
  BaseFileType,
  DisplayVariant,
  FileStatus,
  FileType,
  RawFileAttachment,
  UrlAttachment,
} from '@opentiny/tiny-robot-core/attachments'

// 文件类型匹配器
export interface FileTypeMatcher extends AttachmentMatcher {
  icon?: Component
}

export type ActionButton = AttachmentAction

export interface AttachmentListProps {
  // 核心属性
  items?: Attachment[]
  disabled?: boolean
  wrap?: boolean

  // 图标配置
  fileIcons?: Record<string, Component>

  // 操作按钮配置
  actions?: ActionButton[]

  // 展示模式：'auto' 表示自动检测，'picture' 强制图片模式，'card' 强制卡片模式
  variant?: DisplayVariant

  // 自定义文件类型匹配器
  fileMatchers?: FileTypeMatcher[]
}

export interface AttachmentListEmits {
  (e: 'update:items', items: Attachment[]): void
  (e: 'remove', file: Attachment): void
  (e: 'download', event: MouseEvent, file: Attachment): void
  (e: 'retry', file: Attachment): void
  (e: 'preview', event: MouseEvent, file: Attachment): void
  (e: 'action', payload: { action: ActionButton; file: Attachment }): void
}

type BaseCardProps = Pick<AttachmentListProps, 'fileIcons' | 'disabled' | 'actions' | 'fileMatchers'>

// FileCard 组件属性
export interface FileCardProps extends BaseCardProps {
  file: Attachment
  variant: 'picture' | 'card' // FileCard组件中variant不支持auto，必须是具体的类型
  previewFiles?: Attachment[]
  showStatus?: boolean
}

// FileCard 组件事件
export interface FileCardEmits {
  (e: 'remove', file: Attachment): void
  (e: 'preview', event: MouseEvent, file: Attachment, files?: readonly Attachment[]): void
  (e: 'download', event: MouseEvent, file: Attachment): void
  (e: 'retry', file: Attachment): void
  (e: 'action', payload: { action: ActionButton; file: Attachment }): void
}
