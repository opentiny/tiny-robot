const LAYOUT_MODE_ATTRIBUTE = 'data-tr-layout-mode'
const FLOATING_OVERLAY_HOST_ATTRIBUTE = 'data-tr-floating-overlay-host'

export function getFloatingOverlayHost(reference: Element): HTMLElement | null {
  const surface = reference.closest<HTMLElement>(`[${LAYOUT_MODE_ATTRIBUTE}="floating"]`)
  const host = Array.from(surface?.children ?? []).find(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && child.hasAttribute(FLOATING_OVERLAY_HOST_ATTRIBUTE),
  )

  return host ?? null
}

export function observeLayoutMode(reference: Element, onChange: () => void): () => void {
  if (typeof MutationObserver === 'undefined') {
    return () => undefined
  }

  const observer = new MutationObserver(() => {
    observeAncestors()
    onChange()
  })

  function observeAncestors() {
    observer.disconnect()
    const surfaces = new Set<HTMLElement>()
    let surface = reference.closest<HTMLElement>(`[${LAYOUT_MODE_ATTRIBUTE}]`)

    while (surface) {
      surfaces.add(surface)
      surface = surface.parentElement?.closest<HTMLElement>(`[${LAYOUT_MODE_ATTRIBUTE}]`) ?? null
    }

    for (const item of surfaces) {
      observer.observe(item, {
        attributes: true,
        attributeFilter: [LAYOUT_MODE_ATTRIBUTE],
      })
    }
  }

  observeAncestors()

  return () => observer.disconnect()
}

export interface ResolveOverlayTargetOptions {
  requestedTarget?: string | HTMLElement | null
  fallback?: 'root' | 'body'
}

/**
 * Resolves the portal/teleport mount target for floating panels.
 * Precedence:
 * 1. Explicit HTMLElement (if provided)
 * 2. Explicit CSS selector within ShadowRoot or document.body (gracefully falls back on invalid selector)
 * 3. Nearest floating layout overlay host (`[data-tr-floating-overlay-host]`)
 * 4. ShadowRoot (when reference is inside Shadow DOM) or document.body
 */
export function resolveOverlayTarget(
  reference: Element | null | undefined,
  options: ResolveOverlayTargetOptions = {},
): HTMLElement | ShadowRoot | null {
  if (!reference) {
    return typeof document !== 'undefined' ? document.body : null
  }

  const ownerDocument = reference.ownerDocument
  const rootNode = reference.getRootNode?.()
  const inShadowDOM = typeof ShadowRoot !== 'undefined' && rootNode instanceof ShadowRoot
  const baseTarget: HTMLElement | ShadowRoot | null = inShadowDOM ? rootNode : ownerDocument.body
  const defaultTarget = options.fallback === 'body' ? ownerDocument.body : baseTarget
  const floatingHost = getFloatingOverlayHost(reference)
  const fallbackTarget = floatingHost ?? defaultTarget
  const requestedTarget = options.requestedTarget

  if (!requestedTarget) {
    return fallbackTarget
  }

  if (typeof requestedTarget !== 'string') {
    return requestedTarget
  }

  if (requestedTarget === 'body' && defaultTarget === ownerDocument.body) {
    return ownerDocument.body
  }

  const searchableTarget = defaultTarget as (Node & ParentNode) | null
  try {
    const found = searchableTarget?.querySelector?.(requestedTarget)
    if (found instanceof HTMLElement) {
      return found
    }
    return fallbackTarget
  } catch {
    return fallbackTarget
  }
}
