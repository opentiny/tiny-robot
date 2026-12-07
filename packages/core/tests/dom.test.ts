import { describe, expect, it } from 'vitest'
import { eventTargetsElement, resolveOverlayTarget } from '../src/dom'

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

  it('resolveOverlayTarget returns explicit HTMLElement target when provided', () => {
    const body = { querySelector: () => null } as unknown as HTMLElement
    const explicitTarget = { tagName: 'DIV' } as unknown as HTMLElement
    const reference = {
      ownerDocument: { body },
      getRootNode: () => body,
      closest: () => null,
    } as unknown as Element

    expect(resolveOverlayTarget(reference, { requestedTarget: explicitTarget })).toBe(explicitTarget)
    expect(resolveOverlayTarget(reference)).toBe(body)
    expect(resolveOverlayTarget(null)).toBeNull()
  })
})
