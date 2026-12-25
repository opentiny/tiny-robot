import { useRef, useState, type ReactNode, type MouseEvent as ReactMouseEvent } from 'react'
import {
  DEFAULT_ATTACHMENT_ACTIONS,
  formatFileSize,
  getAttachmentIcon,
  getAttachmentPreview,
  getAttachmentVariant,
  normalizeAttachments,
  type Attachment,
  type AttachmentAction,
  type AttachmentMatcher,
  type DisplayVariant,
  type NormalizedAttachment,
} from '@opentiny/tiny-robot-core/attachments'
import { createAttachmentDownloader, openButtonDialog } from '@opentiny/tiny-robot-core/dom'
import {
  IconArrowLeft,
  IconArrowRight,
  IconClose,
  IconError,
  IconUploadLoading,
  IconFileRemove,
  IconFileImage,
  IconFilePdf,
  IconFileWord,
  IconFileExcel,
  IconFilePpt,
  IconFileFolder,
  IconFileOther,
} from '@opentiny/tiny-robot-svgs/react'
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect'

export interface FileTypeMatcher extends AttachmentMatcher {
  icon?: ReactNode
}

export interface AttachmentsProps {
  items?: readonly Attachment[]
  variant?: DisplayVariant
  wrap?: boolean
  disabled?: boolean
  fileIcons?: Record<string, ReactNode>
  fileMatchers?: readonly FileTypeMatcher[]
  actions?: readonly AttachmentAction[]
  onItemsChange?: (items: Attachment[]) => void
  onRemove?: (file: Attachment) => void
  onRetry?: (file: Attachment) => void
  onPreview?: (event: MouseEvent, file: Attachment) => void
  onDownload?: (event: MouseEvent, file: Attachment) => void
  onAction?: (payload: { action: AttachmentAction; file: Attachment }) => void
}

const defaultIcons = {
  image: <IconFileImage />,
  pdf: <IconFilePdf />,
  word: <IconFileWord />,
  excel: <IconFileExcel />,
  ppt: <IconFilePpt />,
  folder: <IconFileFolder />,
  other: <IconFileOther />,
}

function sameItems(items: readonly Attachment[] | undefined, snapshot: readonly Attachment[] | undefined) {
  return (
    items?.length === snapshot?.length &&
    (!items ||
      items.every((file, i) => {
        const previous = snapshot![i]
        const fields = Object.keys(file) as (keyof Attachment)[]
        return (
          fields.length === Object.keys(previous).length &&
          fields.every((field) => Object.is(file[field], previous[field]))
        )
      }))
  )
}

export function Attachments({
  items,
  variant,
  wrap,
  disabled,
  fileIcons,
  fileMatchers,
  actions = DEFAULT_ATTACHMENT_ACTIONS,
  ...events
}: AttachmentsProps) {
  const makeList = () => ({ source: items, snapshot: items?.map((file) => ({ ...file })), removed: [] as string[] })
  const [current, setCurrent] = useState(makeList)
  const list = items === current.source && sameItems(items, current.snapshot) ? current : makeList()
  const files = normalizeAttachments(items, fileMatchers).filter((file) => !list.removed.includes(file.id))
  const picture = getAttachmentVariant(files, variant) === 'picture'
  const [preview, setPreview] = useState<{ images: Attachment[]; index: number }>()

  useIsomorphicLayoutEffect(() => {
    if (list !== current) setCurrent(list)
  }, [list, current])

  return (
    <div className="tr-attachments">
      {files.length > 0 && (
        <div
          className={`tr-attachments__file-list ${wrap ? 'wrap' : 'no-wrap'}`}
          onClick={(event) => event.stopPropagation()}
        >
          {files.map((file) => (
            <FileCard
              key={file.id}
              file={file}
              picture={picture}
              disabled={disabled}
              actions={actions}
              icon={getAttachmentIcon<ReactNode>(file.fileType, fileIcons, fileMatchers, defaultIcons)}
              onRemove={() => {
                if (disabled) return
                setCurrent({ ...list, removed: [...list.removed, file.id] })
                events.onRemove?.(file)
                events.onItemsChange?.(files.filter((item) => item.id !== file.id))
              }}
              onRetry={() => events.onRetry?.(file)}
              onPreview={(event) => {
                events.onPreview?.(event, file)
                if (event.defaultPrevented) return
                const selected = getAttachmentPreview(files, file)
                if (selected) setPreview(selected)
              }}
              onDownload={(event) => events.onDownload?.(event, file)}
              onAction={(action) => events.onAction?.({ action, file })}
            />
          ))}
        </div>
      )}
      {preview && (
        <ImagePreview
          {...preview}
          select={(index) => setPreview({ ...preview, index })}
          close={() => setPreview(undefined)}
        />
      )}
    </div>
  )
}

interface FileCardProps {
  file: NormalizedAttachment
  picture: boolean
  disabled?: boolean
  actions: readonly AttachmentAction[]
  icon: ReactNode
  onRemove: () => void
  onRetry: () => void
  onPreview: (event: MouseEvent) => void
  onDownload: (event: MouseEvent) => void
  onAction: (action: AttachmentAction) => void
}

function FileCard({
  file,
  picture,
  disabled,
  actions,
  icon,
  onRemove,
  onRetry,
  onPreview,
  onDownload,
  onAction,
}: FileCardProps) {
  const [downloader] = useState(createAttachmentDownloader)
  const mounted = useRef(false)
  useIsomorphicLayoutEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      downloader.dispose()
    }
  }, [downloader])
  const { fileType, name, url, size, status, message } = file
  const success = status === 'success'
  const uploading = status === 'uploading'

  function runAction(action: AttachmentAction, event: ReactMouseEvent<HTMLElement>) {
    event.stopPropagation()
    action.handler?.(file)
    if (action.type === 'download') {
      onDownload(event.nativeEvent)
      if (mounted.current) downloader.download(event.nativeEvent, file)
      else if (file.rawFile && !file.url) event.preventDefault()
    } else if (action.type === 'preview') {
      onPreview(event.nativeEvent)
    } else {
      onAction(action)
    }
  }

  const statusOverlay = !success && (
    <div className={`tr-file-card__status-overlay tr-file-card__status-overlay--${picture ? 'picture' : 'icon'}`}>
      {uploading ? (
        <div className="tr-file-card__status-icon tr-file-card__status-icon--loading">
          <IconUploadLoading />
          {picture && message && <span className="tr-file-card__status-icon--loading-text">{message}</span>}
        </div>
      ) : (
        <IconError
          className="tr-file-card__status-icon tr-file-card__status-icon--error"
          {...(picture ? { 'aria-label': '解析失败' } : {})}
        />
      )}
    </div>
  )

  return (
    <div
      className={`${picture ? 'tr-file-card--picture' : 'tr-file-card'} tr-file-card--${fileType} tr-file-card--${status}`}
      data-file-type={fileType}
      onClick={picture ? (event) => onPreview(event.nativeEvent) : undefined}
    >
      {!disabled && (
        <button
          type="button"
          className="tr-file-card__close-btn"
          aria-label="移除文件"
          onClick={(event) => {
            event.stopPropagation()
            onRemove()
          }}
        >
          <IconFileRemove />
        </button>
      )}
      {picture ? (
        <div className="tr-file-card__picture-container">
          <img src={url} alt={name} className="tr-file-card__picture-img" />
          {success && (
            <div className="tr-file-card__picture-overlay">
              <span className="tr-file-card__picture-overlay-text">预览</span>
            </div>
          )}
          {statusOverlay}
        </div>
      ) : (
        <div className="tr-file-card__default-container">
          <div
            className={`tr-file-card__icon${fileType === 'image' ? ' tr-file-card__icon--clickable' : ''}`}
            onClick={(event) => {
              event.stopPropagation()
              if (fileType === 'image') onPreview(event.nativeEvent)
            }}
          >
            <div className="tr-file-card__icon-wrapper">
              <span className="tr-file-card__file-icon">{icon}</span>
              {statusOverlay}
            </div>
          </div>
          <div className="tr-file-card__content">
            <div className="tr-file-card__info">
              <div className="tr-file-card__name" title={name}>
                {name}
              </div>
              <div className="tr-file-card__status">
                {success ? (
                  <div className="tr-file-card__status-success">
                    <div className="tr-file-card__status-info">
                      <span className="tr-file-card__file-type">{fileType.toUpperCase() || 'FILE'}</span>
                      {!!size && <span className="tr-file-card__file-size">{formatFileSize(size)}</span>}
                    </div>
                    <div className="tr-file-card__actions">
                      {actions.map((action, index) => (
                        <div className="tr-file-card__action-btn" key={index}>
                          {action.type === 'download' ? (
                            <a
                              className="tr-file-card__action-btn--download"
                              href={url || '#'}
                              target={url ? '_blank' : '_self'}
                              onClick={(event) => runAction(action, event)}
                            >
                              {action.label}
                            </a>
                          ) : (
                            <button
                              type="button"
                              className={`tr-file-card__action-btn--${action.type}`}
                              onClick={(event) => runAction(action, event)}
                            >
                              {action.label}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : uploading ? (
                  <div className="tr-file-card__status-uploading">
                    <span className="tr-file-card__uploading-text">上传中...</span>
                  </div>
                ) : (
                  <div className="tr-file-card__status-error">
                    <span className="tr-file-card__error-text">上传失败</span>
                    <button type="button" className="tr-file-card__retry-btn" onClick={onRetry}>
                      重试
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ImagePreview({
  images,
  index,
  select,
  close,
}: {
  images: Attachment[]
  index: number
  select: (index: number) => void
  close: () => void
}) {
  const current = images[index]
  const dialogRef = useRef<HTMLDialogElement>(null)
  useIsomorphicLayoutEffect(() => {
    if (dialogRef.current) return openButtonDialog(dialogRef.current)
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="tr-image-preview"
      aria-label="图片预览"
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <button type="button" className="tr-image-preview__close" aria-label="关闭预览" onClick={close}>
        <IconClose />
      </button>
      <div className="tr-image-preview__main">
        <button
          type="button"
          className="tr-image-preview__nav tr-image-preview__nav--left"
          aria-label="上一张"
          disabled={index === 0}
          onClick={() => select(index - 1)}
        >
          <IconArrowLeft />
        </button>
        <div className="tr-image-preview__content">
          <img className="tr-image-preview__image" src={current.url} alt={current.name} />
        </div>
        <button
          type="button"
          className="tr-image-preview__nav tr-image-preview__nav--right"
          aria-label="下一张"
          disabled={index === images.length - 1}
          onClick={() => select(index + 1)}
        >
          <IconArrowRight />
        </button>
      </div>
      <div className="tr-image-preview__footer">
        <div className="tr-image-preview__thumbnails">
          {images.map((image, i) => (
            <div
              key={image.id}
              className={`tr-image-preview__thumbnail${i === index ? ' tr-image-preview__thumbnail--active' : ''}`}
              onClick={() => select(i)}
            >
              <img src={image.url} alt={image.name} />
            </div>
          ))}
        </div>
      </div>
    </dialog>
  )
}
