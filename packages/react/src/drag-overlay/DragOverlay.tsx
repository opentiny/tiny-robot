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
export type { DropzoneOptions } from '@opentiny/tiny-robot-core/drag-overlay'
export type { FileRejection as CoreFileRejection } from '@opentiny/tiny-robot-core/drag-overlay'
export type FileRejection = import('@opentiny/tiny-robot-core/drag-overlay').FileRejection<File>

export function useDropzone<Target extends HTMLElement = HTMLElement>(binding: DropzoneBinding) {
  const target = useRef<Target | null>(null)
  const controller = useRef<{ target: Target; zone: ReturnType<typeof bindDropzone> }>()

  const syncTarget = useCallback(
    (element: Target | null) => {
      // Ref cleanup precedes layout effects, so settle replaced targets with the committed callbacks here.
      controller.current?.zone.update(binding)
      if (controller.current?.target !== element) {
        controller.current?.zone.destroy()
        controller.current = element ? { target: element, zone: bindDropzone(element, binding) } : undefined
      }
    },
    [binding],
  )

  useIsomorphicLayoutEffect(() => syncTarget(target.current))

  useIsomorphicLayoutEffect(
    () => () => {
      controller.current?.zone.destroy()
      controller.current = undefined
    },
    [],
  )

  return useCallback(
    (element: Target | null) => {
      target.current = element
      if (element) {
        syncTarget(element)
      } else {
        const detached = controller.current
        // A child can remove the ref without rerendering the hook owner. Allow the current commit to replace it first.
        if (detached) {
          queueMicrotask(() => {
            if (target.current === null && controller.current === detached) {
              controller.current = undefined
              detached.zone.destroy()
            }
          })
        }
      }
    },
    [syncTarget],
  )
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
