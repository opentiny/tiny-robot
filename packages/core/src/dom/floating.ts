import { autoUpdate, computePosition, flip, offset, shift, size, type Placement } from '@floating-ui/dom'

export type { Placement }

export interface FloatingControllerOptions {
  reference: HTMLElement
  floating: HTMLElement
  placement: Placement
  offsetValue: number
  onPositionedChange: (positioned: boolean) => void
  onOutsidePointerDown: (event: PointerEvent) => void
  cssVarPrefix?: string
}

export function eventTargetsElement(event: Event, element: HTMLElement): boolean {
  const eventPath = event.composedPath?.() ?? []

  if (eventPath.includes(element)) {
    return true
  }

  const NodeConstructor = element.ownerDocument.defaultView?.Node
  return Boolean(NodeConstructor && event.target instanceof NodeConstructor && element.contains(event.target))
}

/**
 * Framework-agnostic floating panel controller built on @floating-ui/dom.
 * Handles autoUpdate positioning, viewport boundary sizing CSS variables,
 * DPR coordinate rounding, and capture-phase outside pointerdown detection.
 */
export function createFloatingController(options: FloatingControllerOptions): () => void {
  const { reference, floating, placement, offsetValue, onPositionedChange, onOutsidePointerDown } = options
  const cssVarPrefix = options.cssVarPrefix ?? '--tr-floating'

  let active = true
  let positionRequest = 0
  let cleanupAutoUpdate: (() => void) | undefined
  let dirObserver: MutationObserver | undefined
  const ownerDocument = reference.ownerDocument

  const handlePointerDown = (event: PointerEvent) => {
    if (eventTargetsElement(event, reference) || eventTargetsElement(event, floating)) {
      return
    }

    onOutsidePointerDown(event)
  }

  ownerDocument.addEventListener('pointerdown', handlePointerDown, true)
  floating.style.position = 'fixed'

  async function updatePosition() {
    const request = ++positionRequest

    try {
      const result = await computePosition(reference, floating, {
        placement,
        strategy: 'fixed',
        middleware: [
          offset(offsetValue),
          flip({ padding: 8 }),
          shift({ padding: 8 }),
          size({
            padding: 8,
            apply({ availableHeight, availableWidth, rects, elements }) {
              if (!active || request !== positionRequest) {
                return
              }

              const matchedWidth = Math.min(rects.reference.width, Math.max(0, availableWidth))

              elements.floating.style.minWidth = `${Math.round(matchedWidth)}px`
              elements.floating.style.maxWidth = `${Math.max(0, Math.floor(availableWidth))}px`
              elements.floating.style.setProperty(
                `${cssVarPrefix}-available-height`,
                `${Math.max(0, Math.floor(availableHeight))}px`,
              )
              elements.floating.style.setProperty(
                `${cssVarPrefix}-available-width`,
                `${Math.max(0, Math.floor(availableWidth))}px`,
              )
            },
          }),
        ],
      })

      if (!active || request !== positionRequest) {
        return
      }

      const devicePixelRatio = ownerDocument.defaultView?.devicePixelRatio || 1
      const x = Math.round(result.x * devicePixelRatio) / devicePixelRatio
      const y = Math.round(result.y * devicePixelRatio) / devicePixelRatio

      Object.assign(floating.style, {
        position: 'fixed',
        left: `${x}px`,
        top: `${y}px`,
      })

      onPositionedChange(true)
    } catch {
      if (active && request === positionRequest) {
        onPositionedChange(false)
      }
    }
  }

  cleanupAutoUpdate = autoUpdate(reference, floating, () => {
    void updatePosition()
  })

  // Floating UI's default autoUpdate does not observe `dir` attribute changes,
  // yet logical placements (e.g. `bottom-start`) depend on direction.
  // Observe `floating`, `reference`, and their ancestor chains so any `dir` change
  // recomputes position in-place without resetting `isPositioned` (preserving focus and animations).
  const MutationObserverCtor = ownerDocument.defaultView?.MutationObserver
  if (MutationObserverCtor) {
    dirObserver = new MutationObserverCtor(() => {
      if (active) {
        void updatePosition()
      }
    })
    const observedTargets = new Set<Element>()
    const collectAncestors = (start: Element | null) => {
      let current: Element | null = start
      while (current && !observedTargets.has(current)) {
        observedTargets.add(current)
        if (current.parentElement) {
          current = current.parentElement
          continue
        }
        const rootNode = typeof current.getRootNode === 'function' ? current.getRootNode() : null
        const host = rootNode && 'host' in rootNode ? (rootNode as ShadowRoot).host : null
        current = host ?? null
      }
    }
    collectAncestors(floating)
    collectAncestors(reference)
    if (ownerDocument.documentElement) {
      observedTargets.add(ownerDocument.documentElement)
    }
    for (const target of observedTargets) {
      dirObserver.observe(target, { attributes: true, attributeFilter: ['dir'] })
    }
  }

  return () => {
    if (!active) {
      return
    }
    active = false
    positionRequest += 1
    dirObserver?.disconnect()
    dirObserver = undefined
    cleanupAutoUpdate?.()
    cleanupAutoUpdate = undefined
    ownerDocument.removeEventListener('pointerdown', handlePointerDown, true)
    onPositionedChange(false)
  }
}
