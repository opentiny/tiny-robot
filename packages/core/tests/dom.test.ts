import { describe, expect, it, vi } from 'vitest'
import {
  createCloseFocusIntent,
  createFloatingController,
  eventTargetsElement,
  getDeepActiveElement,
  getFloatingOverlayHost,
  isComposingKeyboardEvent,
  isFocusInsideElement,
  observeFocusInside,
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

  it('recomputes floating position in-place when dir attribute mutates without toggling positioned state', async () => {
    const observed: Array<{ target: unknown; options: unknown }> = []
    let mutationCallback: (() => void) | undefined
    const disconnectSpy = vi.fn()
    class FakeMutationObserver {
      constructor(cb: () => void) {
        mutationCallback = cb
      }
      observe(target: unknown, options: unknown) {
        observed.push({ target, options })
      }
      disconnect = disconnectSpy
    }

    const docElement = { parentElement: null } as unknown as HTMLElement
    const ancestorContainer = { parentElement: docElement } as unknown as HTMLElement
    const ownerDocument = {
      documentElement: docElement,
      defaultView: { devicePixelRatio: 1, MutationObserver: FakeMutationObserver },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as Document

    const reference = { ownerDocument, parentElement: ancestorContainer } as unknown as HTMLElement
    const floatingStyle: Record<string, string> = {}
    const floating = {
      ownerDocument,
      parentElement: ancestorContainer,
      style: {
        setProperty: vi.fn(),
        ...floatingStyle,
      },
    } as unknown as HTMLElement

    floatingUiMocks.autoUpdate.mockImplementationOnce((_ref, _flt, update) => {
      update()
      return vi.fn()
    })

    let posX = 40
    floatingUiMocks.computePosition.mockImplementation(async () => ({ x: posX, y: 100 }))

    const onPositionedChange = vi.fn()
    const cleanup = createFloatingController({
      reference,
      floating,
      placement: 'bottom-start',
      offsetValue: 6,
      onPositionedChange,
      onOutsidePointerDown: vi.fn(),
    })

    await vi.waitFor(() => {
      expect(floating.style.left).toBe('40px')
    })
    expect(observed.map((entry) => entry.target)).toEqual([floating, ancestorContainer, docElement, reference])
    expect(
      observed.every((entry) => JSON.stringify(entry.options) === '{"attributes":true,"attributeFilter":["dir"]}'),
    ).toBe(true)

    // Simulate `dir` attribute change on floating element -> recomputes without resetting positioned=false
    posX = 12
    onPositionedChange.mockClear()
    mutationCallback?.()
    await vi.waitFor(() => {
      expect(floating.style.left).toBe('12px')
    })
    expect(onPositionedChange).not.toHaveBeenCalledWith(false)

    cleanup()
    expect(disconnectSpy).toHaveBeenCalledTimes(1)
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

  it('observeFocusInside pairs capture focusin/focusout, handles blank-area blur, open ShadowRoots, and idempotent cleanup', () => {
    class FakeNode {
      nodeType = 1
    }

    function createListenerTarget() {
      const map = new Map<string, Set<(event: Event) => void>>()
      return {
        map,
        addEventListener(type: string, fn: (event: Event) => void, capture?: boolean) {
          expect(capture).toBe(true)
          if (!map.has(type)) map.set(type, new Set())
          map.get(type)!.add(fn)
        },
        removeEventListener(type: string, fn: (event: Event) => void, capture?: boolean) {
          expect(capture).toBe(true)
          map.get(type)?.delete(fn)
        },
        dispatch(type: string, event: Record<string, unknown> = {}) {
          for (const fn of Array.from(map.get(type) ?? [])) {
            fn(event as unknown as Event)
          }
        },
      }
    }

    // Null / missing document guard
    const missingStates: boolean[] = []
    const stopNull = observeFocusInside(null, null, (inside) => missingStates.push(inside))
    expect(missingStates).toEqual([false])
    expect(stopNull()).toBeUndefined()

    const noDocStates: boolean[] = []
    const stopNoDoc = observeFocusInside({ ownerDocument: null } as unknown as HTMLElement, null, (inside) =>
      noDocStates.push(inside),
    )
    expect(noDocStates).toEqual([false])
    expect(stopNoDoc()).toBeUndefined()

    // Light DOM panel with capture focusin + focusout + blank-area blur (relatedTarget: null)
    const docTarget = createListenerTarget()
    const innerChild = new FakeNode()
    const outsideNode = new FakeNode()
    let activeElement: unknown = innerChild

    const fakeDoc = {
      get activeElement() {
        return activeElement
      },
      defaultView: { Node: FakeNode },
      addEventListener: docTarget.addEventListener,
      removeEventListener: docTarget.removeEventListener,
    } as unknown as Document

    const panel = Object.assign(new FakeNode(), {
      ownerDocument: fakeDoc,
      getRootNode: () => fakeDoc,
      contains: (node: unknown) => node === innerChild || node === panel,
    }) as unknown as HTMLElement

    const states: boolean[] = []
    const stop = observeFocusInside(panel, fakeDoc, (inside) => states.push(inside))
    // Initial sync sees focus inside
    expect(states).toEqual([true])

    // Focus moves to another element inside panel: focusout sees innerChild -> stays true, focusin emits true
    docTarget.dispatch('focusout', { relatedTarget: innerChild })
    expect(states).toEqual([true])
    docTarget.dispatch('focusin')
    expect(states).toEqual([true, true])

    // Blur to blank canvas (relatedTarget: null) immediately reports false without waiting for focusin
    activeElement = null
    docTarget.dispatch('focusout', { relatedTarget: null })
    expect(states).toEqual([true, true, false])
    // Duplicate false focusout is deduplicated
    docTarget.dispatch('focusout', { relatedTarget: outsideNode })
    expect(states).toEqual([true, true, false])

    // Focus returns inside panel
    activeElement = innerChild
    docTarget.dispatch('focusin')
    expect(states).toEqual([true, true, false, true])

    // Cleanup is idempotent and removes both listeners
    stop()
    stop()
    expect(docTarget.map.get('focusin')?.size).toBe(0)
    expect(docTarget.map.get('focusout')?.size).toBe(0)

    // Panel inside an open ShadowRoot: moving focus between two children inside panel must NOT flash false
    const shadowDocTarget = createListenerTarget()
    const shadowRootTarget = createListenerTarget()
    const childA = Object.assign(new FakeNode(), { getRootNode: () => fakeShadowRoot })
    const childB = Object.assign(new FakeNode(), { getRootNode: () => fakeShadowRoot })
    const shadowSiblingOutside = Object.assign(new FakeNode(), { getRootNode: () => fakeShadowRoot })
    let shadowActive: unknown = childA

    const fakeShadowHost = Object.assign(new FakeNode(), {
      getRootNode: () => shadowDoc,
      shadowRoot: null as unknown,
    })
    const fakeShadowRoot = {
      nodeType: 11,
      host: fakeShadowHost,
      get activeElement() {
        return shadowActive
      },
      addEventListener: shadowRootTarget.addEventListener,
      removeEventListener: shadowRootTarget.removeEventListener,
    }
    fakeShadowHost.shadowRoot = fakeShadowRoot
    const shadowDoc = {
      get activeElement() {
        return fakeShadowHost
      },
      defaultView: { Node: FakeNode },
      addEventListener: shadowDocTarget.addEventListener,
      removeEventListener: shadowDocTarget.removeEventListener,
    } as unknown as Document

    const shadowPanel = Object.assign(new FakeNode(), {
      ownerDocument: shadowDoc,
      getRootNode: () => fakeShadowRoot,
      contains: (node: unknown) => node === childA || node === childB || node === shadowPanel,
    }) as unknown as HTMLElement

    const shadowStates: boolean[] = []
    const stopShadow = observeFocusInside(shadowPanel, shadowDoc, (inside) => shadowStates.push(inside))
    expect(shadowStates).toEqual([true])

    // Focus moves childA -> childB inside shadowPanel:
    // Document capture sees retargeted `relatedTarget === fakeShadowHost` and defers to shadowRoot listener.
    shadowActive = childB
    shadowDocTarget.dispatch('focusout', { relatedTarget: fakeShadowHost })
    shadowRootTarget.dispatch('focusout', { relatedTarget: childB })
    expect(shadowStates).toEqual([true])

    // Intra-ShadowRoot focusin that does NOT reach document still emits `true` (clearing stale close intent).
    const intraShadowFocusIn = {}
    shadowRootTarget.dispatch('focusin', intraShadowFocusIn)
    expect(shadowStates).toEqual([true, true])

    // Cross-boundary focusin propagating to both document and shadowRoot with the SAME event instance emits once.
    const sharedFocusIn = {}
    shadowDocTarget.dispatch('focusin', sharedFocusIn)
    shadowRootTarget.dispatch('focusin', sharedFocusIn)
    expect(shadowStates).toEqual([true, true, true])

    // Focus moves childB -> shadowSiblingOutside (still in shadowRoot, outside shadowPanel):
    shadowActive = shadowSiblingOutside
    shadowDocTarget.dispatch('focusout', { relatedTarget: fakeShadowHost })
    shadowRootTarget.dispatch('focusout', { relatedTarget: shadowSiblingOutside })
    expect(shadowStates).toEqual([true, true, true, false])

    stopShadow()
    expect(shadowDocTarget.map.get('focusin')?.size).toBe(0)
    expect(shadowDocTarget.map.get('focusout')?.size).toBe(0)
    expect(shadowRootTarget.map.get('focusin')?.size).toBe(0)
    expect(shadowRootTarget.map.get('focusout')?.size).toBe(0)

    // Panel hosting a descendant open ShadowRoot: moving focus between children inside the descendant
    // ShadowRoot emits `true` (clearing stale close intent) and cleans up its listener on dispose.
    const descDocTarget = createListenerTarget()
    const descShadowTarget = createListenerTarget()
    const descBtnA = Object.assign(new FakeNode(), { getRootNode: () => descShadowRoot })
    const descBtnB = Object.assign(new FakeNode(), { getRootNode: () => descShadowRoot })
    let descActive: unknown = descBtnA
    const descShadowHost = Object.assign(new FakeNode(), {
      getRootNode: () => descDoc,
      shadowRoot: null as unknown,
    })
    const descShadowRoot = {
      nodeType: 11,
      host: descShadowHost,
      get activeElement() {
        return descActive
      },
      addEventListener: descShadowTarget.addEventListener,
      removeEventListener: descShadowTarget.removeEventListener,
    }
    descShadowHost.shadowRoot = descShadowRoot
    const descDoc = {
      get activeElement() {
        return descShadowHost
      },
      defaultView: { Node: FakeNode },
      addEventListener: descDocTarget.addEventListener,
      removeEventListener: descDocTarget.removeEventListener,
    } as unknown as Document
    const hostPanel = Object.assign(new FakeNode(), {
      ownerDocument: descDoc,
      getRootNode: () => descDoc,
      contains: (node: unknown) => node === descShadowHost || node === hostPanel,
    }) as unknown as HTMLElement

    const descStates: boolean[] = []
    const stopDesc = observeFocusInside(hostPanel, descDoc, (inside) => descStates.push(inside))
    expect(descStates).toEqual([true])
    expect(descShadowTarget.map.get('focusin')?.size).toBe(1)

    descActive = descBtnB
    descShadowTarget.dispatch('focusin', {})
    expect(descStates).toEqual([true, true])

    stopDesc()
    expect(descDocTarget.map.get('focusin')?.size).toBe(0)
    expect(descDocTarget.map.get('focusout')?.size).toBe(0)
    expect(descShadowTarget.map.get('focusin')?.size).toBe(0)

    // Cross-realm nodes (e.g. created in parent window and moved into a same-origin iframe):
    // `relatedTarget` is NOT `instanceof iframeDoc.defaultView.Node`, yet moving focus between
    // two buttons inside the moved panel must keep `observeFocusInside` continuously `true`.
    class ParentRealmNode {
      nodeType = 1
      nodeName = 'BUTTON'
      constructor(private root: unknown) {}
      getRootNode() {
        return this.root
      }
    }
    class IframeRealmNode {
      nodeType = 1
      nodeName = 'BUTTON'
    }
    const iframeDocTarget = createListenerTarget()
    let iframeActive: unknown = null
    const iframeDoc = {
      get activeElement() {
        return iframeActive
      },
      defaultView: { Node: IframeRealmNode },
      addEventListener: iframeDocTarget.addEventListener,
      removeEventListener: iframeDocTarget.removeEventListener,
    } as unknown as Document
    const movedBtnA = new ParentRealmNode(iframeDoc)
    const movedBtnB = new ParentRealmNode(iframeDoc)
    const movedOutsideBtn = new ParentRealmNode(iframeDoc)
    const iframeOutsideBtn = new IframeRealmNode()
    const throwingTarget = { nodeType: 1, nodeName: 'SPOOF' }
    iframeActive = movedBtnA

    const movedPanel = Object.assign(new ParentRealmNode(iframeDoc), {
      ownerDocument: iframeDoc,
      contains: (node: unknown) => {
        if (node === throwingTarget) {
          throw new TypeError("Failed to execute 'contains' on 'Node'")
        }
        return node === movedPanel || node === movedBtnA || node === movedBtnB
      },
    }) as unknown as HTMLElement

    const crossRealmStates: boolean[] = []
    const stopCrossRealm = observeFocusInside(movedPanel, iframeDoc, (inside) => crossRealmStates.push(inside))
    expect(crossRealmStates).toEqual([true])

    // Focus moves movedBtnA -> movedBtnB inside movedPanel (cross-realm relatedTarget): must NOT flash false.
    iframeActive = movedBtnB
    iframeDocTarget.dispatch('focusout', { relatedTarget: movedBtnB })
    iframeDocTarget.dispatch('focusin', {})
    expect(crossRealmStates).toEqual([true, true])

    // Moving focus to a cross-realm node outside the panel reports false.
    iframeActive = movedOutsideBtn
    iframeDocTarget.dispatch('focusout', { relatedTarget: movedOutsideBtn })
    expect(crossRealmStates).toEqual([true, true, false])

    // Returning focus inside reports true; moving to an iframe-realm outside node reports false.
    iframeActive = movedBtnA
    iframeDocTarget.dispatch('focusin', {})
    expect(crossRealmStates).toEqual([true, true, false, true])

    iframeActive = iframeOutsideBtn
    iframeDocTarget.dispatch('focusout', { relatedTarget: iframeOutsideBtn })
    expect(crossRealmStates).toEqual([true, true, false, true, false])

    // Returning focus inside then receiving a non-Node, throwing target, or malformed getRootNode safely reports false.
    iframeActive = movedBtnA
    iframeDocTarget.dispatch('focusin', {})
    iframeActive = null
    iframeDocTarget.dispatch('focusout', { relatedTarget: throwingTarget })
    expect(crossRealmStates).toEqual([true, true, false, true, false, true, false])

    const nonCallableGetRootNodeTarget = { nodeType: 1, nodeName: 'DIV', getRootNode: 1 }
    iframeActive = movedBtnA
    iframeDocTarget.dispatch('focusin', {})
    iframeActive = null
    expect(() => iframeDocTarget.dispatch('focusout', { relatedTarget: nonCallableGetRootNodeTarget })).not.toThrow()
    expect(crossRealmStates).toEqual([true, true, false, true, false, true, false, true, false])

    const throwingGetRootNodeGetterTarget = {
      nodeType: 1,
      nodeName: 'DIV',
      get getRootNode() {
        throw new Error('blocked cross-realm getRootNode getter')
      },
    }
    iframeActive = movedBtnA
    iframeDocTarget.dispatch('focusin', {})
    iframeActive = null
    expect(() => iframeDocTarget.dispatch('focusout', { relatedTarget: throwingGetRootNodeGetterTarget })).not.toThrow()
    expect(crossRealmStates).toEqual([true, true, false, true, false, true, false, true, false, true, false])

    stopCrossRealm()
    expect(iframeDocTarget.map.get('focusin')?.size).toBe(0)
    expect(iframeDocTarget.map.get('focusout')?.size).toBe(0)

    // HTMLDocument named property (`<form name="host">` / `<img name="host">`):
    // `document.host` points back to a light-DOM element whose `getRootNode()` is `document`.
    // `observeFocusInside` must stop at Document (nodeType === 9) and never enter an infinite loop.
    const namedDocTarget = createListenerTarget()
    let namedRootReads = 0
    const namedForm = Object.assign(new FakeNode(), {
      getRootNode() {
        namedRootReads += 1
        if (namedRootReads > 5) {
          throw new Error('Infinite loop traversing document.host')
        }
        return namedDoc
      },
    })
    const namedBody = new FakeNode()
    const namedOutsideBtn = Object.assign(new FakeNode(), { getRootNode: () => namedDoc })
    const namedInsideBtn = Object.assign(new FakeNode(), { getRootNode: () => namedDoc })
    let namedActive: unknown = namedInsideBtn
    const namedDoc = {
      nodeType: 9,
      host: namedForm,
      body: namedBody,
      get activeElement() {
        return namedActive
      },
      defaultView: { Node: FakeNode },
      addEventListener: namedDocTarget.addEventListener,
      removeEventListener: namedDocTarget.removeEventListener,
    } as unknown as Document
    const namedPanel = Object.assign(new FakeNode(), {
      ownerDocument: namedDoc,
      getRootNode: () => namedDoc,
      contains: (node: unknown) => node === namedPanel || node === namedInsideBtn,
    }) as unknown as HTMLElement

    const namedEvents: Array<{ inside: boolean; movedToExternalTarget: boolean }> = []
    let externalFocusCount = 0
    const stopNamed = observeFocusInside(
      namedPanel,
      namedDoc,
      (inside, detail) => {
        namedEvents.push({ inside, movedToExternalTarget: detail.movedToExternalTarget })
      },
      { onExternalFocus: () => (externalFocusCount += 1) },
    )
    expect(namedRootReads).toBe(0)
    expect(namedEvents).toEqual([{ inside: true, movedToExternalTarget: false }])
    expect(externalFocusCount).toBe(0)

    // Direct focus move from panel to an explicit external control reports movedToExternalTarget: true
    // and deduplicates the matching focusin event for the same external target.
    namedActive = namedOutsideBtn
    namedDocTarget.dispatch('focusout', { relatedTarget: namedOutsideBtn })
    namedDocTarget.dispatch('focusin', { target: namedOutsideBtn })
    expect(namedRootReads).toBe(0)
    expect(namedEvents).toEqual([
      { inside: true, movedToExternalTarget: false },
      { inside: false, movedToExternalTarget: true },
    ])
    expect(externalFocusCount).toBe(1)

    // Returning inside then blurring to blank canvas (relatedTarget: null) reports movedToExternalTarget: false,
    // and a subsequent focusin on an external button triggers onExternalFocus without emitting duplicate false.
    namedActive = namedInsideBtn
    namedDocTarget.dispatch('focusin', { target: namedInsideBtn })
    namedActive = namedBody
    namedDocTarget.dispatch('focusout', { relatedTarget: null })
    namedActive = namedOutsideBtn
    namedDocTarget.dispatch('focusin', { target: namedOutsideBtn })
    // Blurring that same external button to blank canvas then focusing it again must notify onExternalFocus again.
    namedActive = namedBody
    namedDocTarget.dispatch('focusout', { relatedTarget: null })
    namedActive = namedOutsideBtn
    namedDocTarget.dispatch('focusin', { target: namedOutsideBtn })
    expect(namedEvents).toEqual([
      { inside: true, movedToExternalTarget: false },
      { inside: false, movedToExternalTarget: true },
      { inside: true, movedToExternalTarget: false },
      { inside: false, movedToExternalTarget: false },
    ])
    expect(externalFocusCount).toBe(3)

    stopNamed()
    expect(namedDocTarget.map.get('focusin')?.size).toBe(0)
    expect(namedDocTarget.map.get('focusout')?.size).toBe(0)

    // Cross-document externalDocs: focusing an explicit button in the trigger's parent document
    // triggers onExternalFocus while focusing the iframe host element itself is ignored.
    const parentDocTarget = createListenerTarget()
    const childDocTarget = createListenerTarget()
    const parentBody = new FakeNode()
    const parentButton = Object.assign(new FakeNode(), { getRootNode: () => parentDoc })
    let parentActive: unknown = null
    const parentDoc = {
      nodeType: 9,
      body: parentBody,
      get activeElement() {
        return parentActive
      },
      defaultView: { Node: FakeNode },
      addEventListener: parentDocTarget.addEventListener,
      removeEventListener: parentDocTarget.removeEventListener,
    } as unknown as Document
    const frameElement = Object.assign(new FakeNode(), {
      ownerDocument: parentDoc,
      getRootNode: () => parentDoc,
    })
    const childInside = Object.assign(new FakeNode(), { getRootNode: () => childDoc })
    let childActive: unknown = childInside
    const childDoc = {
      nodeType: 9,
      body: new FakeNode(),
      get activeElement() {
        return childActive
      },
      defaultView: { Node: FakeNode, frameElement },
      addEventListener: childDocTarget.addEventListener,
      removeEventListener: childDocTarget.removeEventListener,
    } as unknown as Document
    const childPanel = Object.assign(new FakeNode(), {
      ownerDocument: childDoc,
      getRootNode: () => childDoc,
      contains: (node: unknown) => node === childPanel || node === childInside,
    }) as unknown as HTMLElement

    let crossDocExternalCalls = 0
    const stopCrossDoc = observeFocusInside(childPanel, childDoc, () => undefined, {
      onExternalFocus: () => {
        crossDocExternalCalls += 1
      },
      externalDocs: [parentDoc, childDoc],
    })
    expect(parentDocTarget.map.get('focusin')?.size).toBe(1)

    // Focusing the iframe element itself in parentDoc must NOT trigger onExternalFocus.
    parentActive = frameElement
    parentDocTarget.dispatch('focusin', { target: frameElement })
    expect(crossDocExternalCalls).toBe(0)

    // Moving focus to a parent-document button triggers onExternalFocus.
    childActive = null
    childDocTarget.dispatch('focusout', { relatedTarget: null })
    parentActive = parentButton
    parentDocTarget.dispatch('focusin', { target: parentButton })
    expect(crossDocExternalCalls).toBe(1)

    stopCrossDoc()
    expect(parentDocTarget.map.get('focusin')?.size).toBe(0)
    expect(childDocTarget.map.get('focusin')?.size).toBe(0)
    expect(childDocTarget.map.get('focusout')?.size).toBe(0)

    // Nested open ShadowRoots -> document.body external button: the same focusout event
    // capturing across doc + outerShadowRoot + innerShadowRoot must notify onExternalFocus only once.
    const nestedDocTarget = createListenerTarget()
    const outerShadowTarget = createListenerTarget()
    const innerShadowTarget = createListenerTarget()
    const nestedBody = new FakeNode()
    const nestedOutsideBtn = Object.assign(new FakeNode(), { getRootNode: () => nestedDoc })
    const nestedInsideBtn = Object.assign(new FakeNode(), { getRootNode: () => innerShadowRoot })
    let nestedInnerActive: unknown = nestedInsideBtn
    const innerShadowHost = Object.assign(new FakeNode(), {
      getRootNode: () => outerShadowRoot,
      shadowRoot: null as unknown,
    })
    const innerShadowRoot = {
      nodeType: 11,
      host: innerShadowHost,
      get activeElement() {
        return nestedInnerActive
      },
      addEventListener: innerShadowTarget.addEventListener,
      removeEventListener: innerShadowTarget.removeEventListener,
    }
    innerShadowHost.shadowRoot = innerShadowRoot
    let nestedOuterActive: unknown = innerShadowHost
    const outerShadowHost = Object.assign(new FakeNode(), {
      getRootNode: () => nestedDoc,
      shadowRoot: null as unknown,
    })
    const outerShadowRoot = {
      nodeType: 11,
      host: outerShadowHost,
      get activeElement() {
        return nestedOuterActive
      },
      addEventListener: outerShadowTarget.addEventListener,
      removeEventListener: outerShadowTarget.removeEventListener,
    }
    outerShadowHost.shadowRoot = outerShadowRoot
    let nestedDocActive: unknown = outerShadowHost
    const nestedDoc = {
      nodeType: 9,
      body: nestedBody,
      get activeElement() {
        return nestedDocActive
      },
      defaultView: { Node: FakeNode },
      addEventListener: nestedDocTarget.addEventListener,
      removeEventListener: nestedDocTarget.removeEventListener,
    } as unknown as Document
    const nestedPanel = Object.assign(new FakeNode(), {
      ownerDocument: nestedDoc,
      getRootNode: () => innerShadowRoot,
      contains: (node: unknown) => node === nestedPanel || node === nestedInsideBtn,
    }) as unknown as HTMLElement

    const nestedTransitions: boolean[] = []
    let nestedExternalCalls = 0
    const stopNested = observeFocusInside(nestedPanel, nestedDoc, (inside) => nestedTransitions.push(inside), {
      onExternalFocus: () => {
        nestedExternalCalls += 1
      },
    })
    expect(nestedTransitions).toEqual([true])

    // Same focusout event captures through doc -> outerShadowRoot -> innerShadowRoot -> must notify once.
    nestedDocActive = nestedOutsideBtn
    nestedOuterActive = null
    nestedInnerActive = null
    const sharedFocusOut = { relatedTarget: nestedOutsideBtn }
    nestedDocTarget.dispatch('focusout', sharedFocusOut)
    outerShadowTarget.dispatch('focusout', sharedFocusOut)
    innerShadowTarget.dispatch('focusout', sharedFocusOut)
    nestedDocTarget.dispatch('focusin', { target: nestedOutsideBtn })
    expect(nestedTransitions).toEqual([true, false])
    expect(nestedExternalCalls).toBe(1)

    // Blurring the external button then focusing it again notifies a second time without duplicating false.
    nestedDocActive = nestedBody
    nestedDocTarget.dispatch('focusout', { relatedTarget: null })
    nestedDocActive = nestedOutsideBtn
    nestedDocTarget.dispatch('focusin', { target: nestedOutsideBtn })
    expect(nestedTransitions).toEqual([true, false])
    expect(nestedExternalCalls).toBe(2)

    stopNested()
    expect(nestedDocTarget.map.get('focusin')?.size).toBe(0)
    expect(nestedDocTarget.map.get('focusout')?.size).toBe(0)
    expect(outerShadowTarget.map.get('focusin')?.size).toBe(0)
    expect(outerShadowTarget.map.get('focusout')?.size).toBe(0)
    expect(innerShadowTarget.map.get('focusin')?.size).toBe(0)
    expect(innerShadowTarget.map.get('focusout')?.size).toBe(0)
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
