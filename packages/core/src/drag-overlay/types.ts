/**
 * 拖拽区域错误码
 */
export enum DragZoneErrorCode {
  /**
   * 文件类型不允许
   */
  FileTypeNotAllowed = 'file-type-not-allowed',
  /**
   * 文件大小超出限制
   */
  FileSizeExceeded = 'file-size-exceeded',
  /**
   * 文件数量超出限制
   */
  FileCountExceeded = 'file-count-exceeded',
}

/**
 * 文件拒绝原因
 */
export interface RejectionReason {
  code: DragZoneErrorCode
  message: string
}

export interface DragOverlayFile {
  name: string
  type: string
  size: number
}

/**
 * 文件拒绝信息
 */
export interface FileRejection<TFile extends DragOverlayFile = DragOverlayFile> extends RejectionReason {
  files: TFile[]
}

/**
 * 拖拽上传组件的属性
 */
export interface DropzoneOptions {
  /**
   * 允许上传的文件类型, 与原生 input 的 accept 属性一致
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input/file#accept
   * @example '.jpg,.png,image/*'
   */
  accept?: string
  /**
   * 是否允许多选
   * @default true
   */
  multiple?: boolean
  /**
   * 是否禁用拖拽
   * @default false
   */
  disabled?: boolean
  /**
   * 单个文件的最大大小（单位：字节）
   * @default 10 * 1024 * 1024 (10MB)
   */
  maxSize?: number
  /**
   * 允许上传的最大文件数量
   * @default 3
   */
  maxFiles?: number
}
