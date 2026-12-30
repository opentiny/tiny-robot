export type LayoutSide = 'left' | 'right'
export type LayoutAsideMode = 'dock' | 'drawer'
export type LayoutAsideCollapseEffect = 'overlay' | 'slide'
export type LayoutMode = 'normal' | 'floating'
export type LayoutFloatingPlacement = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center'
export type LayoutFloatingResizeHandle = 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

export interface LayoutFloatingState {
  placement: LayoutFloatingPlacement
  offsetX: number
  offsetY: number
  width: number
  height: number
}

export interface LayoutFloatingOptions {
  draggable?: boolean
  resizable?: boolean
  minWidth?: number
  maxWidth?: number
  minHeight?: number
  maxHeight?: number
}

export interface LayoutAsideOptions {
  mode?: LayoutAsideMode
  open?: boolean
  defaultOpen?: boolean
  expandedWidth?: number
  defaultExpandedWidth?: number
  minExpandedWidth?: number
  maxExpandedWidth?: number
  collapsedWidth?: number
  collapseEffect?: LayoutAsideCollapseEffect
  resizable?: boolean
}

export interface LayoutAsideOpenDetail {
  side: LayoutSide
  open: boolean
}

export interface LayoutAsideResizeDetail {
  side: LayoutSide
  expandedWidth: number
}

export type LayoutFloatingDragDetail = LayoutFloatingState
export type LayoutFloatingResizeDetail = LayoutFloatingState & { handle: LayoutFloatingResizeHandle }

export const DEFAULT_FLOATING_WIDTH = 420
export const DEFAULT_FLOATING_HEIGHT = 560
export const DEFAULT_FLOATING_OFFSET = 24
export const DEFAULT_MIN_FLOATING_WIDTH = 320
export const DEFAULT_MIN_FLOATING_HEIGHT = 240
