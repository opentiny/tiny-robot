import type { TrajectoryAxisOptions, TrajectoryItem, TrajectoryLabelStyle, TrajectoryTime } from '../types'

export const DEFAULT_LABEL_STYLES: Record<string, TrajectoryLabelStyle> = {
  info: { text: 'info', color: '#bfdbfe', textColor: '#2563eb' },
  model: { text: 'model', color: '#e2e8f0', textColor: '#475569' },
  success: { text: 'success', color: '#bbf7d0', textColor: '#16a34a' },
  warning: { text: 'warning', color: '#fef3c7', textColor: '#a16207' },
  error: { text: 'error', color: '#fecaca', textColor: '#dc2626' },
  analysis: {
    text: 'analysis',
    color: 'linear-gradient(90deg, #ddd6fe 0%, #fbcfe8 100%)',
    textColor: 'linear-gradient(90deg, #7c3aed 0%, #db2777 100%)',
  },
}

export interface NormalizedTrajectoryItem {
  readonly item: TrajectoryItem
  readonly start: number
  readonly end: number
  readonly duration: number
  readonly overlay: boolean
  readonly visible: boolean
  readonly lane: number
  readonly left: number
  readonly width: number
  readonly label: string
  readonly message: string
  readonly color: string
  readonly textColor: string
}

export interface TrajectoryTimeModel {
  readonly start: number
  readonly end: number
  readonly total: number
  readonly displayTotal: number
  readonly toPosition: (timestamp: number) => number
  readonly fromPosition: (position: number, edge: 'start' | 'end') => number
  readonly laneCount: number
  readonly items: readonly NormalizedTrajectoryItem[]
}

export function toTimestamp(value: TrajectoryTime, fieldName: string): number {
  let timestamp: number
  if (typeof value === 'number') timestamp = value
  else if (typeof value === 'string') timestamp = Date.parse(value)
  else {
    try {
      timestamp = Date.prototype.getTime.call(value)
    } catch {
      timestamp = Number.NaN
    }
  }
  if (!Number.isFinite(timestamp)) throw new Error(`Invalid trajectory ${fieldName}`)
  return timestamp
}

export function displayValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value)
  try {
    const serialized = JSON.stringify(value)
    if (serialized !== undefined) return serialized
  } catch {
    // Fall through to string conversion for circular or otherwise non-serializable values.
  }
  try {
    return String(value)
  } catch {
    return '[unserializable]'
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function createTimeScale(
  start: number,
  end: number,
  entries: readonly { start: number; end: number }[],
  compact: boolean,
) {
  const total = end - start
  const gaps: { start: number; end: number; displayAt: number; removedAfter: number }[] = []
  let removed = 0
  if (compact) {
    const spans = entries
      .filter((entry) => entry.end >= start && entry.start <= end)
      .map((entry) => ({ start: Math.max(start, entry.start), end: Math.min(end, entry.end) }))
      .sort((a, b) => a.start - b.start || a.end - b.end)
    let covered = start
    const addGap = (gapEnd: number) => {
      if (gapEnd <= covered) return
      const gapStart = covered
      const displayAt = gapStart - start - removed
      removed += gapEnd - gapStart
      gaps.push({ start: gapStart, end: gapEnd, displayAt, removedAfter: removed })
    }
    for (const span of spans) {
      addGap(span.start)
      covered = Math.max(covered, span.end)
    }
    addGap(end)
  }
  const displayTotal = total - removed
  const toPosition = (timestamp: number): number => {
    if (displayTotal <= 0) return 0.5
    const time = clamp(timestamp, start, end)
    let low = 0
    let high = gaps.length
    while (low < high) {
      const middle = Math.floor((low + high) / 2)
      if (gaps[middle].start < time) low = middle + 1
      else high = middle
    }
    const gap = gaps[low - 1]
    const removedAtTime = gap ? gap.removedAfter - Math.max(0, gap.end - time) : 0
    return clamp((time - start - removedAtTime) / displayTotal, 0, 1)
  }
  const fromPosition = (position: number, edge: 'start' | 'end'): number => {
    if (displayTotal <= 0) return edge === 'start' ? start : end
    const displayTime = clamp(position, 0, 1) * displayTotal
    let low = 0
    let high = gaps.length
    while (low < high) {
      const middle = Math.floor((low + high) / 2)
      if (gaps[middle].displayAt < displayTime) low = middle + 1
      else high = middle
    }
    const epsilon = 1e-7
    const matchingGap =
      low < gaps.length && Math.abs(gaps[low].displayAt - displayTime) < epsilon
        ? low
        : low > 0 && Math.abs(gaps[low - 1].displayAt - displayTime) < epsilon
          ? low - 1
          : -1
    if (matchingGap >= 0) {
      let first = matchingGap
      while (first > 0 && Math.abs(gaps[first - 1].displayAt - gaps[matchingGap].displayAt) < epsilon) first--
      if (edge === 'start') return gaps[first].start
      let last = matchingGap
      while (last + 1 < gaps.length && Math.abs(gaps[last + 1].displayAt - gaps[matchingGap].displayAt) < epsilon)
        last++
      return gaps[last].end
    }
    return clamp(start + displayTime + (low ? gaps[low - 1].removedAfter : 0), start, end)
  }
  return { displayTotal, toPosition, fromPosition }
}

function resolveLabelStyle(
  item: TrajectoryItem,
  labels: Readonly<Record<string, TrajectoryLabelStyle>>,
): { label: string; color: string; textColor: string } {
  const defaultStyle = DEFAULT_LABEL_STYLES[item.type]
  const customStyle = labels[item.type]
  return {
    label: item.label !== undefined ? displayValue(item.label) : (customStyle?.text ?? defaultStyle?.text ?? item.type),
    color: item.color ?? customStyle?.color ?? defaultStyle?.color ?? '#64748b',
    textColor: item.textColor ?? customStyle?.textColor ?? defaultStyle?.textColor ?? '#ffffff',
  }
}

export function normalizeTrajectory(
  items: readonly TrajectoryItem[],
  axis: TrajectoryAxisOptions | undefined,
  labels: Readonly<Record<string, TrajectoryLabelStyle>>,
): TrajectoryTimeModel {
  if (axis?.compact !== undefined && typeof axis.compact !== 'boolean') {
    throw new Error('Trajectory axis compact must be a boolean')
  }
  const seenIds = new Set<string>()
  const parsed = items.map((item) => {
    if (!item || typeof item !== 'object') throw new Error('Trajectory items must be objects')
    if (typeof item.id !== 'string' || !item.id) {
      throw new Error('Trajectory item id must be a non-empty string')
    }
    if (typeof item.type !== 'string') throw new Error(`Trajectory item type must be a string: ${item.id}`)
    if (seenIds.has(item.id)) throw new Error(`Duplicate trajectory item id: ${item.id}`)
    seenIds.add(item.id)
    const start = toTimestamp(item.startTime, `startTime for ${item.id}`)
    const end = toTimestamp(item.endTime, `endTime for ${item.id}`)
    if (end < start) throw new Error(`Trajectory item endTime must be >= startTime: ${item.id}`)
    return { item, start, end }
  })

  let itemStart = parsed.length ? Infinity : 0
  let itemEnd = parsed.length ? -Infinity : 0
  for (const entry of parsed) {
    if (entry.start < itemStart) itemStart = entry.start
    if (entry.end > itemEnd) itemEnd = entry.end
  }
  const axisStart = axis?.startTime === undefined ? undefined : toTimestamp(axis.startTime, 'axis startTime')
  const axisEnd = axis?.endTime === undefined ? undefined : toTimestamp(axis.endTime, 'axis endTime')
  const defaultStart = parsed.length ? itemStart : (axisEnd ?? 0)
  const defaultEnd = parsed.length ? itemEnd : (axisStart ?? 0)
  const start = axisStart ?? (axisEnd === undefined ? defaultStart : Math.min(defaultStart, axisEnd))
  const end = axisEnd ?? (axisStart === undefined ? defaultEnd : Math.max(defaultEnd, axisStart))
  if (end < start) throw new Error('Trajectory axis endTime must be >= startTime')

  const total = end - start
  const compact = axis?.compact !== false
  const scale = createTimeScale(start, end, parsed, compact)
  const normalized = parsed.map(({ item, start: itemStartTime, end: itemEndTime }) => {
    const visible = itemEndTime >= start && itemStartTime <= end
    const left = scale.toPosition(itemStartTime)
    const right = scale.toPosition(itemEndTime)
    const style = resolveLabelStyle(item, labels)
    return {
      item,
      start: itemStartTime,
      end: itemEndTime,
      duration: itemEndTime - itemStartTime,
      overlay: compact && itemEndTime === itemStartTime,
      visible,
      lane: 0,
      left,
      width: Math.max(0, right - left),
      message: displayValue(item.message),
      ...style,
    }
  })

  const laneCount = normalized.some((item) => item.visible) ? 1 : 0

  return { start, end, total, ...scale, laneCount, items: normalized }
}

function compactNumber(value: number): string {
  return value.toFixed(value >= 10 ? 0 : 1).replace(/\.0$/u, '')
}

export function formatDurationValue(durationMs: number): string {
  if (durationMs < 1000) return `${Math.round(durationMs)}ms`
  if (durationMs < 60_000) return `${compactNumber(durationMs / 1000)}s`
  const seconds = Math.floor(durationMs / 1000)
  const minutes = Math.floor(seconds / 60)
  return `${minutes}m ${seconds % 60}s`
}

export function formatClockDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':')
}

export function formatRelativeTime(timestamp: number, startTime: number): string {
  return formatDurationValue(Math.max(0, timestamp - startTime))
}
