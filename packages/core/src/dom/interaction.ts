// 组合输入首尾的 keydown 可能落在 composition 事件区间之外，仍需识别历史 IME 键码。
const IME_PROCESS_KEY_CODE = 229

/**
 * Returns true while an IME composition session is active (`isComposing` or legacy `keyCode === 229`)
 * so Enter, Arrow, Space, and Escape handlers never interrupt CJK / dead-key input.
 */
export function isComposingKeyboardEvent(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === IME_PROCESS_KEY_CODE
}

/**
 * Traverses nested open ShadowRoots to locate the deepest active element in a document.
 */
export function getDeepActiveElement(doc: Document | null | undefined): Element | null {
  let activeElement = doc?.activeElement ?? null

  while (activeElement?.shadowRoot?.activeElement) {
    activeElement = activeElement.shadowRoot.activeElement
  }

  return activeElement
}

/**
 * Returns true if the active element resides inside `element`, checking containment at each
 * active-element level before descending into open ShadowRoots (since `Node.contains` does not
 * cross shadow boundaries, this handles both shadow hosts inside `element` and `element` inside
 * a ShadowRoot).
 */
export function isFocusInsideElement(element: HTMLElement | null | undefined, doc?: Document | null): boolean {
  if (!element) {
    return false
  }
  let activeElement: Element | null = (doc ?? element.ownerDocument)?.activeElement ?? null
  while (activeElement) {
    if (element.contains(activeElement)) {
      return true
    }
    activeElement = activeElement.shadowRoot?.activeElement ?? null
  }
  return false
}

/** Opens a modal whose enabled buttons form the entire tab order. */
export function openButtonDialog(dialog: HTMLDialogElement): () => void {
  if (!dialog.showModal) return () => undefined

  const trigger = getDeepActiveElement(dialog.ownerDocument)
  // Keep hover-only actions visible until the browser has restored focus.
  trigger?.setAttribute('data-tr-dialog-trigger', '')
  dialog.showModal()

  let lastFocused = getDeepActiveElement(dialog.ownerDocument)
  function rememberFocus(event: FocusEvent) {
    lastFocused = event.target as Element
  }

  const Observer = dialog.ownerDocument.defaultView?.MutationObserver
  // A navigation button can lose focus before its disabled state is observed.
  const observer =
    Observer &&
    new Observer(() => {
      if (!dialog.open || !lastFocused?.matches('button:disabled')) return
      const active = getDeepActiveElement(dialog.ownerDocument)
      if (active !== lastFocused && active !== dialog && dialog.contains(active)) return
      dialog.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    })
  observer?.observe(dialog, { subtree: true, attributeFilter: ['disabled'] })
  dialog.addEventListener('focusin', rememberFocus)

  function wrapTab(event: KeyboardEvent) {
    if (event.key !== 'Tab' || event.defaultPrevented) return

    const buttons = dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
    const start = buttons[event.shiftKey ? buttons.length - 1 : 0]
    const end = buttons[event.shiftKey ? 0 : buttons.length - 1]
    if (start && (event.target === end || event.target === dialog)) {
      event.preventDefault()
      start.focus()
    }
  }

  dialog.addEventListener('keydown', wrapTab)
  return () => {
    dialog.removeEventListener('keydown', wrapTab)
    dialog.removeEventListener('focusin', rememberFocus)
    observer?.disconnect()
    if (dialog.open) dialog.close()
    trigger?.removeAttribute('data-tr-dialog-trigger')
  }
}

/**
 * Tracks the widest rendered width (ceiled to integer px) of a mounted panel or floating container
 * so dynamic content filtering never causes abrupt shrinking, while wider content can still expand it.
 */
export function observeMaxElementWidth(element: HTMLElement, onMaxWidthChange: (maxWidth: number) => void): () => void {
  let maxObservedWidth = 0

  function recordExpandedWidth() {
    const width = Math.ceil(element.getBoundingClientRect().width)
    if (width > maxObservedWidth) {
      maxObservedWidth = width
      onMaxWidthChange(maxObservedWidth)
    }
  }

  recordExpandedWidth()

  const ResizeObserverCtor = element.ownerDocument.defaultView?.ResizeObserver
  if (!ResizeObserverCtor) {
    return () => undefined
  }

  const observer = new ResizeObserverCtor(recordExpandedWidth)
  observer.observe(element)

  return () => observer.disconnect()
}

const ELEMENT_NODE = 1
const DOCUMENT_FRAGMENT_NODE = 11

function getShadowRootHost(root: Node | null | undefined): Element | null {
  if (!root || typeof root !== 'object') {
    return null
  }
  try {
    // Only ShadowRoot (a DocumentFragment, nodeType === 11) has a true shadow host.
    // Excluding Document (nodeType === 9) prevents HTMLDocument named properties such as
    // `<form name="host">` or `<img name="host">` from being mistaken for a ShadowRoot host.
    if (root.nodeType !== DOCUMENT_FRAGMENT_NODE) {
      return null
    }
    const host = 'host' in root ? (root as ShadowRoot).host : null
    if (!host || typeof host !== 'object' || host === root) {
      return null
    }
    if (host.nodeType !== undefined && host.nodeType !== ELEMENT_NODE) {
      return null
    }
    return host
  } catch {
    return null
  }
}

function isCrossRealmNode(target: EventTarget | null, doc: Document): target is Node {
  if (!target || typeof target !== 'object') {
    return false
  }
  const docNodeCtor = doc.defaultView?.Node
  if (typeof docNodeCtor === 'function' && target instanceof docNodeCtor) {
    return true
  }
  const globalNodeCtor = typeof Node !== 'undefined' ? Node : null
  if (typeof globalNodeCtor === 'function' && target instanceof globalNodeCtor) {
    return true
  }
  // A node created in another same-origin realm (e.g. parent window or sibling iframe) and adopted
  // into `doc` updates its `ownerDocument` without changing its prototype chain, so `instanceof`
  // against `doc.defaultView.Node` can be false even for a real DOM Node.
  try {
    const candidate = target as { nodeType?: unknown; nodeName?: unknown; getRootNode?: unknown }
    return (
      typeof candidate.nodeType === 'number' &&
      (typeof candidate.nodeName === 'string' || typeof candidate.getRootNode === 'function')
    )
  } catch {
    return false
  }
}

function safeContains(container: HTMLElement, target: Node): boolean {
  try {
    return container.contains(target)
  } catch {
    return false
  }
}

function safeGetRootNode(node: Node): Node | null {
  try {
    const getRootNode = node.getRootNode
    return typeof getRootNode === 'function' ? getRootNode.call(node) : null
  } catch {
    return null
  }
}

function isNodeInsideElement(target: EventTarget | null, element: HTMLElement, doc: Document): boolean {
  if (!isCrossRealmNode(target, doc)) {
    return false
  }
  const visited = new Set<Node>()
  let current: Node | null = target
  while (current && !visited.has(current)) {
    visited.add(current)
    if (safeContains(element, current)) {
      return true
    }
    current = getShadowRootHost(safeGetRootNode(current))
  }
  return false
}

function isExplicitExternalTarget(target: EventTarget | null, element: HTMLElement, doc: Document): boolean {
  if (!isCrossRealmNode(target, doc)) {
    return false
  }
  if (target === doc || target === doc.body || target === doc.documentElement) {
    return false
  }
  return !isNodeInsideElement(target, element, doc)
}

function collectAncestorShadowRoots(element: HTMLElement): { roots: EventTarget[]; hosts: Set<EventTarget> } {
  const roots: EventTarget[] = []
  const hosts = new Set<EventTarget>()
  const visited = new Set<Node>()
  let root: Node | null = safeGetRootNode(element)
  while (root && !visited.has(root)) {
    visited.add(root)
    const host = getShadowRootHost(root)
    if (!host) {
      break
    }
    roots.push(root)
    hosts.add(host)
    root = safeGetRootNode(host)
  }
  return { roots, hosts }
}

export interface FocusInsideChangeDetail {
  /**
   * True when focus moved explicitly onto a focusable control outside the observed element
   * (e.g. via Tab / Shift+Tab / programmatic focus), as opposed to initial sync, blank-area blur,
   * or focus loss caused by unmounting the element.
   */
  readonly movedToExternalTarget: boolean
}

export interface ObserveFocusInsideOptions {
  /**
   * Invoked when focus moves explicitly onto a focusable control outside the observed element,
   * including after a prior blank-area blur, without emitting duplicate `onChange(false)` calls.
   */
  onExternalFocus?: () => void
}

/**
 * Observes whether focus resides inside `element` by pairing capture-phase `focusin` and `focusout`
 * listeners so blurring to blank canvas (`relatedTarget === null`) immediately reports `false`.
 *
 * Supports Light DOM and nested **open** ShadowRoots (avoiding false `false` flashes caused by
 * document-level `relatedTarget` retargeting when focus moves within an open ShadowRoot containing
 * `element`). Closed ShadowRoots cannot be traversed due to Web platform encapsulation.
 */
export function observeFocusInside(
  element: HTMLElement | null | undefined,
  ownerDoc: Document | null | undefined,
  onChange: (inside: boolean, detail: FocusInsideChangeDetail) => void,
  options?: ObserveFocusInsideOptions,
): () => void {
  if (!element) {
    onChange(false, { movedToExternalTarget: false })
    return () => undefined
  }
  const doc = ownerDoc ?? element.ownerDocument
  if (!doc) {
    onChange(false, { movedToExternalTarget: false })
    return () => undefined
  }

  const { roots: shadowRoots, hosts: ancestorShadowHosts } = collectAncestorShadowRoots(element)
  const observedDescendantShadowRoots = new Set<EventTarget>()
  let lastNotified: boolean | undefined
  let lastNotifiedExternalTarget: EventTarget | null = null
  let lastHandledFocusInEvent: Event | null = null

  const emit = (
    inside: boolean,
    meta: {
      forceEmitTrue?: boolean
      movedToExternalTarget?: boolean
      externalTarget?: EventTarget | null
    } = {},
  ) => {
    const movedToExternalTarget = !inside && Boolean(meta.movedToExternalTarget)
    const externalTarget = movedToExternalTarget ? (meta.externalTarget ?? null) : null
    if (inside && meta.forceEmitTrue) {
      lastNotified = true
      lastNotifiedExternalTarget = null
      onChange(true, { movedToExternalTarget: false })
      return
    }
    if (lastNotified === inside) {
      if (movedToExternalTarget && externalTarget !== null && externalTarget !== lastNotifiedExternalTarget) {
        lastNotifiedExternalTarget = externalTarget
        options?.onExternalFocus?.()
      }
      return
    }
    lastNotified = inside
    lastNotifiedExternalTarget = inside ? null : externalTarget
    onChange(inside, { movedToExternalTarget })
    if (movedToExternalTarget) {
      options?.onExternalFocus?.()
    }
  }

  const observeActiveDescendantShadowRoots = () => {
    let active: Element | null = doc.activeElement ?? null
    let reachedInside = false
    while (active) {
      if (!reachedInside && element.contains(active)) {
        reachedInside = true
      }
      const sr = active.shadowRoot
      if (!sr) {
        break
      }
      if (reachedInside && !observedDescendantShadowRoots.has(sr) && !shadowRoots.includes(sr)) {
        observedDescendantShadowRoots.add(sr)
        sr.addEventListener('focusin', handleFocusIn, true)
      }
      active = sr.activeElement ?? null
    }
  }

  const syncFocusInside = (isInitial: boolean, event?: Event) => {
    const inside = isFocusInsideElement(element, doc)
    if (inside) {
      observeActiveDescendantShadowRoots()
      emit(true, { forceEmitTrue: true })
      return
    }
    const externalTarget = isInitial ? null : (doc.activeElement ?? event?.target ?? null)
    const movedToExternalTarget = !isInitial && isExplicitExternalTarget(externalTarget, element, doc)
    emit(false, { movedToExternalTarget, externalTarget })
  }

  const handleFocusIn = (event: Event) => {
    // Deduplicate the exact same `focusin` event when it captures across `doc`, ancestor
    // open ShadowRoots, and observed descendant open ShadowRoots, while still handling
    // distinct intra-ShadowRoot focus shifts that do not cross shadow boundaries.
    if (event && event === lastHandledFocusInEvent) {
      return
    }
    lastHandledFocusInEvent = event ?? null
    syncFocusInside(false, event)
  }

  const createFocusOutHandler = (isDocumentLevel: boolean) => (event: Event) => {
    const relatedTarget = (event as FocusEvent).relatedTarget
    // When `element` lives inside an open ShadowRoot, a document-level `focusout` retargets
    // `relatedTarget` to the enclosing shadow host even if focus stays inside `element`.
    // Defer to the shadow-root capture listener firing next with the un-retargeted target.
    if (isDocumentLevel && relatedTarget && ancestorShadowHosts.has(relatedTarget)) {
      return
    }
    const inside = isNodeInsideElement(relatedTarget, element, doc)
    const movedToExternalTarget = !inside && isExplicitExternalTarget(relatedTarget, element, doc)
    emit(inside, { movedToExternalTarget, externalTarget: relatedTarget })
  }

  const handleDocFocusOut = createFocusOutHandler(true)
  const handleShadowFocusOut = createFocusOutHandler(false)

  // Synchronize initial focus ownership immediately on attach.
  syncFocusInside(true)

  doc.addEventListener('focusin', handleFocusIn, true)
  doc.addEventListener('focusout', handleDocFocusOut, true)
  for (const root of shadowRoots) {
    root.addEventListener('focusin', handleFocusIn, true)
    root.addEventListener('focusout', handleShadowFocusOut, true)
  }

  let disposed = false
  return () => {
    if (disposed) {
      return
    }
    disposed = true
    lastHandledFocusInEvent = null
    doc.removeEventListener('focusin', handleFocusIn, true)
    doc.removeEventListener('focusout', handleDocFocusOut, true)
    for (const root of shadowRoots) {
      root.removeEventListener('focusin', handleFocusIn, true)
      root.removeEventListener('focusout', handleShadowFocusOut, true)
    }
    for (const root of observedDescendantShadowRoots) {
      root.removeEventListener('focusin', handleFocusIn, true)
    }
    observedDescendantShadowRoots.clear()
  }
}

export interface CloseFocusIntentController {
  /**
   * Guards a close request against re-entrancy, records the explicit `restoreFocus` intent,
   * and rolls back to the previous intent if `executeClose()` returns `false`.
   * If `executeClose()` throws, the re-entrancy lock is still released in `finally` while
   * preserving the recorded intent so error boundaries / controlled closures stay consistent.
   */
  requestClose: (isOpen: boolean, restoreFocus: boolean, executeClose: () => boolean) => boolean
  /**
   * Consumes and clears the recorded intent ONLY on a confirmed `open -> closed` transition,
   * falling back to `fallbackFocusInside` when no explicit intent was recorded (e.g. external controlled close).
   */
  consume: (fallbackFocusInside: boolean) => boolean
  /** Clears any stale pending intent (e.g. on confirmed `closed -> open` or `focusin` inside the panel). */
  clear: () => void
  /** Reads the current pending focus-restore intent (`true`, `false`, or `null` when unset). */
  getPending: () => boolean | null
  /** Returns whether a `requestClose` invocation is currently active on the call stack. */
  isRequesting: () => boolean
}

/**
 * Pure, timer-free state machine coordinating overlay close re-entrancy and focus restoration intent
 * across Vue, React, and Angular adapters (handles async controlled closes, rejected closes,
 * same-tick repeated requests, and thrown controlled callbacks without `setTimeout(0)`).
 */
export function createCloseFocusIntent(): CloseFocusIntentController {
  let pendingFocusRestore: boolean | null = null
  let isRequestingClose = false

  return {
    requestClose(isOpen, restoreFocus, executeClose) {
      if (!isOpen || isRequestingClose) {
        return false
      }
      const previousIntent = pendingFocusRestore
      pendingFocusRestore = restoreFocus
      isRequestingClose = true
      try {
        const didRequestClose = executeClose()
        if (!didRequestClose) {
          pendingFocusRestore = previousIntent
        }
        return didRequestClose
      } finally {
        isRequestingClose = false
      }
    },
    consume(fallbackFocusInside) {
      const shouldRestore = pendingFocusRestore ?? fallbackFocusInside
      pendingFocusRestore = null
      return shouldRestore
    },
    clear() {
      pendingFocusRestore = null
    },
    getPending() {
      return pendingFocusRestore
    },
    isRequesting() {
      return isRequestingClose
    },
  }
}
