import { describe, expect, it } from 'vitest'
import { eventTargetsElement, getFloatingOverlayHost, observeLayoutMode, resolveOverlayTarget } from '../src/dom'

describe('core dom utilities', () => {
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
})
