import { describe, expect, it } from 'vitest'
import {
  areFloatingGeometryEqual,
  clampFloatingRectByHandle,
  resolveFloatingConstraints,
  resolveFloatingRect,
  resolveFloatingStateFromRect,
  resolveViewportBounds,
  resizeFloatingRect,
} from '../src/layout'

const bounds = resolveViewportBounds(640, 600)

describe('layout floating geometry', () => {
  it('clamps initial state to viewport and min/max constraints', () => {
    const rect = resolveFloatingRect(
      { placement: 'top-left', offsetX: 900, offsetY: 900, width: 80, height: 80 },
      bounds,
      resolveFloatingConstraints(bounds, { minWidth: 320, minHeight: 240 }),
    )
    expect(rect).toEqual({ x: 320, y: 360, width: 320, height: 240 })
  })

  it('applies explicit state constraints before calculating placement', () => {
    const rect = resolveFloatingRect(
      { placement: 'center', offsetX: 0, offsetY: 0, width: 900, height: 700, maxWidth: 360, maxHeight: 280 },
      bounds,
    )
    expect(rect.width).toBe(360)
    expect(rect.height).toBe(280)
    expect(rect.x).toBe(140)
    expect(rect.y).toBe(160)
  })

  it('keeps a non-center placement while deriving the controlled state', () => {
    const start = resolveFloatingRect(
      { placement: 'top-left', offsetX: 80, offsetY: 120, width: 420, height: 340 },
      bounds,
    )
    const next = { ...start, x: 200, y: 180 }
    expect(resolveFloatingStateFromRect(next, bounds, { placement: 'top-left' }).placement).toBe('top-left')
    expect(resolveFloatingStateFromRect(next, bounds, { placement: 'top-left' }).offsetX).toBe(200)
  })

  it('normalizes a center placement to the nearest corner after interaction', () => {
    const state = resolveFloatingStateFromRect({ x: 20, y: 20, width: 320, height: 240 }, bounds, {
      placement: 'center',
    })
    expect(state.placement).toBe('top-left')
  })

  it('clamps west/north handles without changing the opposite edge', () => {
    const start = { x: 100, y: 100, width: 320, height: 240 }
    const raw = resizeFloatingRect(start, 'nw', 200, 200)
    const next = clampFloatingRectByHandle(
      raw,
      'nw',
      bounds,
      resolveFloatingConstraints(bounds, { minWidth: 320, minHeight: 240 }),
    )
    expect(next.width).toBe(320)
    expect(next.height).toBe(240)
    expect(next.x + next.width).toBe(start.x + start.width)
    expect(next.y + next.height).toBe(start.y + start.height)
  })

  it('compares geometry without object identity assumptions', () => {
    expect(areFloatingGeometryEqual({ x: 1, y: 2, width: 3, height: 4 }, { x: 1, y: 2, width: 3, height: 4 })).toBe(
      true,
    )
    expect(areFloatingGeometryEqual({ x: 1, y: 2, width: 3, height: 4 }, { x: 1, y: 2, width: 3, height: 5 })).toBe(
      false,
    )
  })
})
