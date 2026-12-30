import {
  areFloatingGeometryEqual,
  clampFloatingRect,
  clampFloatingRectByHandle,
  resolveFloatingConstraints,
  resolveFloatingRect,
  resolveFloatingStateFromRect,
  resolveViewportBounds,
  type FloatingBounds,
  type FloatingConstraints,
  type LayoutFloatingRect,
} from '@opentiny/tiny-robot-core/layout'

export type { FloatingBounds, FloatingConstraints, LayoutFloatingRect }
export {
  areFloatingGeometryEqual,
  clampFloatingRect,
  clampFloatingRectByHandle,
  resolveFloatingConstraints,
  resolveFloatingRect,
  resolveFloatingStateFromRect,
  resolveViewportBounds,
}

export {
  createFloatingRectFromState,
  DEFAULT_FLOATING_GAP,
  DEFAULT_FLOATING_HEIGHT,
  DEFAULT_FLOATING_OFFSET,
  DEFAULT_FLOATING_TOP,
  DEFAULT_FLOATING_WIDTH,
  DEFAULT_MIN_FLOATING_HEIGHT,
  DEFAULT_MIN_FLOATING_WIDTH,
} from '@opentiny/tiny-robot-core/layout'
