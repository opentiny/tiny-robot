import { useCallback, useRef, useState, type HTMLAttributes, type ReactNode } from 'react'
import {
  bindDropzone,
  observeDragOverlay,
  type DragOverlayPosition,
  type DropzoneBinding,
} from '@opentiny/tiny-robot-core/dom'
import { IconDragOverlayUpload } from '@opentiny/tiny-robot-svgs/react'
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect'

export type { DropzoneBinding } from '@opentiny/tiny-robot-core/dom'
export type { FileRejection, DropzoneOptions } from '@opentiny/tiny-robot-core/drag-overlay'

export function useDropzone<Target extends HTMLElement = HTMLElement>(binding: DropzoneBinding) {
  const options = useRef(binding)
  const controller = useRef<ReturnType<typeof bindDropzone>>()

  useIsomorphicLayoutEffect(() => {
    options.current = binding
    controller.current?.update(binding)
  })

  return useCallback((target: Target | null) => {
    controller.current?.destroy()
    controller.current = target ? bindDropzone(target, options.current) : undefined
  }, [])
}

export interface DragOverlayProps extends HTMLAttributes<HTMLDivElement> {
  isDragging?: boolean
  dragTarget?: HTMLElement | null
  fullscreen?: boolean
  overlayTitle?: string
  overlayDescription?: string[]
  renderOverlay?: (context: { isDragging: boolean }) => ReactNode
}

export function DragOverlay({
  isDragging = false,
  dragTarget,
  fullscreen,
  overlayTitle,
  overlayDescription,
  renderOverlay,
  className,
  style,
  ...attributes
}: DragOverlayProps) {
  const target = isDragging ? dragTarget : null
  const [position, setPosition] = useState<{ target: HTMLElement; style: DragOverlayPosition }>()
  useIsomorphicLayoutEffect(() => {
    if (!target) {
      setPosition(undefined)
      return
    }
    return observeDragOverlay(target, (style) => setPosition({ target, style }))
  }, [target])

  if (!isDragging) return null
  return (
    <div
      {...attributes}
      className={['tr-drag-overlay', fullscreen && 'fullscreen', className].filter(Boolean).join(' ')}
      style={{ ...style, ...(target && position?.target === target ? position.style : { display: 'none' }) }}
    >
      {renderOverlay ? (
        renderOverlay({ isDragging })
      ) : (
        <div className="tr-drag-overlay__content">
          <div className="tr-drag-overlay__icon">
            <IconDragOverlayUpload width={80} height={80} role="img" aria-label="上传文件" />
          </div>
          <div className="tr-drag-overlay__text">
            <div className="tr-drag-overlay__title">{overlayTitle}</div>
            <div className="tr-drag-overlay__description">
              {overlayDescription?.map((line, index) => (
                <span key={index}>{line}</span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
