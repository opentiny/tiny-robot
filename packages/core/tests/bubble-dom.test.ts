// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bindCopyCleanup, createAutoScrollController } from '../src/dom'

const observed = new Map<Element, () => void>()

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private notify: () => void) {}
      observe(element: Element) {
        observed.set(element, this.notify)
      }
      disconnect() {
        for (const [element, callback] of observed) if (callback === this.notify) observed.delete(element)
      }
    },
  )
})

afterEach(() => {
  observed.clear()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

function viewport({ animate = false, deferEvent = false } = {}) {
  const root = document.createElement('section')
  const content = document.createElement('article')
  root.append(content)
  document.body.append(root)
  let height = 500
  function scroll(top: number) {
    root.scrollTop = top
    root.dispatchEvent(new Event('scroll'))
  }
  Object.defineProperties(root, {
    clientHeight: { value: 100 },
    scrollHeight: { get: () => height },
    scrollTo: {
      value: ({ top, behavior }: ScrollToOptions) => {
        // Smooth motion is driven by the intermediate positions supplied by the test.
        if (animate && behavior === 'smooth') return
        root.scrollTop = Math.min(height - 100, top!)
        if (!deferEvent) root.dispatchEvent(new Event('scroll'))
      },
    },
  })
  function grow(target = content) {
    height += 100
    observed.get(target)?.()
  }
  return { root, content, scroll, grow }
}

describe('auto scroll', () => {
  it.each(['pause', 'rebind', 'destroy', 'supersede'])(
    'settles a command on %s even if the render hook is still pending',
    async (action) => {
      const first = viewport()
      const next = viewport()
      let render!: () => void
      const pendingRender = new Promise<void>((resolve) => {
        render = resolve
      })
      const controller = createAutoScrollController({ enabled: false, afterRender: () => pendingRender })
      controller.setElements(first.root, first.content)
      let settled = false
      const pending = controller.scrollToBottom().then(() => {
        settled = true
      })
      if (action === 'pause') controller.pause()
      if (action === 'rebind') controller.setElements(next.root, next.content)
      if (action === 'destroy') controller.destroy()
      if (action === 'supersede') void controller.scrollToBottom()
      await vi.advanceTimersByTimeAsync(0)
      expect(settled).toBe(true)
      expect(first.root.scrollTop).toBe(0)

      render()
      await pending
      await vi.advanceTimersByTimeAsync(0)
      expect(first.root.scrollTop).toBe(action === 'supersede' ? 400 : 0)
      expect(next.root.scrollTop).toBe(0)
      controller.destroy()
    },
  )

  it('follows the new content when an edge callback synchronously replaces the viewport', async () => {
    const first = viewport()
    const next = viewport()
    const controller = createAutoScrollController({
      onArrivedChange: ({ top }) => {
        if (top) controller.setElements(next.root, next.content)
      },
    })
    controller.setElements(first.root, first.content)
    await controller.scrollToBottom()
    next.grow()
    await vi.advanceTimersByTimeAsync(20)
    expect(next.root.scrollTop).toBe(500)
    expect(first.root.scrollTop).toBe(0)
    controller.destroy()
  })

  it('recognizes upward reading before the new root delivers its first scroll event', async () => {
    const first = viewport()
    const next = viewport({ deferEvent: true })
    const controller = createAutoScrollController()
    controller.setElements(first.root, first.content)
    controller.setElements(next.root, next.content)
    await controller.scrollToBottom()
    expect(next.root.scrollTop).toBe(400)
    next.scroll(200)
    next.grow()
    await vi.advanceTimersByTimeAsync(20)
    expect(next.root.scrollTop).toBe(200)
    controller.destroy()
  })

  it('disposes a throttled scroll received before the initial layout', () => {
    const { root, content, scroll, grow } = viewport()
    const controller = createAutoScrollController({ scrollOnMount: false, scrollThrottle: 100 })
    controller.setElements(root, content)
    scroll(100)
    grow()
    controller.destroy()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('reports the final edges of a throttled scroll even when paused, then stops publishing on detach', () => {
    const { root, scroll } = viewport()
    const edges: { top: boolean; bottom: boolean; left: boolean; right: boolean }[] = []
    const controller = createAutoScrollController({
      scrollThrottle: 100,
      onArrivedChange: (state) => edges.push(state),
    })
    controller.setElements(root)
    controller.pause()
    scroll(200)
    scroll(399.5)
    root.dispatchEvent(new Event('scrollend'))
    expect(edges.at(-1)).toEqual({ top: false, bottom: true, left: true, right: true })
    controller.setElements(null)
    scroll(0)
    vi.advanceTimersByTime(100)
    expect(edges.at(-1)?.bottom).toBe(true)
    controller.destroy()
  })

  it('cancels pending automatic work on disable without dropping a manual command', async () => {
    const { root, content, grow } = viewport()
    const controller = createAutoScrollController()
    controller.setElements(root, content)
    grow()
    controller.setEnabled(false)
    await vi.advanceTimersByTimeAsync(20)
    expect(root.scrollTop).toBe(0)
    controller.setEnabled(true)
    const manual = controller.scrollToBottom()
    controller.setEnabled(false)
    await manual
    expect(root.scrollTop).toBe(500)
    controller.destroy()
  })

  it('preserves a historical position and follows subsequent growth after returning within the threshold', async () => {
    const { root, content, scroll, grow } = viewport()
    const controller = createAutoScrollController({ scrollOnMount: false, bottomThreshold: 35 })
    controller.setElements(root, null)
    controller.setElements(root, content)
    grow()
    await vi.advanceTimersByTimeAsync(20)
    expect(root.scrollTop).toBe(0)
    scroll(470)
    grow(root)
    await vi.advanceTimersByTimeAsync(20)
    expect(root.scrollTop).toBe(600)
    scroll(500)
    grow()
    await vi.advanceTimersByTimeAsync(20)
    expect(root.scrollTop).toBe(500)
    controller.destroy()
  })

  it('keeps manual commands independent from the switch and explicit pause independent from position', async () => {
    const { root, content, grow, scroll } = viewport()
    const controller = createAutoScrollController({ enabled: false })
    controller.setElements(root, content)
    grow()
    await vi.advanceTimersByTimeAsync(20)
    expect(root.scrollTop).toBe(0)
    await controller.scrollToBottom()
    expect(root.scrollTop).toBe(500)
    grow()
    controller.setEnabled(true)
    await vi.advanceTimersByTimeAsync(20)
    expect(root.scrollTop).toBe(600)
    grow()
    controller.pause()
    scroll(695)
    grow()
    await vi.advanceTimersByTimeAsync(20)
    expect(root.scrollTop).toBe(695)
    controller.destroy()
  })

  it('settles smooth scrolling against the latest height unless interrupted by upward reading', async () => {
    const { root, content, grow, scroll } = viewport({ animate: true })
    const controller = createAutoScrollController({ enabled: false })
    controller.setElements(root, content)
    await controller.scrollToBottom('smooth')
    scroll(300)
    grow()
    root.dispatchEvent(new Event('scrollend'))
    await Promise.resolve()
    expect(root.scrollTop).toBe(500)
    scroll(0)
    await controller.scrollToBottom('smooth')
    scroll(200)
    scroll(50)
    await vi.advanceTimersByTimeAsync(300)
    expect(root.scrollTop).toBe(50)
    controller.destroy()
  })

  it('respects a smooth scroll interrupted within a single throttle interval', async () => {
    const { root, content, scroll, grow } = viewport({ animate: true })
    const controller = createAutoScrollController({ scrollOnMount: false, scrollThrottle: 100 })
    controller.setElements(root, content)
    await controller.scrollToBottom('smooth')
    scroll(100)
    scroll(0)
    grow()
    root.dispatchEvent(new Event('scrollend'))
    await vi.advanceTimersByTimeAsync(350)
    expect(root.scrollTop).toBe(0)
    controller.destroy()
  })

  it('invalidates pending commands, frames and observations on rebind and disposal', async () => {
    const first = viewport()
    const next = viewport()
    const controller = createAutoScrollController({ scrollThrottle: 30 })
    controller.setElements(first.root, first.content)
    const pending = controller.scrollToBottom()
    first.grow()
    controller.setElements(next.root, next.content)
    await pending
    expect(first.root.scrollTop).toBe(0)
    expect([...observed.keys()]).toEqual(expect.arrayContaining([next.root, next.content]))
    expect(observed.size).toBe(2)
    first.scroll(200)
    first.scroll(0)
    next.grow()
    await vi.advanceTimersByTimeAsync(50)
    expect(next.root.scrollTop).toBe(500)
    next.scroll(490)
    next.grow()
    controller.destroy()
    controller.destroy()
    expect(observed.size).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
    await controller.scrollToBottom()
    expect(next.root.scrollTop).toBe(490)
  })

  it('leaves End to nested scrollers, editors, IME and controls that consumed the key', async () => {
    const { root, content, scroll } = viewport()
    const controller = createAutoScrollController()
    controller.setElements(root, content)
    controller.pause()
    const input = document.createElement('textarea')
    const nested = document.createElement('div')
    nested.style.overflowY = 'auto'
    Object.defineProperty(nested, 'scrollHeight', { value: 300 })
    content.append(input, nested)
    async function end(target: Element, init: KeyboardEventInit = {}) {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true, ...init }))
      scroll(150)
      root.dispatchEvent(new Event('scrollend'))
      await Promise.resolve()
      return root.scrollTop
    }
    content.addEventListener('keydown', (event) => event.preventDefault(), { once: true })
    expect(await end(content)).toBe(150)
    expect(await end(input)).toBe(150)
    expect(await end(nested)).toBe(150)
    expect(await end(content, { isComposing: true })).toBe(150)
    expect(await end(content)).toBe(400)
    controller.destroy()
  })
})

it('copies only selections owned by the bound root and leaves native copying intact after cleanup', () => {
  const { root, content } = viewport()
  const other = viewport()
  content.textContent = 'A\n\n\nB'
  other.content.textContent = 'Other'
  const unbind = bindCopyCleanup(root)
  const selection = document.getSelection()!
  function copy() {
    const data = new Map<string, string>()
    const event = new Event('copy', { bubbles: true, cancelable: true })
    Object.assign(event, { clipboardData: { setData: data.set.bind(data) } })
    content.dispatchEvent(event)
    return { handled: event.defaultPrevented, text: data.get('text/plain') }
  }
  selection.selectAllChildren(content)
  expect(copy()).toEqual({ handled: true, text: 'A\nB' })
  selection.extend(other.content, 1)
  expect(copy().handled).toBe(false)
  selection.selectAllChildren(other.content)
  expect(copy().handled).toBe(false)
  unbind()
  selection.selectAllChildren(content)
  expect(copy().handled).toBe(false)
})
