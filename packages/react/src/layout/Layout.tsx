import {
  FLOATING_RESIZE_HANDLES,
  clampFloatingRect,
  clampFloatingRectByHandle,
  resolveFloatingConstraints,
  resolveFloatingRect,
  resolveFloatingStateFromRect,
  resolveViewportBounds,
  resizeFloatingRect,
  type LayoutAsideOpenDetail,
  type LayoutAsideOptions,
  type LayoutAsideResizeDetail,
  type LayoutFloatingDragDetail,
  type LayoutFloatingOptions,
  type LayoutFloatingResizeDetail,
  type LayoutFloatingResizeHandle,
  type LayoutFloatingState,
  type LayoutFloatingRect,
  type LayoutMode,
  type LayoutSide,
} from '@opentiny/tiny-robot-core/layout'
import { createPortal } from 'react-dom'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'

const proxyScrollbarTargetOwners = new WeakMap<HTMLElement, number>()

function acquireProxyScrollbarTarget(target: HTMLElement) {
  proxyScrollbarTargetOwners.set(target, (proxyScrollbarTargetOwners.get(target) ?? 0) + 1)
  target.classList.add('tr-layout-proxy-scrollbar-target')
}

function releaseProxyScrollbarTarget(target: HTMLElement) {
  const owners = (proxyScrollbarTargetOwners.get(target) ?? 1) - 1
  if (owners <= 0) {
    proxyScrollbarTargetOwners.delete(target)
    target.classList.remove('tr-layout-proxy-scrollbar-target')
  } else {
    proxyScrollbarTargetOwners.set(target, owners)
  }
}

export type {
  LayoutAsideCollapseEffect,
  LayoutAsideMode,
  LayoutAsideOpenDetail,
  LayoutAsideResizeDetail,
  LayoutFloatingDragDetail,
  LayoutFloatingOptions,
  LayoutFloatingPlacement,
  LayoutFloatingResizeDetail,
  LayoutFloatingResizeHandle,
  LayoutFloatingState,
  LayoutMode,
  LayoutSide,
} from '@opentiny/tiny-robot-core/layout'

export interface LayoutProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  mode: LayoutMode
  leftAside?: LayoutAsideOptions
  rightAside?: LayoutAsideOptions
  leftAsideContent?: ReactNode
  header?: ReactNode
  main?: ReactNode
  footer?: ReactNode
  rightAsideContent?: ReactNode
  floatingState?: LayoutFloatingState
  defaultFloatingState?: LayoutFloatingState
  floatingOptions?: LayoutFloatingOptions
  rightAsideDrawerOnOverflow?: boolean
  onFloatingStateChange?: (value: LayoutFloatingState) => void
  onFloatingDragStart?: (detail: LayoutFloatingDragDetail) => void
  onFloatingDrag?: (detail: LayoutFloatingDragDetail) => void
  onFloatingDragEnd?: (detail: LayoutFloatingDragDetail) => void
  onFloatingResizeStart?: (detail: LayoutFloatingResizeDetail) => void
  onFloatingResize?: (detail: LayoutFloatingResizeDetail) => void
  onFloatingResizeEnd?: (detail: LayoutFloatingResizeDetail) => void
  onAsideOpenChange?: (detail: LayoutAsideOpenDetail) => void
  onAsideResizeStart?: (detail: LayoutAsideResizeDetail) => void
  onAsideResize?: (detail: LayoutAsideResizeDetail) => void
  onAsideResizeEnd?: (detail: LayoutAsideResizeDetail) => void
  onLeftAsideOpenChange?: (detail: { open: boolean }) => void
  onRightAsideOpenChange?: (detail: { open: boolean }) => void
  onLeftAsideResizeStart?: (detail: { expandedWidth: number }) => void
  onLeftAsideResize?: (detail: { expandedWidth: number }) => void
  onLeftAsideResizeEnd?: (detail: { expandedWidth: number }) => void
  onRightAsideResizeStart?: (detail: { expandedWidth: number }) => void
  onRightAsideResize?: (detail: { expandedWidth: number }) => void
  onRightAsideResizeEnd?: (detail: { expandedWidth: number }) => void
}

interface AsideState {
  side: LayoutSide
  options?: LayoutAsideOptions
  open: boolean
  width: number
}

interface LayoutContextValue {
  mode: LayoutMode
  left: { isOpen: boolean; toggle: () => void }
  right: { isOpen: boolean; toggle: () => void }
}

const LayoutContext = createContext<LayoutContextValue | null>(null)

const DEFAULTS = {
  left: { open: true, minWidth: 200, expandedWidth: 300, maxWidth: 560 },
  right: { open: false, minWidth: 240, expandedWidth: 320, maxWidth: 640 },
} as const

function resolveAside(side: LayoutSide, options: LayoutAsideOptions | undefined, current?: AsideState): AsideState {
  const defaults = DEFAULTS[side as 'left' | 'right']
  const min = Math.max(0, options?.minExpandedWidth ?? defaults.minWidth)
  const max = Math.max(min, options?.maxExpandedWidth ?? defaults.maxWidth)
  const width = Math.min(
    max,
    Math.max(min, options?.expandedWidth ?? current?.width ?? options?.defaultExpandedWidth ?? defaults.expandedWidth),
  )
  const open = options?.open ?? current?.open ?? options?.defaultOpen ?? defaults.open
  return { side, options, open, width }
}

function classNames(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ')
}

function asideClass(state: AsideState) {
  const mode = state.options?.mode ?? 'dock'
  const rail = mode === 'dock' && !state.open && (state.options?.collapsedWidth ?? 0) > 0
  const hidden = !state.open && !rail
  return classNames(
    `tr-layout__aside--${state.side}`,
    `tr-layout__aside--effect-${state.options?.collapseEffect ?? 'overlay'}`,
    mode === 'dock' && 'tr-layout__aside--dock',
    mode === 'drawer' && 'tr-layout__aside--drawer',
    state.open && 'tr-layout__aside--expanded',
    rail && 'tr-layout__aside--rail',
    hidden && 'tr-layout__aside--hidden',
  )
}

function layoutStateClasses(left: AsideState, right: AsideState, hasLeftAside: boolean, hasRightAside: boolean) {
  const leftMode = left.options?.mode ?? 'dock'
  const rightMode = right.options?.mode ?? 'dock'
  const leftRail = leftMode === 'dock' && !left.open && (left.options?.collapsedWidth ?? 0) > 0
  const rightRail = rightMode === 'dock' && !right.open && (right.options?.collapsedWidth ?? 0) > 0
  return classNames(
    hasLeftAside && leftMode === 'dock' && 'tr-layout--left-dock',
    hasLeftAside && leftMode === 'drawer' && 'tr-layout--left-drawer',
    hasLeftAside && left.open && 'tr-layout--left-expanded',
    hasLeftAside && leftRail && 'tr-layout--left-rail',
    hasRightAside && rightMode === 'dock' && 'tr-layout--right-dock',
    hasRightAside && rightMode === 'drawer' && 'tr-layout--right-drawer',
    hasRightAside && right.open && 'tr-layout--right-expanded',
    hasRightAside && rightRail && 'tr-layout--right-rail',
  )
}

type AsideToggleProps = Omit<HTMLAttributes<HTMLButtonElement>, 'children'> & {
  side: LayoutSide
  children?: ReactNode | ((isOpen: boolean) => ReactNode)
  disabled?: boolean
}

function AsideToggle({ side, children, disabled, ...attrs }: AsideToggleProps) {
  const context = useContext(LayoutContext)
  if (!context) throw new Error('[Layout] LayoutAsideToggle must be used within Layout.')
  const state = side === 'left' ? context.left : context.right
  const text =
    side === 'left'
      ? state.isOpen
        ? 'Collapse navigation'
        : 'Expand navigation'
      : state.isOpen
        ? 'Hide side panel'
        : 'Show side panel'
  return (
    <button
      {...attrs}
      type="button"
      className={classNames('tr-layout-aside-toggle', attrs.className)}
      disabled={disabled}
      onClick={(event) => {
        attrs.onClick?.(event)
        if (!event.defaultPrevented && !disabled) state.toggle()
      }}
    >
      {typeof children === 'function' ? children(state.isOpen) : (children ?? text)}
    </button>
  )
}

function Aside({
  state,
  content,
  onWidthChange,
  onResizeStart,
  onResizeEnd,
  oppositeWidth,
}: {
  state: AsideState
  content?: ReactNode
  onWidthChange: (width: number) => void
  onResizeStart?: (width: number) => void
  onResizeEnd?: (width: number) => void
  oppositeWidth?: number
}) {
  const ref = useRef<HTMLElement>(null)
  const resizing = useRef<{ startX: number; startWidth: number; lastWidth: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const canResize = (state.options?.resizable ?? false) && (state.options?.mode ?? 'dock') === 'dock' && state.open
  const min = state.options?.minExpandedWidth ?? DEFAULTS[state.side as 'left' | 'right'].minWidth
  const max = Math.max(min, state.options?.maxExpandedWidth ?? DEFAULTS[state.side as 'left' | 'right'].maxWidth)
  useEffect(() => {
    if (!dragging) return
    const move = (event: PointerEvent) => {
      if (!resizing.current) return
      const delta = event.clientX - resizing.current.startX
      const next = state.side === 'left' ? resizing.current.startWidth + delta : resizing.current.startWidth - delta
      const layoutWidth = ref.current?.closest<HTMLElement>('.tr-layout')?.clientWidth || window.innerWidth
      const availableMax = Math.max(min, layoutWidth - (oppositeWidth ?? 0) - 320)
      const nextWidth = Math.min(Math.min(max, availableMax), Math.max(min, next))
      resizing.current.lastWidth = nextWidth
      onWidthChange(nextWidth)
    }
    const end = () => {
      if (resizing.current) onResizeEnd?.(resizing.current.lastWidth)
      resizing.current = null
      setDragging(false)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
  }, [dragging, max, min, onWidthChange, oppositeWidth, state.side])
  const start = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    resizing.current = { startX: event.clientX, startWidth: state.width, lastWidth: state.width }
    setDragging(true)
    onResizeStart?.(state.width)
  }
  return (
    <aside
      ref={ref}
      className={asideClass(state)}
      aria-hidden={
        !state.open && (state.options?.mode ?? 'dock') === 'dock' && (state.options?.collapsedWidth ?? 0) <= 0
          ? true
          : undefined
      }
    >
      {canResize && (
        <div
          className={classNames(
            'tr-layout__resize-trigger',
            `tr-layout__resize-trigger--${state.side}`,
            dragging && 'is-dragging',
          )}
          aria-hidden="true"
          onPointerDown={start}
        >
          <span className="tr-layout__resize-trigger-indicator" aria-hidden="true" />
        </div>
      )}
      <div className="tr-layout__aside-mask">
        <div className="tr-layout__aside-body">{content}</div>
      </div>
    </aside>
  )
}

function FloatingSurface({
  children,
  state,
  options,
  attrs,
  onState,
  onDrag,
  onResize,
}: {
  children: ReactNode
  state: LayoutFloatingState
  options?: LayoutFloatingOptions
  attrs: HTMLAttributes<HTMLDivElement>
  onState: (state: LayoutFloatingState) => void
  onDrag: (phase: 'start' | 'progress' | 'end', detail: LayoutFloatingDragDetail) => void
  onResize: (phase: 'start' | 'progress' | 'end', detail: LayoutFloatingResizeDetail) => void
}) {
  const [viewport, setViewport] = useState(() => ({
    width: typeof window === 'undefined' ? 1024 : window.innerWidth,
    height: typeof window === 'undefined' ? 768 : window.innerHeight,
  }))
  const [active, setActive] = useState(false)
  const drag = useRef<{
    startX: number
    startY: number
    rect: LayoutFloatingRect
    lastRect: LayoutFloatingRect
  } | null>(null)
  const resize = useRef<{
    handle: LayoutFloatingResizeHandle
    startX: number
    startY: number
    rect: LayoutFloatingRect
    lastRect: LayoutFloatingRect
  } | null>(null)
  useEffect(() => {
    const fn = () => setViewport({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', fn)
    return () => window.removeEventListener('resize', fn)
  }, [])
  const bounds = useMemo(() => resolveViewportBounds(viewport.width, viewport.height), [viewport])
  const constraints = useMemo(() => resolveFloatingConstraints(bounds, options), [bounds, options])
  const rect = useMemo(() => resolveFloatingRect(state, bounds, constraints), [state, bounds, constraints])
  const stateSource = useMemo(() => ({ ...state, ...options }), [state, options])
  const interact = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    drag.current = { startX: event.clientX, startY: event.clientY, rect, lastRect: rect }
    setActive(true)
    onDrag('start', resolveFloatingStateFromRect(rect, bounds, stateSource))
  }
  const resizeStart = (handle: LayoutFloatingResizeHandle) => (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    resize.current = { handle, startX: event.clientX, startY: event.clientY, rect, lastRect: rect }
    setActive(true)
    onResize('start', { ...state, ...resolveFloatingStateFromRect(rect, bounds, stateSource), handle })
  }
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current) {
      const source = drag.current.rect
      const next = clampFloatingRect(
        {
          ...source,
          x: source.x + event.clientX - drag.current.startX,
          y: source.y + event.clientY - drag.current.startY,
        },
        bounds,
        constraints,
      )
      drag.current.lastRect = next
      const nextState = resolveFloatingStateFromRect(next, bounds, stateSource)
      onState(nextState)
      onDrag('progress', nextState)
    } else if (resize.current) {
      const current = resize.current
      const raw = resizeFloatingRect(
        current.rect,
        current.handle,
        event.clientX - current.startX,
        event.clientY - current.startY,
      )
      const next = clampFloatingRectByHandle(raw, current.handle, bounds, constraints)
      current.lastRect = next
      const nextState = {
        ...resolveFloatingStateFromRect(next, bounds, stateSource),
        width: next.width,
        height: next.height,
      }
      onState(nextState)
      onResize('progress', { ...nextState, handle: current.handle })
    }
  }
  const end = () => {
    if (drag.current) {
      onDrag('end', resolveFloatingStateFromRect(drag.current.lastRect, bounds, stateSource))
      drag.current = null
    }
    if (resize.current) {
      onResize('end', {
        ...state,
        ...resolveFloatingStateFromRect(resize.current.lastRect, bounds, stateSource),
        handle: resize.current.handle,
      })
      resize.current = null
    }
    setActive(false)
  }
  const style: CSSProperties = { left: rect.x, top: rect.y, width: rect.width, height: rect.height }
  return (
    <div
      {...attrs}
      className={classNames('tr-layout', 'tr-layout--floating', active && 'tr-layout--no-select', attrs.className)}
      data-tr-layout-mode="floating"
      style={{ ...style, ...attrs.style }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className="tr-layout__overlay-host" data-tr-floating-overlay-host />
      {(options?.draggable ?? true) && (
        <div className="tr-layout__drag-bar" data-tr-layout-drag-handle onPointerDown={interact} />
      )}
      {children}
      {options?.resizable === true &&
        FLOATING_RESIZE_HANDLES.map((handle: LayoutFloatingResizeHandle) => (
          <div
            key={handle}
            className={classNames(
              'tr-layout__floating-resize-trigger',
              `tr-layout__floating-resize-trigger--${handle}`,
              `tr-layout__floating-resize-trigger--${['n', 's'].includes(handle) ? 'ns' : ['e', 'w'].includes(handle) ? 'ew' : ['ne', 'sw'].includes(handle) ? 'nesw' : 'nwse'}`,
            )}
            data-tr-layout-resize-handle={handle}
            aria-hidden="true"
            onPointerDown={resizeStart(handle)}
          >
            <span className="tr-layout__floating-resize-trigger-indicator" aria-hidden="true" />
          </div>
        ))}
    </div>
  )
}

function LayoutView(props: LayoutProps) {
  const {
    mode,
    leftAsideContent,
    header,
    main,
    footer,
    rightAsideContent,
    leftAside,
    rightAside,
    floatingState,
    defaultFloatingState,
    floatingOptions,
    rightAsideDrawerOnOverflow,
    onFloatingStateChange,
    onFloatingDragStart,
    onFloatingDrag,
    onFloatingDragEnd,
    onFloatingResizeStart,
    onFloatingResize,
    onFloatingResizeEnd,
    onAsideOpenChange,
    onAsideResizeStart,
    onAsideResize,
    onAsideResizeEnd,
    onLeftAsideOpenChange,
    onRightAsideOpenChange,
    onLeftAsideResizeStart,
    onLeftAsideResize,
    onLeftAsideResizeEnd,
    onRightAsideResizeStart,
    onRightAsideResize,
    onRightAsideResizeEnd,
    ...attrs
  } = props
  const [left, setLeft] = useState<AsideState>(() => resolveAside('left', leftAside))
  const [right, setRight] = useState<AsideState>(() => resolveAside('right', rightAside))
  const [internalFloating, setInternalFloating] = useState<LayoutFloatingState>(
    defaultFloatingState ?? { placement: 'center', offsetX: 24, offsetY: 24, width: 420, height: 560 },
  )
  const bodyRef = useRef<HTMLDivElement>(null)
  const [surfaceWidth, setSurfaceWidth] = useState(0)
  const currentFloating = floatingState ?? internalFloating
  const rightDrawerFallback =
    mode === 'floating' &&
    rightAsideDrawerOnOverflow === true &&
    rightAside?.mode !== 'drawer' &&
    surfaceWidth > 0 &&
    left.width + right.width + 320 > surfaceWidth
  const renderedRight = useMemo<AsideState>(
    () => (rightDrawerFallback ? { ...right, options: { ...right.options, mode: 'drawer' } } : right),
    [right, rightDrawerFallback],
  )
  useEffect(() => setLeft((current) => resolveAside('left', leftAside, current)), [leftAside])
  useEffect(() => setRight((current) => resolveAside('right', rightAside, current)), [rightAside])
  useEffect(() => {
    const body = bodyRef.current
    if (!body) return
    const sync = () => setSurfaceWidth(body.clientWidth)
    sync()
    const ownerWindow = body.ownerDocument.defaultView
    const ResizeObserverCtor = ownerWindow?.ResizeObserver
    const observer = ResizeObserverCtor ? new ResizeObserverCtor(sync) : null
    observer?.observe(body)
    ownerWindow?.addEventListener('resize', sync)
    return () => {
      observer?.disconnect()
      ownerWindow?.removeEventListener('resize', sync)
    }
  }, [mode])
  useEffect(() => {
    if (
      rightDrawerFallback &&
      renderedRight.open &&
      left.open &&
      left.options?.mode === 'drawer' &&
      left.options.open === undefined
    ) {
      setLeft((value) => ({ ...value, open: false }))
    }
  }, [left, renderedRight.open, rightDrawerFallback])
  const emitAsideOpen = useCallback(
    (side: LayoutSide, open: boolean) => {
      const detail = { side, open }
      onAsideOpenChange?.(detail)
      if (side === 'left') onLeftAsideOpenChange?.({ open })
      else onRightAsideOpenChange?.({ open })
    },
    [onAsideOpenChange, onLeftAsideOpenChange, onRightAsideOpenChange],
  )
  const toggle = useCallback(
    (side: LayoutSide) => {
      const current = side === 'left' ? left : right
      const nextOpen = !current.open
      if (current.options?.open === undefined)
        (side === 'left' ? setLeft : setRight)((value) => ({ ...value, open: nextOpen }))
      emitAsideOpen(side, nextOpen)
    },
    [emitAsideOpen, left, right],
  )
  const widthChange = useCallback(
    (side: LayoutSide, width: number) => {
      const current = side === 'left' ? left : right
      if (current.options?.expandedWidth === undefined)
        (side === 'left' ? setLeft : setRight)((value) => ({ ...value, width }))
      const detail = { side, expandedWidth: width }
      onAsideResize?.(detail)
      if (side === 'left') onLeftAsideResize?.({ expandedWidth: width })
      else onRightAsideResize?.({ expandedWidth: width })
    },
    [left, right, onAsideResize, onLeftAsideResize, onRightAsideResize],
  )
  const resizeEvent = useCallback(
    (side: LayoutSide, phase: 'start' | 'end', width: number) => {
      const detail = { side, expandedWidth: width }
      if (phase === 'start') onAsideResizeStart?.(detail)
      else onAsideResizeEnd?.(detail)
      const value = { expandedWidth: width }
      if (side === 'left') {
        if (phase === 'start') onLeftAsideResizeStart?.(value)
        else onLeftAsideResizeEnd?.(value)
      } else {
        if (phase === 'start') onRightAsideResizeStart?.(value)
        else onRightAsideResizeEnd?.(value)
      }
    },
    [
      onAsideResizeStart,
      onAsideResizeEnd,
      onLeftAsideResizeStart,
      onLeftAsideResizeEnd,
      onRightAsideResizeStart,
      onRightAsideResizeEnd,
    ],
  )
  const context = useMemo<LayoutContextValue>(
    () => ({
      mode,
      left: { isOpen: left.open, toggle: () => toggle('left') },
      right: { isOpen: right.open, toggle: () => toggle('right') },
    }),
    [mode, left.open, right.open, toggle],
  )
  const hasLeftAside = leftAsideContent !== undefined
  const hasRightAside = rightAsideContent !== undefined
  const layoutStyle = {
    ...attrs.style,
    '--left-dock-width': `${left.width}px`,
    '--right-dock-width': `${renderedRight.width}px`,
    '--left-collapsed-width': `${left.options?.collapsedWidth ?? 0}px`,
    '--right-collapsed-width': `${renderedRight.options?.collapsedWidth ?? 0}px`,
  } as CSSProperties
  const layoutAttrs = {
    ...attrs,
    className: classNames(attrs.className, layoutStateClasses(left, renderedRight, hasLeftAside, hasRightAside)),
    style: layoutStyle,
  }
  const body = (
    <div ref={bodyRef} className="tr-layout__body" data-tr-floating-overlay-host>
      {leftAsideContent !== undefined && (
        <Aside
          state={left}
          content={leftAsideContent}
          oppositeWidth={renderedRight.width}
          onWidthChange={(value) => widthChange('left', value)}
          onResizeStart={(value) => resizeEvent('left', 'start', value)}
          onResizeEnd={(value) => resizeEvent('left', 'end', value)}
        />
      )}
      {header !== undefined && <header className="tr-layout__header">{header}</header>}
      <main className="tr-layout__main">{main}</main>
      {footer !== undefined && <footer className="tr-layout__footer">{footer}</footer>}
      {rightAsideContent !== undefined && (
        <Aside
          state={renderedRight}
          content={rightAsideContent}
          oppositeWidth={left.width}
          onWidthChange={(value) => widthChange('right', value)}
          onResizeStart={(value) => resizeEvent('right', 'start', value)}
          onResizeEnd={(value) => resizeEvent('right', 'end', value)}
        />
      )}
      {(left.options?.mode === 'drawer' && left.open) ||
      (renderedRight.options?.mode === 'drawer' && renderedRight.open) ? (
        <div
          className="tr-layout__backdrop"
          aria-hidden="true"
          onPointerDown={() => {
            if (left.options?.mode === 'drawer' && left.open) toggle('left')
            if (renderedRight.options?.mode === 'drawer' && renderedRight.open) toggle('right')
          }}
        />
      ) : null}
    </div>
  )
  const surface = (
    <LayoutContext.Provider value={context}>
      {mode === 'floating' ? (
        <FloatingSurface
          state={currentFloating}
          options={floatingOptions}
          attrs={layoutAttrs}
          onState={(next) => {
            if (floatingState === undefined) setInternalFloating(next)
            onFloatingStateChange?.(next)
          }}
          onDrag={(phase, detail) => {
            if (phase === 'start') onFloatingDragStart?.(detail)
            if (phase === 'progress') onFloatingDrag?.(detail)
            if (phase === 'end') onFloatingDragEnd?.(detail)
          }}
          onResize={(phase, detail) => {
            if (phase === 'start') onFloatingResizeStart?.(detail)
            if (phase === 'progress') onFloatingResize?.(detail)
            if (phase === 'end') onFloatingResizeEnd?.(detail)
          }}
        >
          {body}
        </FloatingSurface>
      ) : (
        <div
          {...layoutAttrs}
          className={classNames('tr-layout', layoutAttrs.className)}
          data-tr-layout-mode="normal"
          style={
            {
              ...layoutStyle,
            } as CSSProperties
          }
        >
          {body}
        </div>
      )}
    </LayoutContext.Provider>
  )
  return mode === 'floating' && typeof document !== 'undefined' ? createPortal(surface, document.body) : surface
}

export function LayoutProxyScrollbar({ scrollTarget }: { scrollTarget?: HTMLElement | null }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLDivElement>(null)
  const [metrics, setMetrics] = useState({
    clientHeight: 0,
    scrollHeight: 0,
    scrollTop: 0,
    trackHeight: 0,
    thumbHeight: 0,
    thumbOffset: 0,
    scrollable: false,
  })
  const [hover, setHover] = useState(false)
  const [dragging, setDragging] = useState(false)
  const metricsRef = useRef(metrics)
  const bodyStyles = useRef<{
    document: Document
    cursor: string
    cursorPriority: string
    userSelect: string
    userSelectPriority: string
  } | null>(null)
  useEffect(() => {
    metricsRef.current = metrics
  }, [metrics])
  const drag = useRef<{ startY: number; startScrollTop: number } | null>(null)
  const cancelDrag = useRef<(() => void) | null>(null)
  const sync = useCallback(() => {
    if (!scrollTarget || !rootRef.current) {
      setMetrics({
        clientHeight: 0,
        scrollHeight: 0,
        scrollTop: 0,
        trackHeight: 0,
        thumbHeight: 0,
        thumbOffset: 0,
        scrollable: false,
      })
      setHover(false)
      return
    }
    const trackHeight = rootRef.current.clientHeight || scrollTarget.clientHeight
    const range = scrollTarget.scrollHeight - scrollTarget.clientHeight
    if (range <= 1) {
      setMetrics({
        clientHeight: scrollTarget.clientHeight,
        scrollHeight: scrollTarget.scrollHeight,
        scrollTop: scrollTarget.scrollTop,
        trackHeight,
        thumbHeight: trackHeight,
        thumbOffset: 0,
        scrollable: false,
      })
      return
    }
    const thumbHeight = Math.min(
      trackHeight,
      Math.max(36, (scrollTarget.clientHeight / scrollTarget.scrollHeight) * trackHeight),
    )
    setMetrics({
      clientHeight: scrollTarget.clientHeight,
      scrollHeight: scrollTarget.scrollHeight,
      scrollTop: scrollTarget.scrollTop,
      trackHeight,
      thumbHeight,
      thumbOffset: (scrollTarget.scrollTop / range) * (trackHeight - thumbHeight),
      scrollable: true,
    })
  }, [scrollTarget])
  useEffect(() => {
    if (!scrollTarget) {
      cancelDrag.current?.()
      cancelDrag.current = null
      drag.current = null
      setDragging(false)
      setHover(false)
      setMetrics({
        clientHeight: 0,
        scrollHeight: 0,
        scrollTop: 0,
        trackHeight: 0,
        thumbHeight: 0,
        thumbOffset: 0,
        scrollable: false,
      })
      return
    }
    const ownerDocument = scrollTarget.ownerDocument
    const ownerWindow = ownerDocument.defaultView
    acquireProxyScrollbarTarget(scrollTarget)
    const ResizeObserverCtor = ownerWindow?.ResizeObserver
    const observer = ResizeObserverCtor ? new ResizeObserverCtor(sync) : null
    observer?.observe(scrollTarget)
    if (rootRef.current) observer?.observe(rootRef.current)
    const MutationObserverCtor = scrollTarget.ownerDocument.defaultView?.MutationObserver
    const mutation = MutationObserverCtor ? new MutationObserverCtor(sync) : null
    mutation?.observe(scrollTarget, { childList: true, subtree: true })
    scrollTarget.addEventListener('scroll', sync)
    const enter = () => setHover(true)
    const leave = () => setHover(false)
    scrollTarget.addEventListener('mouseenter', enter)
    scrollTarget.addEventListener('mouseleave', leave)
    sync()
    return () => {
      observer?.disconnect()
      mutation?.disconnect()
      scrollTarget.removeEventListener('scroll', sync)
      scrollTarget.removeEventListener('mouseenter', enter)
      scrollTarget.removeEventListener('mouseleave', leave)
      cancelDrag.current?.()
      cancelDrag.current = null
      drag.current = null
      setDragging(false)
      releaseProxyScrollbarTarget(scrollTarget)
    }
  }, [scrollTarget, sync])
  return (
    <div
      ref={rootRef}
      className={classNames(
        'tr-layout-proxy-scrollbar',
        metrics.scrollable && (hover || dragging) && 'tr-layout-proxy-scrollbar--visible',
        dragging && 'tr-layout-proxy-scrollbar--dragging-thumb',
      )}
      data-tr-layout-scrollbar
      aria-hidden="true"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {metrics.scrollable && (
        <div
          ref={thumbRef}
          className="tr-layout-proxy-scrollbar__thumb"
          data-tr-layout-scrollbar-thumb
          style={{ height: metrics.thumbHeight, transform: `translateY(${metrics.thumbOffset}px)` }}
          onPointerDown={(event) => {
            event.preventDefault()
            if (!scrollTarget) return
            const ownerDocument = scrollTarget.ownerDocument
            const ownerWindow = ownerDocument.defaultView
            const body = ownerDocument.body
            bodyStyles.current = {
              document: ownerDocument,
              cursor: body.style.cursor,
              cursorPriority: body.style.getPropertyPriority('cursor'),
              userSelect: body.style.userSelect,
              userSelectPriority: body.style.getPropertyPriority('user-select'),
            }
            drag.current = { startY: event.clientY, startScrollTop: scrollTarget.scrollTop }
            body.style.setProperty('cursor', 'grabbing')
            body.style.setProperty('user-select', 'none')
            setDragging(true)
            setHover(true)
            const move = (moveEvent: PointerEvent) => {
              if (!drag.current) return
              const currentMetrics = metricsRef.current
              const range = currentMetrics.scrollHeight - currentMetrics.clientHeight
              const travel = currentMetrics.trackHeight - currentMetrics.thumbHeight
              scrollTarget.scrollTop =
                drag.current.startScrollTop +
                (moveEvent.clientY - drag.current.startY) * (travel > 0 ? range / travel : 0)
              sync()
            }
            const end = () => {
              drag.current = null
              cancelDrag.current = null
              setDragging(false)
              const previous = bodyStyles.current
              if (previous?.document === ownerDocument) {
                if (previous.cursor) body.style.setProperty('cursor', previous.cursor, previous.cursorPriority)
                else body.style.removeProperty('cursor')
                if (previous.userSelect)
                  body.style.setProperty('user-select', previous.userSelect, previous.userSelectPriority)
                else body.style.removeProperty('user-select')
              }
              bodyStyles.current = null
              ownerWindow?.removeEventListener('pointermove', move)
              ownerWindow?.removeEventListener('pointerup', end)
              ownerWindow?.removeEventListener('pointercancel', end)
            }
            cancelDrag.current = end
            ownerWindow?.addEventListener('pointermove', move)
            ownerWindow?.addEventListener('pointerup', end)
            ownerWindow?.addEventListener('pointercancel', end)
          }}
        />
      )}
    </div>
  )
}

type LayoutCompound = typeof LayoutView & {
  AsideToggle: typeof AsideToggle
  ProxyScrollbar: typeof LayoutProxyScrollbar
}

const Layout = LayoutView as LayoutCompound
Layout.AsideToggle = AsideToggle
Layout.ProxyScrollbar = LayoutProxyScrollbar
export { Layout, AsideToggle as LayoutAsideToggle }
