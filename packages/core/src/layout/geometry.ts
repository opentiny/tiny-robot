import type {
  LayoutFloatingOptions,
  LayoutFloatingPlacement,
  LayoutFloatingResizeHandle,
  LayoutFloatingState,
} from './types'
import {
  DEFAULT_FLOATING_HEIGHT,
  DEFAULT_FLOATING_OFFSET,
  DEFAULT_FLOATING_WIDTH,
  DEFAULT_MIN_FLOATING_HEIGHT,
  DEFAULT_MIN_FLOATING_WIDTH,
} from './types'

export interface LayoutFloatingRect {
  x: number
  y: number
  width: number
  height: number
}
export interface FloatingBounds {
  left: number
  top: number
  right: number
  bottom: number
}
export interface FloatingConstraints {
  minWidth: number
  maxWidth: number
  minHeight: number
  maxHeight: number
}
export const DEFAULT_FLOATING_GAP = 0
export const DEFAULT_FLOATING_TOP = DEFAULT_FLOATING_GAP
export const FLOATING_RESIZE_HANDLES: readonly LayoutFloatingResizeHandle[] = ['s', 'e', 'w', 'ne', 'nw', 'se', 'sw']
type FloatingStateInput = LayoutFloatingState & Partial<LayoutFloatingOptions>
type FloatingInput = LayoutFloatingRect | FloatingStateInput | undefined
type RectInput = Pick<LayoutFloatingRect, 'x' | 'y' | 'width' | 'height'>
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

export function resolveViewportBounds(
  viewportWidth = DEFAULT_FLOATING_WIDTH,
  viewportHeight = DEFAULT_FLOATING_HEIGHT,
  gap = DEFAULT_FLOATING_GAP,
  topGap = DEFAULT_FLOATING_TOP,
): FloatingBounds {
  return {
    left: gap,
    top: topGap,
    right: Math.max(gap, viewportWidth - gap),
    bottom: Math.max(topGap, viewportHeight - gap),
  }
}

export function resolveFloatingConstraints(
  bounds: FloatingBounds,
  source?: Partial<LayoutFloatingOptions>,
): FloatingConstraints {
  const maxWidth = Math.max(1, bounds.right - bounds.left)
  const maxHeight = Math.max(1, bounds.bottom - bounds.top)
  const minWidth = clamp(source?.minWidth ?? DEFAULT_MIN_FLOATING_WIDTH, 1, maxWidth)
  const minHeight = clamp(source?.minHeight ?? DEFAULT_MIN_FLOATING_HEIGHT, 1, maxHeight)
  return {
    minWidth,
    maxWidth: clamp(source?.maxWidth ?? maxWidth, minWidth, maxWidth),
    minHeight,
    maxHeight: clamp(source?.maxHeight ?? maxHeight, minHeight, maxHeight),
  }
}

function placementPosition(
  placement: LayoutFloatingPlacement,
  bounds: FloatingBounds,
  width: number,
  height: number,
  offsetX: number,
  offsetY: number,
) {
  switch (placement) {
    case 'top-left':
      return { x: bounds.left + offsetX, y: bounds.top + offsetY }
    case 'top-right':
      return { x: bounds.right - width - offsetX, y: bounds.top + offsetY }
    case 'bottom-left':
      return { x: bounds.left + offsetX, y: bounds.bottom - height - offsetY }
    case 'bottom-right':
      return { x: bounds.right - width - offsetX, y: bounds.bottom - height - offsetY }
    default:
      return { x: (bounds.left + bounds.right - width) / 2, y: (bounds.top + bounds.bottom - height) / 2 }
  }
}

export function clampFloatingRect(
  rect: RectInput,
  bounds: FloatingBounds,
  constraints = resolveFloatingConstraints(bounds),
): LayoutFloatingRect {
  const width = clamp(rect.width, constraints.minWidth, constraints.maxWidth)
  const height = clamp(rect.height, constraints.minHeight, constraints.maxHeight)
  return {
    width,
    height,
    x: clamp(rect.x, bounds.left, Math.max(bounds.left, bounds.right - width)),
    y: clamp(rect.y, bounds.top, Math.max(bounds.top, bounds.bottom - height)),
  }
}

export function clampFloatingRectByHandle(
  rect: RectInput,
  handle: LayoutFloatingResizeHandle,
  bounds: FloatingBounds,
  constraints = resolveFloatingConstraints(bounds),
): LayoutFloatingRect {
  const right = rect.x + rect.width
  const bottom = rect.y + rect.height
  let { x, y, width, height } = rect
  if (handle.includes('w')) {
    width = clamp(rect.width, constraints.minWidth, Math.min(constraints.maxWidth, right - bounds.left))
    x = right - width
  } else if (handle.includes('e'))
    width = clamp(rect.width, constraints.minWidth, Math.min(constraints.maxWidth, bounds.right - rect.x))
  if (handle.includes('n')) {
    height = clamp(rect.height, constraints.minHeight, Math.min(constraints.maxHeight, bottom - bounds.top))
    y = bottom - height
  } else if (handle.includes('s'))
    height = clamp(rect.height, constraints.minHeight, Math.min(constraints.maxHeight, bounds.bottom - rect.y))
  return clampFloatingRect({ x, y, width, height }, bounds, constraints)
}

export function createFloatingRectFromState(
  bounds: FloatingBounds,
  source?: FloatingStateInput,
  constraints = resolveFloatingConstraints(bounds, source),
): LayoutFloatingRect {
  const width = clamp(source?.width ?? DEFAULT_FLOATING_WIDTH, constraints.minWidth, constraints.maxWidth)
  const height = clamp(source?.height ?? DEFAULT_FLOATING_HEIGHT, constraints.minHeight, constraints.maxHeight)
  const position = placementPosition(
    source?.placement ?? 'center',
    bounds,
    width,
    height,
    source?.offsetX ?? DEFAULT_FLOATING_OFFSET,
    source?.offsetY ?? DEFAULT_FLOATING_OFFSET,
  )
  return clampFloatingRect({ ...position, width, height }, bounds, constraints)
}

export function resolveFloatingRect(
  input: FloatingInput,
  bounds: FloatingBounds,
  constraints = resolveFloatingConstraints(bounds, input && !('x' in input) ? input : undefined),
): LayoutFloatingRect {
  if (!input) return createFloatingRectFromState(bounds, undefined, constraints)
  return 'x' in input
    ? clampFloatingRect(input, bounds, constraints)
    : createFloatingRectFromState(bounds, input, constraints)
}

function nearestCorner(rect: LayoutFloatingRect, bounds: FloatingBounds): Exclude<LayoutFloatingPlacement, 'center'> {
  const horizontal = rect.x + rect.width / 2 <= (bounds.left + bounds.right) / 2 ? 'left' : 'right'
  const vertical = rect.y + rect.height / 2 <= (bounds.top + bounds.bottom) / 2 ? 'top' : 'bottom'
  return `${vertical}-${horizontal}` as Exclude<LayoutFloatingPlacement, 'center'>
}

function offsetFromRect(rect: LayoutFloatingRect, bounds: FloatingBounds, placement: LayoutFloatingPlacement) {
  switch (placement) {
    case 'top-left':
      return { x: rect.x - bounds.left, y: rect.y - bounds.top }
    case 'top-right':
      return { x: bounds.right - rect.width - rect.x, y: rect.y - bounds.top }
    case 'bottom-left':
      return { x: rect.x - bounds.left, y: bounds.bottom - rect.height - rect.y }
    case 'bottom-right':
      return { x: bounds.right - rect.width - rect.x, y: bounds.bottom - rect.height - rect.y }
    default:
      return null
  }
}

export function resolveFloatingStateFromRect(
  rect: LayoutFloatingRect,
  bounds: FloatingBounds,
  source?: Partial<FloatingStateInput>,
  normalizeCenter = true,
): LayoutFloatingState {
  const normalized = clampFloatingRect(rect, bounds, resolveFloatingConstraints(bounds, source))
  const sourcePlacement = source?.placement ?? 'center'
  const placement =
    normalizeCenter && sourcePlacement === 'center' ? nearestCorner(normalized, bounds) : sourcePlacement
  const offset = offsetFromRect(normalized, bounds, placement)
  return {
    placement,
    offsetX: offset?.x ?? source?.offsetX ?? DEFAULT_FLOATING_OFFSET,
    offsetY: offset?.y ?? source?.offsetY ?? DEFAULT_FLOATING_OFFSET,
    width: normalized.width,
    height: normalized.height,
  }
}

export function resizeFloatingRect(
  rect: LayoutFloatingRect,
  handle: LayoutFloatingResizeHandle,
  deltaX: number,
  deltaY: number,
): LayoutFloatingRect {
  let { x, y, width, height } = rect
  if (handle.includes('e')) width += deltaX
  if (handle.includes('w')) {
    x += deltaX
    width -= deltaX
  }
  if (handle.includes('s')) height += deltaY
  if (handle.includes('n')) {
    y += deltaY
    height -= deltaY
  }
  return { x, y, width, height }
}

export function areFloatingGeometryEqual(
  left: Pick<LayoutFloatingRect, 'x' | 'y' | 'width' | 'height'> | undefined,
  right: Pick<LayoutFloatingRect, 'x' | 'y' | 'width' | 'height'> | undefined,
) {
  return left?.x === right?.x && left?.y === right?.y && left?.width === right?.width && left?.height === right?.height
}
export const floatingRectsEqual = areFloatingGeometryEqual
