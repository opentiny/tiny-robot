// 基础文件类型
export type BaseFileType = 'image' | 'pdf' | 'word' | 'excel' | 'ppt' | 'folder' | 'other'
export type FileType = BaseFileType | string
export type FileStatus = 'uploading' | 'success' | 'error'
export type DisplayVariant = 'picture' | 'card' | 'auto'

// Preserve the native File type where available without requiring lib.dom in Core consumers.
export type AttachmentFile = typeof globalThis extends { File: { prototype: infer NativeFile } }
  ? NativeFile
  : { readonly name: string; readonly size: number; readonly type: string }

export interface AttachmentMatcher {
  type: string
  matcher: (file: AttachmentFile | string) => boolean
}

// 基础附件类型
export interface BaseAttachment {
  id?: string
  name?: string
  status?: FileStatus
  fileType?: FileType
  message?: string // 上传过程中提示信息
}

// URL 文件类型 - 已有远程URL的文件
export interface UrlAttachment extends BaseAttachment {
  url: string
  size?: number
  rawFile?: AttachmentFile
}

// 本地文件类型 - 本地上传的文件
export interface RawFileAttachment extends BaseAttachment {
  rawFile: AttachmentFile
  url?: string
  size?: number
}

// 附件联合类型
export type Attachment = UrlAttachment | RawFileAttachment

export type NormalizedAttachment = Attachment &
  Required<Pick<BaseAttachment, 'id' | 'name' | 'status' | 'fileType' | 'message'>>

export interface AttachmentAction {
  type: string
  label: string
  handler?: (file: Attachment) => void
}
