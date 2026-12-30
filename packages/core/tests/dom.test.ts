import { describe, expect, it, vi } from 'vitest'
import {
  createCloseFocusIntent,
  createFloatingController,
  eventTargetsElement,
  getDeepActiveElement,
  getFloatingOverlayHost,
  isComposingKeyboardEvent,
  isFocusInsideElement,
  observeLayoutMode,
  observeMaxElementWidth,
  openButtonDialog,
  resolveOverlayTarget,
} from '../src/dom'

const floatingUiMocks = vi.hoisted(() => ({
  autoUpdate: vi.fn(),
  computePosition: vi.fn(),
  sizeApply: null as null | ((args: unknown) => void),
}))

vi.mock('@floating-ui/dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@floating-ui/dom')>()
  return {
    ...actual,
    autoUpdate: (...args: unknown[]) => floatingUiMocks.autoUpdate(...args),
    computePosition: (...args: unknown[]) => floatingUiMocks.computePosition(...args),
    size: (opts?: { apply?: (args: unknown) => void }) => {
      floatingUiMocks.sizeApply = opts?.apply ?? null
      return { name: 'size', fn: async () => ({}) }
    },
  }
})

describe('core dom utilities', () => {
  it('wraps modal Tab navigation and removes the handler on close', () => {
    const first = { focus: vi.fn() }
    const last = { focus: vi.fn() }
    const trigger = { setAttribute: vi.fn(), removeAttribute: vi.fn() }
    let keydown: (event: KeyboardEvent) => void = () => undefined
    const dialog = {
      open: false,
      ownerDocument: { activeElement: trigger },
      showModal() {
        this.open = true
      },
      close: vi.fn(),
      querySelectorAll: vi.fn(() => [first, last]),
      addEventListener: vi.fn((_, listener) => (keydown = listener)),
      removeEventListener: vi.fn(),
    }
    const cleanup = openButtonDialog(dialog as unknown as HTMLDialogElement)
    expect(dialog.open).toBe(true)
    expect(trigger.setAttribute).toHaveBeenCalledWith('data-tr-dialog-trigger', '')

    const press = (target: typeof first, key = 'Tab', shiftKey = false, defaultPrevented = false) => {
      const preventDefault = vi.fn()
      keydown({ target, key, shiftKey, defaultPrevented, preventDefault } as unknown as KeyboardEvent)
      return preventDefault
    }
    expect(press(first)).not.toHaveBeenCalled()
    expect(press(last, 'Enter')).not.toHaveBeenCalled()
    expect(press(last, 'Tab', false, true)).not.toHaveBeenCalled()
    expect(press(last)).toHaveBeenCalledOnce()
    expect(press(first, 'Tab', true)).toHaveBeenCalledOnce()
    expect(first.focus).toHaveBeenCalledOnce()
    expect(last.focus).toHaveBeenCalledOnce()
    expect(dialog.querySelectorAll).toHaveBeenCalledWith('button:not(:disabled)')

    cleanup()
    expect(dialog.removeEventListener).toHaveBeenCalledWith('keydown', keydown)
    expect(dialog.close).toHaveBeenCalledOnce()
    expect(trigger.removeAttribute).toHaveBeenCalledWith('data-tr-dialog-trigger')
  })

  it('eventTargetsElement detects targets via composedPath', () => {
    const element = {
      ownerDocument: { defaultView: undefined },
      contains: () => false,
    } as unknown as HTMLElement

    const insideEvent = {
      composedPath: () => [element],
      target: null,
    } as unknown as Event

    const outsideEvent = {
      composedPath: () => [],
      target: null,
    } as unknown as Event

    expect(eventTargetsElement(insideEvent, element)).toBe(true)
    expect(eventTargetsElement(outsideEvent, element)).toBe(false)
  })

  it('resolveOverlayTarget supports explicit targets and same-origin iframe realms', () => {
    class IframeHTMLElement {
      private attrs = new Set<string>()
      constructor(attr?: string) {
        if (attr) this.attrs.add(attr)
      }
      hasAttribute(name: string) {
        return this.attrs.has(name)
      }
    }
    class IframeShadowRoot {
      constructor(private match: unknown) {}
      querySelector() {
        return this.match
      }
    }

    const overlayHost = new IframeHTMLElement('data-tr-floating-overlay-host')
    const matchedTarget = new IframeHTMLElement()
    const body = { querySelector: () => matchedTarget } as unknown as HTMLElement
    const shadowRoot = new IframeShadowRoot(matchedTarget)
    const defaultView = { HTMLElement: IframeHTMLElement, ShadowRoot: IframeShadowRoot }

    const referenceInFloatingHost = {
      ownerDocument: { body, defaultView },
      getRootNode: () => shadowRoot,
      closest: () => ({ children: [overlayHost] }),
    } as unknown as Element

    const referenceInShadow = {
      ownerDocument: { body, defaultView },
      getRootNode: () => shadowRoot,
      closest: () => null,
    } as unknown as Element

    const explicitTarget = new IframeHTMLElement() as unknown as HTMLElement

    expect(getFloatingOverlayHost(referenceInFloatingHost)).toBe(overlayHost)
    expect(resolveOverlayTarget(referenceInFloatingHost, { requestedTarget: explicitTarget })).toBe(explicitTarget)
    expect(resolveOverlayTarget(referenceInFloatingHost)).toBe(overlayHost)
    expect(resolveOverlayTarget(referenceInShadow)).toBe(shadowRoot)
    expect(resolveOverlayTarget(referenceInShadow, { requestedTarget: '#portal' })).toBe(matchedTarget)
    expect(resolveOverlayTarget(null)).toBeNull()
  })

  it('observeLayoutMode observes all ancestors so attribute removal and re-addition stay tracked', () => {
    const observed: unknown[] = []
    let lastCallback: (() => void) | undefined

    class FakeMutationObserver {
      constructor(cb: () => void) {
        lastCallback = cb
      }
      observe(target: unknown) {
        observed.push(target)
      }
      disconnect() {
        observed.length = 0
      }
    }

    const originalMO = globalThis.MutationObserver
    globalThis.MutationObserver = FakeMutationObserver as unknown as typeof MutationObserver
    try {
      const rootEl = { parentElement: null } as unknown as Element
      const parentEl = { parentElement: rootEl } as unknown as Element
      const refEl = { parentElement: parentEl } as unknown as Element
      let calls = 0

      const cleanup = observeLayoutMode(refEl, () => {
        calls += 1
      })

      expect(observed).toEqual([refEl, parentEl, rootEl])
      lastCallback?.()
      expect(calls).toBe(1)
      expect(observed).toEqual([refEl, parentEl, rootEl])

      cleanup()
      expect(observed).toEqual([])
    } finally {
      globalThis.MutationObserver = originalMO
    }
  })

  it('observeLayoutMode returns a safe noop when MutationObserver is unavailable', () => {
    const originalMO = globalThis.MutationObserver
    // @ts-expect-error testing no-MutationObserver environment
    globalThis.MutationObserver = undefined
    try {
      const cleanup = observeLayoutMode({ parentElement: null } as unknown as Element, () => undefined)
      expect(cleanup()).toBeUndefined()
    } finally {
      globalThis.MutationObserver = originalMO
    }
  })

  it('eventTargetsElement falls back to Node containment and resolveOverlayTarget handles invalid selectors', () => {
    class FakeNode {
      nodeType = 1
    }
    const insideTarget = new FakeNode()
    const outsideTarget = new FakeNode()
    const element = {
      ownerDocument: { defaultView: { Node: FakeNode } },
      contains: (node: unknown) => node === insideTarget,
    } as unknown as HTMLElement

    expect(eventTargetsElement({ target: insideTarget } as unknown as Event, element)).toBe(true)
    expect(eventTargetsElement({ target: outsideTarget } as unknown as Event, element)).toBe(false)

    class FakeHTMLElement {
      hasAttribute() {
        return false
      }
    }
    const body = {
      querySelector: (selector: string) => {
        if (selector === '::invalid') throw new SyntaxError('invalid')
        return null
      },
    } as unknown as HTMLElement
    const ref = {
      ownerDocument: { body, defaultView: { HTMLElement: FakeHTMLElement } },
      getRootNode: () => ({}),
      closest: () => null,
    } as unknown as Element

    expect(resolveOverlayTarget(ref, { requestedTarget: 'body', fallback: 'body' })).toBe(body)
    expect(resolveOverlayTarget(ref, { requestedTarget: '#missing' })).toBe(body)
    expect(resolveOverlayTarget(ref, { requestedTarget: '::invalid' })).toBe(body)
  })

  it('createFloatingController positions floating elements, handles outside pointerdown, and cleans up', async () => {
    const listeners = new Map<string, Set<(event: PointerEvent) => void>>()
    const ownerDocument = {
      defaultView: { devicePixelRatio: 2 },
      addEventListener: (type: string, fn: (event: PointerEvent) => void) => {
        if (!listeners.has(type)) listeners.set(type, new Set())
        listeners.get(type)!.add(fn)
      },
      removeEventListener: (type: string, fn: (event: PointerEvent) => void) => {
        listeners.get(type)?.delete(fn)
      },
    }

    const cssProps = new Map<string, string>()
    const floatingStyle: Record<string, unknown> = {
      setProperty: (key: string, value: string) => cssProps.set(key, value),
    }

    const reference = { ownerDocument, contains: () => false } as unknown as HTMLElement
    const floating = { ownerDocument, contains: () => false, style: floatingStyle } as unknown as HTMLElement

    let triggerAutoUpdate: (() => void) | undefined
    const autoUpdateCleanup = vi.fn()
    floatingUiMocks.autoUpdate.mockImplementation((_ref, _flt, update) => {
      triggerAutoUpdate = update as () => void
      update()
      return autoUpdateCleanup
    })

    floatingUiMocks.computePosition.mockImplementation(async () => {
      floatingUiMocks.sizeApply?.({
        availableHeight: 240.9,
        availableWidth: 320.4,
        elements: { reference, floating },
        rects: {
          reference: { x: 0, y: 0, width: 120.4, height: 32 },
          floating: { x: 0, y: 0, width: 100, height: 80 },
        },
      })
      return { x: 10.3, y: 20.6 }
    })

    const onPositionedChange = vi.fn()
    const onOutsidePointerDown = vi.fn()

    const cleanup = createFloatingController({
      reference,
      floating,
      placement: 'bottom-start',
      offsetValue: 6,
      onPositionedChange,
      onOutsidePointerDown,
    })

    await vi.waitFor(() => {
      expect(onPositionedChange).toHaveBeenCalledWith(true)
    })
    expect(floatingStyle.position).toBe('fixed')
    expect(floatingStyle.left).toBe('10.5px')
    expect(floatingStyle.top).toBe('20.5px')
    expect(cssProps.has('--tr-floating-available-height')).toBe(true)
    expect(cssProps.has('--tr-floating-available-width')).toBe(true)

    // Pointerdown inside reference or floating is ignored; outside invokes callback
    const pointerHandlers = Array.from(listeners.get('pointerdown') ?? [])
    expect(pointerHandlers).toHaveLength(1)
    pointerHandlers[0]({ composedPath: () => [reference], target: null } as unknown as PointerEvent)
    pointerHandlers[0]({ composedPath: () => [floating], target: null } as unknown as PointerEvent)
    expect(onOutsidePointerDown).not.toHaveBeenCalled()

    const outsideEvent = { composedPath: () => [], target: null } as unknown as PointerEvent
    pointerHandlers[0](outsideEvent)
    expect(onOutsidePointerDown).toHaveBeenCalledWith(outsideEvent)

    // Error branch sets positioned = false
    floatingUiMocks.computePosition.mockRejectedValueOnce(new Error('boom'))
    triggerAutoUpdate?.()
    await vi.waitFor(() => {
      expect(onPositionedChange).toHaveBeenLastCalledWith(false)
    })

    // Cleanup releases listeners, autoUpdate, and is idempotent
    cleanup()
    cleanup()
    expect(autoUpdateCleanup).toHaveBeenCalledTimes(1)
    expect(listeners.get('pointerdown')?.size).toBe(0)
  })

  it('guards IME composition events, pierces ShadowRoots for active focus, and tracks max element width', () => {
    expect(isComposingKeyboardEvent({ isComposing: true, keyCode: 13 } as KeyboardEvent)).toBe(true)
    expect(isComposingKeyboardEvent({ isComposing: false, keyCode: 229 } as KeyboardEvent)).toBe(true)
    expect(isComposingKeyboardEvent({ isComposing: false, keyCode: 13 } as KeyboardEvent)).toBe(false)

    const innerInput = {} as Element
    const shadowHost = { shadowRoot: { activeElement: innerInput } } as unknown as Element
    const fakeDoc = { activeElement: shadowHost } as unknown as Document
    expect(getDeepActiveElement(fakeDoc)).toBe(innerInput)
    expect(getDeepActiveElement(null)).toBeNull()

    // Case 1: Light-DOM container holds a shadow host whose open ShadowRoot has focus.
    // Real `Node.contains` returns true for the shadow host in the same tree, and false for innerInput across the shadow boundary.
    const lightPanelContainingShadowHost = {
      ownerDocument: fakeDoc,
      contains: (node: unknown) => node === shadowHost,
    } as unknown as HTMLElement
    expect(isFocusInsideElement(lightPanelContainingShadowHost)).toBe(true)

    // Case 2: Container itself lives inside the ShadowRoot and contains innerInput (not the outer shadowHost).
    const panelInsideShadowRoot = {
      ownerDocument: fakeDoc,
      contains: (node: unknown) => node === innerInput,
    } as unknown as HTMLElement
    expect(isFocusInsideElement(panelInsideShadowRoot)).toBe(true)

    // Case 3: Unrelated container contains neither host nor innerInput.
    const unrelatedPanel = {
      ownerDocument: fakeDoc,
      contains: () => false,
    } as unknown as HTMLElement
    expect(isFocusInsideElement(unrelatedPanel)).toBe(false)
    expect(isFocusInsideElement(null)).toBe(false)

    let currentWidth = 180
    let resizeCb: (() => void) | undefined
    const observeSpy = vi.fn()
    const disconnectSpy = vi.fn()
    class FakeResizeObserver {
      constructor(cb: () => void) {
        resizeCb = cb
      }
      observe = observeSpy
      disconnect = disconnectSpy
    }

    const panel = {
      getBoundingClientRect: () => ({ width: currentWidth }),
      ownerDocument: { defaultView: { ResizeObserver: FakeResizeObserver } },
    } as unknown as HTMLElement

    const widths: number[] = []
    const stop = observeMaxElementWidth(panel, (w) => widths.push(w))
    expect(widths).toEqual([180])
    expect(observeSpy).toHaveBeenCalledWith(panel)

    currentWidth = 120
    resizeCb?.()
    expect(widths).toEqual([180])

    currentWidth = 240.2
    resizeCb?.()
    expect(widths).toEqual([180, 241])
    stop()
    expect(disconnectSpy).toHaveBeenCalledTimes(1)

    const fallbackPanel = {
      getBoundingClientRect: () => ({ width: 150 }),
      ownerDocument: { defaultView: {} },
    } as unknown as HTMLElement
    const fallbackWidths: number[] = []
    const stopFallback = observeMaxElementWidth(fallbackPanel, (w) => fallbackWidths.push(w))
    expect(fallbackWidths).toEqual([150])
    expect(stopFallback()).toBeUndefined()
  })

  it('createCloseFocusIntent enforces re-entrancy lock, rollback on noop, throw safety, async controlled close, and fallback consume', () => {
    const intent = createCloseFocusIntent()
    expect(intent.getPending()).toBeNull()
    expect(intent.isRequesting()).toBe(false)

    // Closed overlay ignores close request
    const closedExec = vi.fn(() => true)
    expect(intent.requestClose(false, true, closedExec)).toBe(false)
    expect(closedExec).not.toHaveBeenCalled()
    expect(intent.getPending()).toBeNull()

    // Rejected/no-op close rolls back previous intent
    expect(intent.requestClose(true, true, () => false)).toBe(false)
    expect(intent.getPending()).toBeNull()

    // Successful close request records intent and blocks re-entrant calls on the same stack
    let reentrantResult: boolean | undefined
    let requestingDuringExec = false
    const didClose = intent.requestClose(true, true, () => {
      requestingDuringExec = intent.isRequesting()
      reentrantResult = intent.requestClose(true, false, () => true)
      return true
    })
    expect(didClose).toBe(true)
    expect(requestingDuringExec).toBe(true)
    expect(reentrantResult).toBe(false)
    expect(intent.isRequesting()).toBe(false)
    expect(intent.getPending()).toBe(true)

    // Subsequent noop preserves previously recorded intent (async controlled close still pending)
    expect(intent.requestClose(true, false, () => false)).toBe(false)
    expect(intent.getPending()).toBe(true)

    // Consuming on confirmed open -> closed returns explicit intent (even if fallback is false) and clears it
    expect(intent.consume(false)).toBe(true)
    expect(intent.getPending()).toBeNull()

    // Consuming with no explicit intent falls back to focus-inside state
    expect(intent.consume(true)).toBe(true)
    expect(intent.consume(false)).toBe(false)

    // Explicit false intent overrides fallbackFocusInside=true (e.g. outside click while panel had focus)
    expect(intent.requestClose(true, false, () => true)).toBe(true)
    expect(intent.consume(true)).toBe(false)

    // Throwing callback unlocks isRequesting in finally while preserving recorded intent
    expect(() =>
      intent.requestClose(true, true, () => {
        throw new Error('controlled close error')
      }),
    ).toThrow('controlled close error')
    expect(intent.isRequesting()).toBe(false)
    expect(intent.getPending()).toBe(true)

    // clear() discards stale intent (e.g. panel reopened or focus returned inside)
    intent.clear()
    expect(intent.getPending()).toBeNull()
  })
})
