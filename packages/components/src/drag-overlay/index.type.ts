export type { RejectionReason } from '@opentiny/tiny-robot-core/drag-overlay'
export type FileRejection = import('@opentiny/tiny-robot-core/drag-overlay').FileRejection<File>
export type { DropzoneBinding } from '@opentiny/tiny-robot-core/dom'

export interface Handlers {
  handleDragEnter: (e: DragEvent) => void
  handleDragOver: (e: DragEvent) => void
  handleDragLeave: (e: DragEvent) => void
  handleDrop: (e: DragEvent) => void
}

/**
 * 拖拽上传组件的属性
 */
export interface DragOverlayProps {
  /**
   * 覆盖层标题
   * @default ''
   */
  overlayTitle?: string

  /**
   * 覆盖层描述文本数组
   * @default []
   */
  overlayDescription?: string[]
  /**
   * 控制拖拽覆盖层是否可见。这旨在与 v-dropzone 指令结合使用，由父组件控制。
   * @default false
   */
  isDragging?: boolean
  /**
   * @description 拖拽目标元素，用于定位覆盖层
   * @default null
   */
  dragTarget?: HTMLElement | null
  /**
   * @description 是否全屏模式，控制覆盖层的边框显示
   * @default false
   */
  fullscreen?: boolean
}

export interface DragOverlaySlots {
  /**
   * 覆盖层插槽，用于自定义拖拽时的覆盖层内容
   */
  overlay?: (props: { isDragging: boolean }) => unknown
}
