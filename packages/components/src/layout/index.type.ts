import type { ComponentPublicInstance, VNode } from 'vue'
import type {
  LayoutAsideOpenDetail,
  LayoutAsideOptions,
  LayoutAsideResizeDetail,
  LayoutFloatingDragDetail,
  LayoutFloatingOptions,
  LayoutFloatingResizeDetail,
  LayoutFloatingState,
  LayoutSide,
} from '@opentiny/tiny-robot-core/layout'

export type {
  LayoutAsideCollapseEffect,
  LayoutAsideMode,
  LayoutAsideOpenDetail,
  LayoutAsideOptions,
  LayoutAsideResizeDetail,
  LayoutFloatingDragDetail,
  LayoutFloatingOptions,
  LayoutFloatingPlacement,
  LayoutFloatingResizeHandle,
  LayoutFloatingResizeDetail,
  LayoutFloatingState,
  LayoutMode,
  LayoutSide,
} from '@opentiny/tiny-robot-core/layout'

export interface LayoutAsideOpenValue {
  open: boolean
}

export interface LayoutAsideResizeValue {
  expandedWidth: number
}

export interface LayoutAsidePanelsProps {
  leftAside?: LayoutAsideOptions
  rightAside?: LayoutAsideOptions
}

export interface LayoutNormalProps extends LayoutAsidePanelsProps {
  mode: 'normal'
  floatingState?: never
  defaultFloatingState?: never
  floatingOptions?: never
}

type LayoutFloatingStateControlProps =
  | {
      floatingState?: LayoutFloatingState
      defaultFloatingState?: never
    }
  | {
      floatingState?: never
      defaultFloatingState?: LayoutFloatingState
    }

export type LayoutFloatingProps = LayoutAsidePanelsProps &
  LayoutFloatingStateControlProps & {
    mode: 'floating'
    floatingOptions?: LayoutFloatingOptions
    /** Use a drawer for the right dock when the surface cannot fit both sidebars and the main area. */
    rightAsideDrawerOnOverflow?: boolean
  }

export type LayoutProps = LayoutNormalProps | LayoutFloatingProps

export type LayoutScrollTargetComponent = Pick<ComponentPublicInstance, '$el'>

export type LayoutScrollTarget = HTMLElement | LayoutScrollTargetComponent | null | undefined

export interface LayoutProxyScrollbarProps {
  scrollTarget?: LayoutScrollTarget
}

export interface LayoutAsideToggleProps {
  side: LayoutSide
}

export interface LayoutEmits {
  'update:floatingState': [value: LayoutFloatingState]
  'floating-drag-start': [detail: LayoutFloatingDragDetail]
  'floating-drag': [detail: LayoutFloatingDragDetail]
  'floating-drag-end': [detail: LayoutFloatingDragDetail]
  'floating-resize-start': [detail: LayoutFloatingResizeDetail]
  'floating-resize': [detail: LayoutFloatingResizeDetail]
  'floating-resize-end': [detail: LayoutFloatingResizeDetail]

  'aside-open-change': [detail: LayoutAsideOpenDetail]
  'aside-resize-start': [detail: LayoutAsideResizeDetail]
  'aside-resize': [detail: LayoutAsideResizeDetail]
  'aside-resize-end': [detail: LayoutAsideResizeDetail]
  'left-aside-open-change': [detail: LayoutAsideOpenValue]
  'left-aside-resize-start': [detail: LayoutAsideResizeValue]
  'left-aside-resize': [detail: LayoutAsideResizeValue]
  'left-aside-resize-end': [detail: LayoutAsideResizeValue]
  'right-aside-open-change': [detail: LayoutAsideOpenValue]
  'right-aside-resize-start': [detail: LayoutAsideResizeValue]
  'right-aside-resize': [detail: LayoutAsideResizeValue]
  'right-aside-resize-end': [detail: LayoutAsideResizeValue]
}

export interface LayoutSlots {
  'left-aside'?: () => VNode | VNode[]
  header?: () => VNode | VNode[]
  main?: () => VNode | VNode[]
  footer?: () => VNode | VNode[]
  'right-aside'?: () => VNode | VNode[]
}
