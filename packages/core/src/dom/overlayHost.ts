const LAYOUT_MODE_ATTRIBUTE = 'data-tr-layout-mode'
const FLOATING_OVERLAY_HOST_ATTRIBUTE = 'data-tr-floating-overlay-host'

function getHtmlElementConstructor(reference: Element): typeof HTMLElement | null {
  return reference.ownerDocument?.defaultView?.HTMLElement ?? (typeof HTMLElement !== 'undefined' ? HTMLElement : null)
}

function getShadowRootConstructor(reference: Element): typeof ShadowRoot | null {
  return reference.ownerDocument?.defaultView?.ShadowRoot ?? (typeof ShadowRoot !== 'undefined' ? ShadowRoot : null)
}

export function getFloatingOverlayHost(reference: Element): HTMLElement | null {
  const surface = reference.closest<HTMLElement>(`[${LAYOUT_MODE_ATTRIBUTE}="floating"]`)
  const HtmlElementCtor = getHtmlElementConstructor(reference)
  const host = Array.from(surface?.children ?? []).find(
    (child): child is HTMLElement =>
      Boolean(HtmlElementCtor && child instanceof HtmlElementCtor) &&
      child.hasAttribute(FLOATING_OVERLAY_HOST_ATTRIBUTE),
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
    const ancestors = new Set<Element>()
    let current: Element | null = reference

    while (current) {
      ancestors.add(current)
      current = current.parentElement
    }

    for (const item of ancestors) {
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
  const ShadowRootCtor = getShadowRootConstructor(reference)
  const HtmlElementCtor = getHtmlElementConstructor(reference)
  const inShadowDOM = Boolean(ShadowRootCtor && rootNode instanceof ShadowRootCtor)
  const baseTarget: HTMLElement | ShadowRoot | null = inShadowDOM ? (rootNode as ShadowRoot) : ownerDocument.body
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
    if (HtmlElementCtor && found instanceof HtmlElementCtor) {
      return found
    }
    return fallbackTarget
  } catch {
    return fallbackTarget
  }
}
