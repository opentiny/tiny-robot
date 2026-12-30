export { RAW_SVG_ICON_BRAND, TrSvgIconDirective, isRawSvgIconDescriptor } from './svg-icon/tr-svg-icon.directive'
export { TrAnchorComponent } from './anchor/anchor.component'
export {
  TrAnchorEmptyDirective,
  TrAnchorItemDirective,
  TrAnchorMarkerDirective,
  TrAnchorSearchDirective,
} from './anchor/anchor-templates'
export * from './model-selector'
export * from './layout/layout-context'
export * from './layout/types'
export * from './layout/layout.component'
export * from './layout/layout-aside-toggle.component'
export * from './layout/layout-aside-toggle-templates'
export * from './layout/layout-proxy-scrollbar.component'
export { TrAttachmentsComponent } from './attachments/attachments.component'
export type { AttachmentIcon, AttachmentMouseEvent, FileTypeMatcher } from './attachments/attachments.component'
export type {
  Attachment,
  AttachmentAction,
  DisplayVariant,
  FileStatus,
  FileType,
} from '@opentiny/tiny-robot-core/attachments'
export * from './drag-overlay/tr-drag-overlay.component'
export * from './drag-overlay/tr-dropzone.directive'
export type { DropzoneOptions } from '@opentiny/tiny-robot-core/drag-overlay'
export type FileRejection = import('@opentiny/tiny-robot-core/drag-overlay').FileRejection<File>
export { TrIconButtonDirective } from './icon-button/tr-icon-button.directive'
export { TrThemeProviderComponent, useTheme } from './theme-provider/tr-theme-provider.component'
export type { ColorMode, ResolvedColorMode, ThemeStorage } from '@opentiny/tiny-robot-core/theme-provider'
