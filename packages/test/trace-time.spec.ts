import { expect, test } from '@playwright/test'
import { DEFAULT_LABEL_STYLES, displayValue, normalizeTrajectory } from '../components/src/vanilla/trace/core/time'
import type { TrajectoryItem } from '../components/src/vanilla'

test.describe('Trace time normalization', () => {
  test('compacts idle gaps while preserving actual event times and execution durations', () => {
    const items: TrajectoryItem[] = [
      { id: 'welcome', type: 'message', message: 'welcome', startTime: 1000, endTime: 1000 },
      { id: 'user', type: 'message', message: 'user', startTime: 61000, endTime: 61000 },
      { id: 'wait', type: 'info', message: 'wait', startTime: 61000, endTime: 61500 },
      { id: 'reason', type: 'analysis', message: 'reason', startTime: 61500, endTime: 62500 },
      { id: 'next', type: 'message', message: 'next', startTime: 125000, endTime: 125000 },
    ]
    const result = normalizeTrajectory(items, { compact: true }, DEFAULT_LABEL_STYLES)

    expect(result.items.map((item) => item.left)).toEqual([0, 0, 0, 1 / 3, 1])
    expect(result.items.map((item) => item.duration)).toEqual([0, 0, 500, 1000, 0])
    expect(result.fromPosition(0, 'start')).toBe(1000)
    expect(result.fromPosition(0, 'end')).toBe(61000)
    expect(result.fromPosition(1, 'start')).toBe(62500)
    expect(result.fromPosition(1, 'end')).toBe(125000)
    expect(result.fromPosition(0.5, 'start')).toBe(61750)
    expect(items[1].startTime).toBe(61000)
    const linear = normalizeTrajectory(items, { compact: false }, DEFAULT_LABEL_STYLES)
    expect(linear.toPosition(61000)).toBeCloseTo(60000 / 124000)
  })

  test('compacts idle gaps by default and allows opting into linear time', () => {
    const items: TrajectoryItem[] = [
      { id: 'first', type: 'info', message: '', startTime: 0, endTime: 100 },
      { id: 'second', type: 'success', message: '', startTime: 1000, endTime: 1100 },
    ]

    const compact = normalizeTrajectory(items, undefined, DEFAULT_LABEL_STYLES)
    const linear = normalizeTrajectory(items, { compact: false }, DEFAULT_LABEL_STYLES)

    expect(compact.displayTotal).toBe(200)
    expect(linear.displayTotal).toBe(1100)
    expect(compact.items.map((item) => item.left)).toEqual([0, 0.5])
  })

  test('includes overlay points in axis bounds without creating extra lanes', () => {
    const model = normalizeTrajectory(
      [
        {
          id: 'history',
          type: 'message',
          message: 'history',
          startTime: 1000,
          endTime: 1000,
        },
        { id: 'user', type: 'message', message: 'question', startTime: 1000, endTime: 1000 },
        { id: 'wait', type: 'info', message: 'wait', startTime: 1000, endTime: 1200 },
        { id: 'reply', type: 'message', message: 'reply', startTime: 1200, endTime: 1800 },
      ],
      { compact: true },
      DEFAULT_LABEL_STYLES,
    )

    expect([model.start, model.end, model.laneCount]).toEqual([1000, 1800, 1])
    expect(model.items.map((item) => item.visible)).toEqual([true, true, true, true])
    expect(model.items[0].duration).toBe(0)
    expect(model.items).toHaveLength(4)
  })

  test('supports overlay points with automatic and explicit axis bounds', () => {
    const items: TrajectoryItem[] = [
      { id: 'user', type: 'message', message: 'question', startTime: 1000, endTime: 1000 },
    ]
    const automatic = normalizeTrajectory(items, { compact: true }, DEFAULT_LABEL_STYLES)
    const explicit = normalizeTrajectory(items, { startTime: 10, endTime: 20, compact: true }, DEFAULT_LABEL_STYLES)

    expect([automatic.start, automatic.end, automatic.laneCount]).toEqual([1000, 1000, 1])
    expect([explicit.start, explicit.end, explicit.laneCount]).toEqual([10, 20, 0])
    expect(explicit.items[0].visible).toBe(false)
    expect(explicit.items[0].start).toBe(1000)
  })

  test('compacts gaps between overlapping intervals without shortening the overlap', () => {
    const items: TrajectoryItem[] = [
      { id: 'first', type: 'info', message: '', startTime: 1000, endTime: 2000 },
      { id: 'overlap', type: 'info', message: '', startTime: 1500, endTime: 2500 },
      { id: 'last', type: 'info', message: '', startTime: 5000, endTime: 5500 },
    ]
    const result = normalizeTrajectory(items, { compact: true }, DEFAULT_LABEL_STYLES)
    expect(result.displayTotal).toBe(2000)
    expect(result.items.map((item) => [item.left, item.width])).toEqual([
      [0, 0.5],
      [0.25, 0.5],
      [0.75, 0.25],
    ])
    expect(result.laneCount).toBe(1)
    expect(result.fromPosition(0.75, 'start')).toBe(2500)
    expect(result.fromPosition(0.75, 'end')).toBe(5000)
  })

  test('maps a compacted gap boundary to the adjacent real times', () => {
    const result = normalizeTrajectory(
      [
        { id: 'before-gap', type: 'info', message: '', startTime: 0, endTime: 7 },
        { id: 'after-gap', type: 'success', message: '', startTime: 100, endTime: 118 },
      ],
      undefined,
      DEFAULT_LABEL_STYLES,
    )

    expect(result.fromPosition(0.28, 'start')).toBe(7)
    expect(result.fromPosition(0.28, 'end')).toBe(100)
  })

  test('keeps the outer boundaries when multiple gaps collapse together', () => {
    const result = normalizeTrajectory(
      [
        { id: 'first', type: 'info', message: '', startTime: 0, endTime: 10 },
        { id: 'point', type: 'success', message: '', startTime: 100, endTime: 100 },
        { id: 'last', type: 'warning', message: '', startTime: 200, endTime: 210 },
      ],
      undefined,
      DEFAULT_LABEL_STYLES,
    )

    expect(result.fromPosition(0.5, 'start')).toBe(10)
    expect(result.fromPosition(0.5, 'end')).toBe(200)
  })

  test('keeps all overlapping records on the main timeline', () => {
    const result = normalizeTrajectory(
      [
        { id: 'prepare', type: 'info', message: '', startTime: 0, endTime: 800 },
        { id: 'request', type: 'analysis', message: '', startTime: 800, endTime: 3400 },
        { id: 'tool', type: 'warning', message: '', startTime: 1500, endTime: 2600 },
        { id: 'reply', type: 'success', message: '', startTime: 3400, endTime: 4000 },
      ],
      undefined,
      DEFAULT_LABEL_STYLES,
    )

    expect(result.items.map((item) => item.lane)).toEqual([0, 0, 0, 0])
    expect(result.laneCount).toBe(1)
  })

  test('normalizes large item collections without spreading arguments', () => {
    const items: TrajectoryItem[] = Array.from({ length: 100_000 }, (_, index) => ({
      id: `item-${index}`,
      type: 'info',
      message: 'item',
      startTime: index,
      endTime: index + 1,
    }))

    const model = normalizeTrajectory(items, undefined, DEFAULT_LABEL_STYLES)

    expect(model.items).toHaveLength(100_000)
  })

  test('normalizes heavily overlapping collections as one main timeline', () => {
    const items: TrajectoryItem[] = Array.from({ length: 10_000 }, (_, index) => ({
      id: `overlap-${index}`,
      type: 'info',
      message: 'overlap',
      startTime: 0,
      endTime: 1,
    }))

    const model = normalizeTrajectory(items, undefined, DEFAULT_LABEL_STYLES)

    expect(model.items).toHaveLength(10_000)
    expect(model.laneCount).toBe(1)
  })

  test('keeps non-serializable display values safe', () => {
    const circular: Record<string, unknown> = {}
    circular.self = circular
    const nullPrototype = Object.create(null) as Record<string, unknown>
    nullPrototype.self = nullPrototype

    expect(displayValue(circular)).toBe('[object Object]')
    expect(displayValue(nullPrototype)).toBe('[unserializable]')
  })
})
