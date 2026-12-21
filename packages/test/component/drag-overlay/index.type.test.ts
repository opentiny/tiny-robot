import {
  DragOverlay,
  TrDragOverlay,
  vDropzone,
  type DragOverlayProps,
  type DragOverlaySlots,
  type DropzoneBinding,
  type FileRejection,
} from '@opentiny/tiny-robot'
import type { Directive } from 'vue'

declare const target: HTMLElement | null
const props = {
  dragTarget: target,
  isDragging: true,
  overlayTitle: 'Drop files',
  overlayDescription: ['TXT'],
  fullscreen: false,
} satisfies DragOverlayProps
const original: InstanceType<typeof DragOverlay>['$props'] = props
const alias: InstanceType<typeof TrDragOverlay>['$props'] = props
const slots: DragOverlaySlots = { overlay: ({ isDragging }) => (isDragging ? 'Drop files' : '') }
type OverlaySlotScope = Parameters<NonNullable<DragOverlaySlots['overlay']>>[0]
const slotScope: Parameters<NonNullable<InstanceType<typeof TrDragOverlay>['$slots']['overlay']>>[0] = {
  isDragging: true,
} satisfies OverlaySlotScope

const binding = {
  accept: '.txt',
  multiple: true,
  maxFiles: 3,
  maxSize: 4,
  disabled: false,
  onDrop: (files: File[]) => void files[0]?.size,
  onError: (rejection: FileRejection) => void rejection.files[0]?.name,
  onDraggingChange: (dragging: boolean, element: HTMLElement | null) => void (dragging && element?.focus()),
} satisfies DropzoneBinding
const directive: Directive<HTMLElement, DropzoneBinding> = vDropzone

// @ts-expect-error A selector is not an overlay target.
const invalidTarget: DragOverlayProps = { dragTarget: '#zone' }
// @ts-expect-error The drop callback receives native Files.
const invalidDrop: DropzoneBinding['onDrop'] = (files: string[]) => void files
// @ts-expect-error Drag end can send a null target.
const invalidChange: DropzoneBinding['onDraggingChange'] = (dragging: boolean, element: HTMLElement) => void element

void [original, alias, slots, slotScope, binding, directive, invalidTarget, invalidDrop, invalidChange]
