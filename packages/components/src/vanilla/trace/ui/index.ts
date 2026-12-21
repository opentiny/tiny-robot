import { displayValue, toTimestamp } from '../core/time'
import type { NormalizedTrajectoryItem, TrajectoryTimeModel } from '../core/time'
import type {
  TrajectoryDurationFormat,
  TrajectoryDetailsRenderer,
  TrajectoryMessages,
  TrajectoryRangeSelection,
  TrajectorySelectSource,
  TrajectoryTime,
} from '../types'
import { bindVanillaTheme } from '../../theme/service'

export interface TrajectoryRenderModel {
  readonly time: TrajectoryTimeModel
  readonly selectedId: string | null
  readonly selectedRange: TrajectoryRangeSelection | null
  readonly durationFormat: TrajectoryDurationFormat
  readonly messages: TrajectoryMessages
  readonly renderDetails?: TrajectoryDetailsRenderer
  readonly formatDuration: (durationMs: number, item: NormalizedTrajectoryItem['item']) => string
}

export interface TrajectoryUI {
  readonly host: HTMLElement
  render: (model: TrajectoryRenderModel) => void
  renderError: (error: Error) => void
  destroy: () => void
}

function createElement<K extends keyof HTMLElementTagNameMap>(
  document: Document,
  tagName: K,
  className: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tagName)
  element.className = className
  return element
}

function setText(element: HTMLElement, value: string): void {
  element.textContent = value
  element.title = value
}

function formatDetailValue(value: unknown): string {
  if (typeof value === 'string') return value
  try {
    const serialized = JSON.stringify(
      value,
      (_key, current) => (typeof current === 'bigint' ? `${current}n` : current),
      2,
    )
    if (serialized !== undefined) return serialized
  } catch {
    // Fall back to the same safe display conversion used by the list.
  }
  return displayValue(value)
}

function normalizeDetailValue(value: unknown, stack = new WeakSet<object>()): unknown {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    try {
      return normalizeDetailValue(JSON.parse(trimmed), stack)
    } catch {
      return trimmed
    }
  }
  if (value !== null && typeof value === 'object') {
    if (stack.has(value)) return '[circular]'
    stack.add(value)
    try {
      if (Object.prototype.toString.call(value) === '[object Date]') return String(value)
      if (Array.isArray(value)) return value.map((entry) => normalizeDetailValue(entry, stack))
      return Object.fromEntries(
        Object.entries(value)
          .sort(([left], [right]) => left.localeCompare(right))
          .map(([key, entry]) => [key, normalizeDetailValue(entry, stack)]),
      )
    } finally {
      stack.delete(value)
    }
  }
  return value
}

function sameDetailValue(left: unknown, right: unknown): boolean {
  try {
    return JSON.stringify(normalizeDetailValue(left)) === JSON.stringify(normalizeDetailValue(right))
  } catch {
    return formatDetailValue(left).trim() === formatDetailValue(right).trim()
  }
}

function formatDetailTime(timestamp: number): string {
  if (Math.abs(timestamp) < 100_000_000_000) {
    const sign = timestamp < 0 ? '-' : '+'
    return `${sign}${formatDetailDuration(Math.abs(timestamp))}`
  }
  const date = new Date(timestamp)
  const pad = (value: number, length = 2): string => String(value).padStart(length, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`
}

function detailTimestamp(value: unknown): number | undefined {
  if (value === undefined) return undefined
  try {
    return toTimestamp(value as TrajectoryTime, 'detail time')
  } catch {
    return undefined
  }
}

function formatDetailDuration(durationMs: number): string {
  if (durationMs < 1000) return `${Math.round(durationMs)} 毫秒`
  return `${(durationMs / 1000).toFixed(2)} 秒`
}

function formatStatus(value: unknown): string {
  switch (value) {
    case 'pending':
      return '等待中'
    case 'running':
      return '进行中'
    case 'success':
      return '已完成'
    case 'error':
      return '失败'
    case 'cancelled':
      return '已取消'
    default:
      return formatDetailValue(value)
  }
}

function isGradient(value: string): boolean {
  return /gradient\(/iu.test(value)
}

function isInSelectedRange(item: NormalizedTrajectoryItem, range: TrajectoryRangeSelection | null): boolean {
  return range !== null && item.start <= range.endTime && item.end >= range.startTime
}

function renderSegment(
  document: Document,
  item: NormalizedTrajectoryItem,
  selected: boolean,
  selectedRange: TrajectoryRangeSelection | null,
): HTMLButtonElement {
  const segment = createElement(document, 'button', 'tr-trajectory__segment')
  const overlay = item.overlay
  segment.type = 'button'
  segment.dataset.trTrajectoryId = item.item.id
  segment.dataset.trTrajectorySource = 'timeline'
  segment.dataset.trTrajectoryOverlay = String(overlay)
  segment.style.top = `${item.lane * 22}px`
  segment.style.left = `${item.left * 100}%`
  segment.style.height = '18px'
  segment.style.width = item.width > 0 ? `${item.width * 100}%` : '4px'
  segment.style.transform = item.width > 0 ? '' : 'translateX(-50%)'
  segment.style.background = item.color
  if (!overlay) {
    segment.style.boxSizing = 'border-box'
    segment.style.borderLeft = '1px solid var(--tr-trajectory-gap, var(--tr-trajectory-bg, #fff))'
    segment.style.borderRight = '1px solid var(--tr-trajectory-gap, var(--tr-trajectory-bg, #fff))'
  }
  if (overlay) {
    segment.style.opacity = '1'
    segment.style.zIndex = '6'
    segment.style.boxSizing = 'border-box'
    segment.style.boxShadow = 'none'
    segment.style.borderLeft = '1px solid var(--tr-trajectory-gap, var(--tr-trajectory-bg, #fff))'
    segment.style.borderRight = '1px solid var(--tr-trajectory-gap, var(--tr-trajectory-bg, #fff))'
  }
  segment.title = `${item.label} · ${item.message}`
  segment.setAttribute('aria-label', `${item.label}: ${item.message}`)
  segment.setAttribute('aria-pressed', String(selected))
  segment.classList.toggle('is-selected', selected)
  segment.classList.toggle('is-range-selected', isInSelectedRange(item, selectedRange))
  return segment
}

function layoutTimelineSegments(track: HTMLElement, items: readonly NormalizedTrajectoryItem[]): number {
  const trackWidth = track.clientWidth
  if (!trackWidth) return 1

  const segments = new Map(
    Array.from(track.querySelectorAll<HTMLButtonElement>('[data-tr-trajectory-source="timeline"]')).map((segment) => [
      segment.dataset.trTrajectoryId,
      segment,
    ]),
  )
  const overlayItems = items
    .filter((item) => item.overlay)
    .slice()
    .sort((left, right) => left.left - right.left)
  const layoutItems = items
    .filter((item) => !item.overlay)
    .slice()
    .sort((left, right) => left.start - right.start || left.end - right.end)
  let activeEnd = Number.NEGATIVE_INFINITY
  let activeVisualEnd = 0
  for (const item of layoutItems) {
    const start = item.left * trackWidth
    const width = Math.max(item.width * trackWidth, 4)
    const desiredWidth = item.width > 0 ? Math.max(width, 4) : width
    const desiredStart = item.width > 0 ? start : start - width / 2
    const sequential = item.start >= activeEnd
    const visualStart = sequential ? Math.max(desiredStart, activeVisualEnd) : desiredStart
    const visualWidth = Math.max(item.width > 0 ? Math.min(desiredWidth, trackWidth - visualStart) : desiredWidth, 4)
    const segment = segments.get(item.item.id)
    if (!segment) continue
    segment.style.top = '0px'
    segment.style.left = `${item.width > 0 ? visualStart : start}px`
    segment.style.width = `${visualWidth}px`
    segment.style.minWidth = '0'
    segment.style.transform = item.width > 0 ? '' : 'translateX(-50%)'
    if (item.end >= activeEnd) {
      activeEnd = item.end
      activeVisualEnd = visualStart + visualWidth
    }
  }
  // Points near the same pixel share the first lane as adjacent markers.
  // Their stored timestamps and the positions of duration segments are unchanged.
  const pointLeft = (item: NormalizedTrajectoryItem) =>
    Math.max(0, Math.min(trackWidth - 10, item.left * trackWidth - 5))
  for (let first = 0; first < overlayItems.length; ) {
    let last = first + 1
    while (
      last < overlayItems.length &&
      pointLeft(overlayItems[last]) - pointLeft(overlayItems[first]) < 10 * (last - first)
    )
      last++
    const count = last - first
    const width = Math.min(10, trackWidth / count)
    const groupLeft = Math.max(0, Math.min(trackWidth - width * count, pointLeft(overlayItems[first])))
    for (let index = first; index < last; index++) {
      const item = overlayItems[index]
      const segment = segments.get(item.item.id)
      if (!segment) continue
      segment.style.left = `${groupLeft + (index - first) * width}px`
      segment.style.top = '0px'
      segment.style.width = `${width}px`
      segment.style.minWidth = '0'
      segment.style.height = '18px'
      segment.style.transform = ''
    }
    first = last
  }
  return 1
}

function renderRangeSelection(document: Document, model: TrajectoryRenderModel): HTMLElement | undefined {
  if (model.selectedRange === null || model.time.displayTotal <= 0) return undefined
  const selection = createElement(document, 'div', 'tr-trajectory__range-selection')
  const left = model.time.toPosition(model.selectedRange.startTime) * 100
  const width = model.time.toPosition(model.selectedRange.endTime) * 100 - left
  selection.style.left = `${Math.max(0, Math.min(100, left))}%`
  selection.style.width = `${Math.max(0, Math.min(100 - left, width))}%`
  selection.setAttribute('aria-hidden', 'true')
  return selection
}

function renderRangeMasks(document: Document, model: TrajectoryRenderModel): HTMLElement[] {
  if (model.selectedRange === null || model.time.displayTotal <= 0) return []
  const start = model.time.toPosition(model.selectedRange.startTime)
  const end = model.time.toPosition(model.selectedRange.endTime)
  const left = createElement(document, 'div', 'tr-trajectory__range-mask tr-trajectory__range-mask--before')
  left.style.left = '0'
  left.style.width = `${start * 100}%`
  left.setAttribute('aria-hidden', 'true')
  const right = createElement(document, 'div', 'tr-trajectory__range-mask tr-trajectory__range-mask--after')
  right.style.left = `${end * 100}%`
  right.style.width = `${(1 - end) * 100}%`
  right.setAttribute('aria-hidden', 'true')
  return [left, right]
}

function renderRangeBoundaries(document: Document, model: TrajectoryRenderModel): HTMLElement[] {
  if (model.selectedRange === null || model.time.displayTotal <= 0) return []
  return ['start', 'end'].map((edge) => {
    const boundary = createElement(document, 'div', 'tr-trajectory__range-boundary')
    boundary.dataset.trTrajectoryRangeBoundary = edge
    boundary.setAttribute('aria-hidden', 'true')
    return boundary
  })
}

function positionRangeBoundaries(axis: HTMLElement, track: HTMLElement, model: TrajectoryRenderModel): void {
  if (model.selectedRange === null || model.time.displayTotal <= 0) return
  const axisRect = axis.getBoundingClientRect()
  const trackRect = track.getBoundingClientRect()
  const start = model.time.toPosition(model.selectedRange.startTime)
  const end = model.time.toPosition(model.selectedRange.endTime)
  const positions = { start, end }
  axis.querySelectorAll<HTMLElement>('[data-tr-trajectory-range-boundary]').forEach((boundary) => {
    const edge = boundary.dataset.trTrajectoryRangeBoundary as 'start' | 'end'
    boundary.style.left = `${trackRect.left - axisRect.left + trackRect.width * positions[edge]}px`
  })
}

function renderTimeline(document: Document, model: TrajectoryRenderModel): HTMLElement {
  const section = createElement(document, 'section', 'tr-trajectory__axis')
  section.setAttribute('aria-label', 'Trajectory timeline')

  const track = createElement(document, 'div', 'tr-trajectory__track')
  for (const item of model.time.items) {
    if (item.visible)
      track.append(renderSegment(document, item, item.item.id === model.selectedId, model.selectedRange))
  }
  const selection = renderRangeSelection(document, model)
  if (selection) track.append(selection)
  for (const mask of renderRangeMasks(document, model)) track.append(mask)
  for (const boundary of renderRangeBoundaries(document, model)) section.append(boundary)
  const laneCount = Math.max(1, model.time.laneCount)
  track.style.height = `${laneCount * 18 + Math.max(0, laneCount - 1) * 4}px`
  section.append(track)
  return section
}

function applyTimelineLayout(track: HTMLElement, model: TrajectoryRenderModel): void {
  const laneCount = layoutTimelineSegments(
    track,
    model.time.items.filter((item) => item.visible),
  )
  track.style.height = `${laneCount * 18 + Math.max(0, laneCount - 1) * 4}px`

  const segmentsByLane = new Map<number, HTMLButtonElement[]>()
  for (const segment of track.querySelectorAll<HTMLButtonElement>('[data-tr-trajectory-source="timeline"]')) {
    segment.classList.remove('is-lane-start', 'is-lane-end')
    const lane = Math.round(Number.parseFloat(segment.style.top) / 22)
    const laneSegments = segmentsByLane.get(lane) ?? []
    laneSegments.push(segment)
    segmentsByLane.set(lane, laneSegments)
  }
  for (const laneSegments of segmentsByLane.values()) {
    laneSegments.sort((left, right) => Number.parseFloat(left.style.left) - Number.parseFloat(right.style.left))
    const durationSegments = laneSegments.filter((segment) => segment.dataset.trTrajectoryOverlay !== 'true')
    const outerSegments = durationSegments.length > 0 ? durationSegments : laneSegments
    laneSegments[0]?.classList.add('is-lane-start')
    laneSegments.at(-1)?.classList.add('is-lane-end')
    outerSegments[0]?.classList.add('is-lane-start')
    outerSegments.at(-1)?.classList.add('is-lane-end')
  }
}

function renderItem(
  document: Document,
  item: NormalizedTrajectoryItem,
  model: TrajectoryRenderModel,
): HTMLButtonElement {
  const selected = item.item.id === model.selectedId
  const rangeSelected = isInSelectedRange(item, model.selectedRange)
  const row = createElement(document, 'button', 'tr-trajectory__item')
  row.type = 'button'
  row.dataset.trTrajectoryId = item.item.id
  row.dataset.trTrajectorySource = 'message'
  row.setAttribute('aria-pressed', String(selected))
  row.classList.toggle('is-selected', selected)
  row.classList.toggle('is-range-selected', rangeSelected)
  row.classList.toggle('is-range-dimmed', model.selectedRange !== null && !rangeSelected)

  const label = createElement(document, 'span', 'tr-trajectory__label')
  label.title = item.label
  label.style.background = item.color

  const labelText = createElement(document, 'span', 'tr-trajectory__label-text')
  setText(labelText, item.label)
  if (isGradient(item.textColor)) {
    labelText.style.backgroundImage = item.textColor
    labelText.style.backgroundClip = 'text'
    labelText.style.webkitBackgroundClip = 'text'
    labelText.style.color = 'transparent'
    labelText.style.webkitTextFillColor = 'transparent'
  } else {
    labelText.style.color = item.textColor
  }
  label.append(labelText)

  const message = createElement(document, 'span', 'tr-trajectory__message')
  setText(message, item.message)

  row.append(label, message)
  if (model.durationFormat !== 'none') {
    const duration = createElement(document, 'span', 'tr-trajectory__duration')
    setText(duration, model.formatDuration(item.duration, item.item))
    row.append(duration)
  }
  return row
}

function renderList(document: Document, model: TrajectoryRenderModel): HTMLElement {
  const list = createElement(document, 'div', 'tr-trajectory__list')
  list.classList.toggle('is-no-duration', model.durationFormat === 'none')
  for (const item of model.time.items) list.append(renderItem(document, item, model))
  return list
}

function renderDetailValue(document: Document, value: unknown): HTMLElement {
  const text = formatDetailValue(value)
  const element = createElement(document, typeof value === 'string' ? 'span' : 'pre', 'tr-trajectory__detail-value')
  setText(element, text)
  return element
}

function renderDetailField(document: Document, label: string, value: unknown): HTMLElement {
  const field = createElement(document, 'div', 'tr-trajectory__detail-field')
  const name = createElement(document, 'dt', 'tr-trajectory__detail-label')
  setText(name, label)
  const content = createElement(document, 'dd', 'tr-trajectory__detail-content')
  content.append(renderDetailValue(document, value))
  field.append(name, content)
  return field
}

function renderDetailSection(document: Document, label: string, content: HTMLElement): HTMLElement {
  const section = createElement(document, 'div', 'tr-trajectory__detail-section')
  section.dataset.trTrajectoryDetailOpen = 'true'
  const toggle = createElement(document, 'button', 'tr-trajectory__detail-section-toggle')
  toggle.type = 'button'
  toggle.setAttribute('aria-expanded', 'true')
  setText(toggle, label)
  toggle.addEventListener('click', () => {
    const open = section.dataset.trTrajectoryDetailOpen === 'true'
    section.dataset.trTrajectoryDetailOpen = String(!open)
    toggle.setAttribute('aria-expanded', String(!open))
    content.hidden = open
  })
  section.append(toggle, content)
  return section
}

function renderDetails(document: Document, model: TrajectoryRenderModel, onClose: () => void): HTMLElement | undefined {
  const selected = model.time.items.find((item) => item.item.id === model.selectedId)
  if (!selected) return undefined

  const panel = createElement(document, 'section', 'tr-trajectory__details')
  panel.dataset.trTrajectoryDetail = ''
  panel.setAttribute('aria-label', 'Selected trajectory details')
  if (selected.item.details?.status) panel.dataset.trTrajectoryStatus = selected.item.details.status

  const header = createElement(document, 'div', 'tr-trajectory__details-header')
  const title = createElement(document, 'strong', 'tr-trajectory__details-title')
  setText(title, '详情')
  const close = createElement(document, 'button', 'tr-trajectory__details-close')
  close.type = 'button'
  close.setAttribute('aria-label', '关闭详情')
  close.title = '关闭详情'
  close.textContent = '×'
  close.addEventListener('click', onClose)
  header.append(title, close)

  const body = createElement(document, 'div', 'tr-trajectory__details-body')
  if (model.renderDetails) {
    const customContent = model.renderDetails({ document, item: selected.item })
    if (customContent) body.append(customContent)
    panel.append(header, body)
    return panel
  }

  const fields = createElement(document, 'dl', 'tr-trajectory__details-fields')
  const details = selected.item.details
  const usage = details?.usage
  const totalTokens =
    usage?.totalTokens ??
    (typeof usage?.inputTokens === 'number' ? usage.inputTokens : 0) +
      (typeof usage?.outputTokens === 'number' ? usage.outputTokens : 0) +
      (typeof usage?.reasoningTokens === 'number' ? usage.reasoningTokens : 0)
  const source = details?.source ?? selected.label ?? selected.item.type
  fields.append(renderDetailField(document, '来源', source))
  if (details?.status !== undefined) fields.append(renderDetailField(document, '状态', formatStatus(details.status)))
  if (totalTokens > 0) fields.append(renderDetailField(document, 'Token', `${totalTokens} tok`))
  if (details?.model !== undefined) fields.append(renderDetailField(document, '模型', details.model))
  if (details?.request !== undefined) fields.append(renderDetailField(document, '请求', details.request))

  const preview = details?.preview ?? selected.message
  const previewContent = createElement(document, 'div', 'tr-trajectory__detail-preview')
  previewContent.append(renderDetailValue(document, preview))
  const previewSection = renderDetailSection(document, '预览', previewContent)

  const timing = details?.timing
  const firstTokenAt = detailTimestamp(timing?.firstTokenAt)
  const completedAt = detailTimestamp(timing?.completedAt) ?? selected.end
  const startedAt = selected.start
  const totalMs = typeof timing?.totalMs === 'number' ? timing.totalMs : Math.max(0, completedAt - startedAt)
  const ttftMs =
    typeof timing?.ttftMs === 'number'
      ? timing.ttftMs
      : firstTokenAt === undefined
        ? undefined
        : Math.max(0, firstTokenAt - startedAt)
  const generationMs =
    typeof timing?.generationMs === 'number'
      ? timing.generationMs
      : firstTokenAt === undefined
        ? undefined
        : Math.max(0, completedAt - firstTokenAt)
  const outputTokens = usage?.outputTokens
  const throughput =
    typeof timing?.throughput === 'number'
      ? timing.throughput
      : typeof outputTokens === 'number' && generationMs !== undefined && generationMs > 0
        ? outputTokens / (generationMs / 1000)
        : undefined
  const timingFields = createElement(document, 'dl', 'tr-trajectory__details-fields')
  timingFields.append(
    renderDetailField(document, '开始时间', formatDetailTime(startedAt)),
    renderDetailField(document, '总时长', formatDetailDuration(totalMs)),
  )
  if (ttftMs !== undefined)
    timingFields.append(renderDetailField(document, '首个 token 延迟', formatDetailDuration(ttftMs)))
  if (generationMs !== undefined)
    timingFields.append(renderDetailField(document, '生成', formatDetailDuration(generationMs)))
  if (throughput !== undefined)
    timingFields.append(renderDetailField(document, '吞吐量', `${throughput.toFixed(1)} tok/s`))
  const timingSection = renderDetailSection(document, '请求计时', timingFields)

  const sections: HTMLElement[] = [previewSection, timingSection]
  const tool =
    details?.tool === undefined ? undefined : typeof details.tool === 'string' ? { name: details.tool } : details.tool
  if (tool !== undefined) {
    const toolFields = createElement(document, 'dl', 'tr-trajectory__details-fields')
    toolFields.append(renderDetailField(document, '工具', tool.name))
    if (tool.input !== undefined) toolFields.append(renderDetailField(document, '输入', tool.input))
    if (tool.output !== undefined) toolFields.append(renderDetailField(document, '输出', tool.output))
    sections.push(renderDetailSection(document, '工具调用', toolFields))
  }
  const requestFields = createElement(document, 'dl', 'tr-trajectory__details-fields')
  if (details?.input !== undefined && !(tool?.input !== undefined && sameDetailValue(details.input, tool.input))) {
    requestFields.append(renderDetailField(document, '输入', details.input))
  }
  if (details?.output !== undefined && !(tool?.output !== undefined && sameDetailValue(details.output, tool.output))) {
    requestFields.append(renderDetailField(document, '输出', details.output))
  }
  if (requestFields.childElementCount > 0) {
    sections.push(renderDetailSection(document, '请求内容', requestFields))
  }
  if (details?.error !== undefined) {
    const errorFields = createElement(document, 'dl', 'tr-trajectory__details-fields')
    errorFields.append(renderDetailField(document, '错误', details.error))
    sections.push(renderDetailSection(document, '错误信息', errorFields))
  }

  const knownDetailKeys = new Set([
    'status',
    'source',
    'request',
    'model',
    'tool',
    'preview',
    'input',
    'output',
    'usage',
    'timing',
    'error',
  ])
  const extraFields = createElement(document, 'dl', 'tr-trajectory__details-fields')
  for (const [key, value] of Object.entries(details ?? {})) {
    if (!knownDetailKeys.has(key)) extraFields.append(renderDetailField(document, key, value))
  }
  if (extraFields.childElementCount > 0) sections.push(renderDetailSection(document, '其他信息', extraFields))

  body.append(fields, ...sections)
  panel.append(header, body)
  return panel
}

function getFocusedTarget(host: HTMLElement): { id: string; source: string } | undefined {
  const root = host.getRootNode()
  const active = root.nodeType === 9 || root.nodeType === 11 ? (root as Document | ShadowRoot).activeElement : null
  if (!active || active.nodeType !== 1 || !host.contains(active)) return undefined
  const element = active as HTMLElement
  const id = element.dataset.trTrajectoryId
  const source = element.dataset.trTrajectorySource
  return id && source ? { id, source } : undefined
}

type DetailsViewState = {
  itemId: string
  scrollTop: number
  openSections: Array<{ label: string; open: boolean }>
  focused: 'close' | string | undefined
}

function getActiveElement(host: HTMLElement): HTMLElement | undefined {
  const root = host.getRootNode()
  const active = root.nodeType === 9 || root.nodeType === 11 ? (root as Document | ShadowRoot).activeElement : null
  return active?.nodeType === 1 && host.contains(active) ? (active as HTMLElement) : undefined
}

function getDetailsViewState(host: HTMLElement, itemId: string | null): DetailsViewState | undefined {
  if (!itemId) return undefined
  const panel = host.querySelector<HTMLElement>('.tr-trajectory__details')
  if (!panel) return undefined
  const body = panel.querySelector<HTMLElement>('.tr-trajectory__details-body')
  if (!body) return undefined
  const sections = Array.from(panel.querySelectorAll<HTMLElement>('.tr-trajectory__detail-section'))
  const active = getActiveElement(host)
  let focused: DetailsViewState['focused']
  if (active?.classList.contains('tr-trajectory__details-close')) focused = 'close'
  else {
    const sectionIndex = sections.findIndex((section) => active !== undefined && section.contains(active))
    if (sectionIndex >= 0) {
      focused = sections[sectionIndex].querySelector<HTMLButtonElement>(
        '.tr-trajectory__detail-section-toggle',
      )?.textContent
    }
  }
  return {
    itemId,
    scrollTop: body.scrollTop,
    openSections: sections.map((section) => ({
      label: section.querySelector<HTMLButtonElement>('.tr-trajectory__detail-section-toggle')?.textContent ?? '',
      open: section.dataset.trTrajectoryDetailOpen !== 'false',
    })),
    focused,
  }
}

function restoreDetailsViewState(host: HTMLElement, state: DetailsViewState | undefined, itemId: string | null): void {
  if (!state || state.itemId !== itemId) return
  const panel = host.querySelector<HTMLElement>('.tr-trajectory__details')
  const body = panel?.querySelector<HTMLElement>('.tr-trajectory__details-body')
  if (!panel || !body) return
  const sections = Array.from(panel.querySelectorAll<HTMLElement>('.tr-trajectory__detail-section'))
  const sectionsByLabel = new Map(
    sections.map((section) => [
      section.querySelector<HTMLButtonElement>('.tr-trajectory__detail-section-toggle')?.textContent ?? '',
      section,
    ]),
  )
  state.openSections.forEach(({ label, open }) => {
    const section = sectionsByLabel.get(label)
    if (!section) return
    section.dataset.trTrajectoryDetailOpen = String(open)
    const toggle = section.querySelector<HTMLButtonElement>('.tr-trajectory__detail-section-toggle')
    const content = section.children[1] as HTMLElement | undefined
    toggle?.setAttribute('aria-expanded', String(open))
    if (content) content.hidden = !open
  })
  if (state.focused === 'close') panel.querySelector<HTMLButtonElement>('.tr-trajectory__details-close')?.focus()
  else if (typeof state.focused === 'string') {
    sectionsByLabel
      .get(state.focused)
      ?.querySelector<HTMLButtonElement>('.tr-trajectory__detail-section-toggle')
      ?.focus()
  }
  body.scrollTop = state.scrollTop
}

function restoreFocus(host: HTMLElement, target: { id: string; source: string } | undefined): void {
  if (!target) return
  const element = Array.from(host.querySelectorAll<HTMLElement>('[data-tr-trajectory-id]')).find(
    (candidate) =>
      candidate.dataset.trTrajectoryId === target.id && candidate.dataset.trTrajectorySource === target.source,
  )
  element?.focus()
}

export function createTrajectoryUI(options: {
  document: Document
  onSelect: (id: string, source: TrajectorySelectSource) => void
  onRangeSelect: (range: TrajectoryRangeSelection | null) => void
  onClearSelection: () => void
}): TrajectoryUI {
  const host = createElement(options.document, 'div', 'tr-trajectory')
  host.dataset.trTrajectory = ''
  let releaseTheme: (() => void) | undefined
  releaseTheme = bindVanillaTheme(host, options.document)
  let destroyed = false
  let currentModel: TrajectoryRenderModel | undefined
  let rendering = false
  let lastTrackWidth = -1
  const ResizeObserverConstructor = options.document.defaultView?.ResizeObserver
  const resizeObserver = ResizeObserverConstructor
    ? new ResizeObserverConstructor((entries) => {
        const width = Math.round(entries[0]?.contentRect.width ?? 0)
        if (width === lastTrackWidth) return
        lastTrackWidth = width
        const track = entries[0]?.target as HTMLElement | undefined
        if (currentModel && track && !rendering) {
          applyTimelineLayout(track, currentModel)
          const axis = track.closest<HTMLElement>('.tr-trajectory__axis')
          if (axis) positionRangeBoundaries(axis, track, currentModel)
        }
      })
    : undefined
  let suppressNextClick = false

  const handleClick = (event: MouseEvent): void => {
    if (destroyed) return
    if (suppressNextClick) {
      suppressNextClick = false
      event.preventDefault()
      return
    }
    const targetNode = event.target
    if (!targetNode) return
    const targetElement = targetNode as Element
    if (targetElement.nodeType !== 1) return
    const target = targetElement.closest<HTMLElement>('[data-tr-trajectory-id]')
    if (!target || !host.contains(target)) return
    const id = target.dataset.trTrajectoryId
    const source = target.dataset.trTrajectorySource
    if (!id || (source !== 'timeline' && source !== 'message')) return
    options.onSelect(id, source)
  }

  const timelineIdsAtPoint = (event: PointerEvent, fallbackId: string): string[] => {
    if (event.clientX === 0 && event.clientY === 0) return [fallbackId]
    const itemOrder = new Map(currentModel?.time.items.map((item, index) => [item.item.id, index]))
    const ids = Array.from(host.querySelectorAll<HTMLButtonElement>('[data-tr-trajectory-source="timeline"]'))
      .map((element) => {
        const rect = element.getBoundingClientRect()
        return { element, rect }
      })
      .filter(
        ({ rect }) =>
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom,
      )
      .map(({ element }, index) => ({ id: element.dataset.trTrajectoryId, index }))
      .filter((entry): entry is { id: string; index: number } => Boolean(entry.id))
      .sort((left, right) => (itemOrder.get(left.id) ?? left.index) - (itemOrder.get(right.id) ?? right.index))
      .map(({ id }) => id)
    return ids.length ? ids : [fallbackId]
  }

  const bindRangeSelection = (axis: HTMLElement, track: HTMLElement, model: TrajectoryRenderModel): void => {
    let drag: { pointerId: number; startTime: number; startX: number; moved: boolean; itemId?: string } | undefined
    const timeAt = (event: PointerEvent): number => {
      const rect = track.getBoundingClientRect()
      return Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)))
    }
    axis.addEventListener(
      'pointerdown',
      (event) => {
        const target = (event.target as Element | null)?.closest<HTMLElement>('[data-tr-trajectory-source="timeline"]')
        if (event.button !== 0 || (model.time.displayTotal <= 0 && !target)) return
        drag = {
          pointerId: event.pointerId,
          startTime: timeAt(event),
          startX: event.clientX,
          moved: false,
          ...(target?.dataset.trTrajectoryId === undefined ? {} : { itemId: target.dataset.trTrajectoryId }),
        }
        axis.setPointerCapture?.(event.pointerId)
      },
      true,
    )
    axis.addEventListener('pointermove', (event) => {
      if (!drag || drag.pointerId !== event.pointerId) return
      if (Math.abs(event.clientX - drag.startX) >= 8) {
        drag.moved = true
        axis.setPointerCapture?.(event.pointerId)
        event.preventDefault()
      }
    })
    axis.addEventListener('pointerup', (event) => {
      if (!drag || drag.pointerId !== event.pointerId) return
      const current = timeAt(event)
      const previous = drag
      drag = undefined
      if (axis.hasPointerCapture?.(event.pointerId)) axis.releasePointerCapture(event.pointerId)
      if (!previous.moved) {
        suppressNextClick = true
        setTimeout(() => {
          suppressNextClick = false
        }, 0)
        if (previous.itemId !== undefined) {
          const ids = timelineIdsAtPoint(event, previous.itemId)
          const selectedIndex = model.selectedId === null ? -1 : ids.indexOf(model.selectedId)
          const nextId = selectedIndex >= 0 ? ids[(selectedIndex + 1) % ids.length] : (ids[0] ?? previous.itemId)
          options.onSelect(nextId, 'timeline')
          return
        }
        const visibleCount = model.time.items.filter((item) => item.visible).length
        const width = 1 / Math.max(1, visibleCount)
        const start = Math.max(0, Math.min(timeAt(event) - width / 2, 1 - width))
        options.onRangeSelect({
          startTime: model.time.fromPosition(start, 'start'),
          endTime: model.time.fromPosition(start + width, 'end'),
        })
        return
      }
      if (model.time.displayTotal <= 0) {
        if (previous.itemId !== undefined) {
          const ids = timelineIdsAtPoint(event, previous.itemId)
          const selectedIndex = model.selectedId === null ? -1 : ids.indexOf(model.selectedId)
          const nextId = selectedIndex >= 0 ? ids[(selectedIndex + 1) % ids.length] : (ids[0] ?? previous.itemId)
          options.onSelect(nextId, 'timeline')
        }
        return
      }
      suppressNextClick = true
      setTimeout(() => {
        suppressNextClick = false
      }, 0)
      options.onRangeSelect({
        startTime: model.time.fromPosition(Math.min(previous.startTime, current), 'start'),
        endTime: model.time.fromPosition(Math.max(previous.startTime, current), 'end'),
      })
    })
    axis.addEventListener('pointercancel', () => {
      drag = undefined
    })
  }

  host.addEventListener('click', handleClick)

  const renderModel = (model: TrajectoryRenderModel): void => {
    if (destroyed) return
    rendering = true
    try {
      const previousModel = currentModel
      const focusedTarget = getFocusedTarget(host)
      const detailsState = getDetailsViewState(host, previousModel?.selectedId ?? null)
      if (!model.time.items.length) {
        const empty = createElement(options.document, 'div', 'tr-trajectory__empty')
        setText(empty, model.messages.empty)
        resizeObserver?.disconnect()
        host.replaceChildren(empty)
        currentModel = model
        return
      }
      const timeline = renderTimeline(options.document, model)
      const detail = renderDetails(options.document, model, options.onClearSelection)
      const content = createElement(options.document, 'div', 'tr-trajectory__content')
      const main = createElement(options.document, 'div', 'tr-trajectory__main')
      content.classList.toggle('has-details', detail !== undefined)
      main.append(timeline, renderList(options.document, model))
      content.append(main)
      if (detail) content.append(detail)
      resizeObserver?.disconnect()
      host.replaceChildren(content)
      currentModel = model
      const track = timeline.querySelector<HTMLElement>('.tr-trajectory__track')
      if (track) {
        bindRangeSelection(timeline, track, model)
        applyTimelineLayout(track, model)
        positionRangeBoundaries(timeline, track, model)
        lastTrackWidth = Math.round(track.clientWidth)
        resizeObserver?.observe(track)
      }
      restoreFocus(host, focusedTarget)
      restoreDetailsViewState(host, detailsState, model.selectedId)
    } finally {
      rendering = false
    }
  }

  const controller: TrajectoryUI = {
    host,
    render: renderModel,

    renderError(error): void {
      if (destroyed) return
      currentModel = undefined
      resizeObserver?.disconnect()
      const message = createElement(options.document, 'div', 'tr-trajectory__error')
      setText(message, error.message)
      host.replaceChildren(message)
    },

    destroy(): void {
      if (destroyed) return
      destroyed = true
      currentModel = undefined
      resizeObserver?.disconnect()
      host.removeEventListener('click', handleClick)
      releaseTheme?.()
      releaseTheme = undefined
      host.remove()
    },
  }

  return controller
}
