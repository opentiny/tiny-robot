// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAnchorStore } from '../src/anchor'
import { connectAnchor, type AnchorProps } from '../src/dom'
import { resolveAnchorActiveId } from '../src/dom/anchor/scroll'

const items = [
  { id: 'first', label: 'First' },
  { id: 'second [quoted]', label: 'Second', tooltipText: 'Full second title' },
  { id: 'missing', label: 'Missing' },
]
const rect = (top: number, height: number) => new DOMRect(0, top, 240, height)

function fixture(config: Partial<AnchorProps> = {}) {
  document.body.innerHTML = `
    <section id="frame">
      <div id="content">
        <div data-anchor-id="first"></div>
        <div data-anchor-id="second [quoted]"></div>
      </div>
      <div id="host"><div id="overlay"><div id="surface"><nav id="nav">
        <button class="tr-anchor__item" type="button" data-item-id="first" aria-current="location">First</button>
        <button class="tr-anchor__item" type="button" data-item-id="second [quoted]"><span class="tr-anchor__item-label">Second</span></button>
        <button class="tr-anchor__item" type="button" data-item-id="missing">Missing</button>
      </nav></div></div></div>
    </section>`
  const get = (id: string) => document.getElementById(id)!
  const frame = get('frame')
  const content = get('content')
  const host = get('host')
  const overlay = get('overlay')
  const surface = get('surface')
  const nav = get('nav')
  const targets = Array.from(content.children) as HTMLElement[]
  const rows = Array.from(nav.children) as HTMLButtonElement[]
  const label = rows[1].firstElementChild!
  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(rect(0, 160))
  vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(rect(0, 160))
  vi.spyOn(overlay, 'getBoundingClientRect').mockReturnValue(rect(0, 112))
  vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue(rect(0, 112))
  vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue(rect(10, 80))
  for (const [index, row] of rows.entries()) {
    vi.spyOn(row, 'getBoundingClientRect').mockImplementation(() => rect(20 + index * 32 - nav.scrollTop, 32))
  }
  for (const [index, target] of targets.entries()) {
    vi.spyOn(target, 'getBoundingClientRect').mockImplementation(() => rect(index * 160 - content.scrollTop, 160))
  }
  const scrollTo = vi.fn((options: ScrollToOptions) => {
    content.scrollTop = options.top!
  })
  const observers = { observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() }
  let resize: () => void
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback
      }
      observe = observers.observe
      unobserve = observers.unobserve
      disconnect = observers.disconnect
    },
  )
  Object.defineProperties(content, {
    clientHeight: { value: 160 },
    scrollHeight: { value: 320 },
    scrollTo: { value: scrollTo },
  })
  Object.defineProperties(nav, { scrollHeight: { value: 96 } })
  Object.defineProperties(label, { scrollWidth: { value: 120 }, clientWidth: { value: 60, configurable: true } })
  const props = { items, scrollContainer: content, ...config }
  const store = createAnchorStore(props)
  const callbacks = { onSelect: vi.fn(), onViewChange: vi.fn() }
  const controller = connectAnchor(host, overlay, nav, store, callbacks)
  const update = (next = props) => controller.update(next, store.getSnapshot())
  update()
  return {
    props,
    rows,
    nav,
    store,
    controller,
    update,
    callbacks,
    targets,
    content,
    overlay,
    scrollTo,
    observers,
    resize: () => resize(),
  }
}

const mouse = (target: HTMLElement, type: string, init: MouseEventInit = {}) =>
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...init }))
const key = (target: HTMLElement, key: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key, ...init }))

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

describe('Anchor DOM controller', () => {
  it('resolves scroll boundaries in content order and ignores absent targets', () => {
    const anchors = [
      { id: 'one', top: 220 },
      { id: 'two', top: 270 },
    ]
    const viewport = { top: 200, scrollTop: 0, clientHeight: 150, scrollHeight: 600 }
    expect(resolveAnchorActiveId(viewport, anchors, 20)).toBe('one')
    expect(resolveAnchorActiveId(viewport, anchors, 70)).toBe('two')
    expect(resolveAnchorActiveId({ ...viewport, scrollHeight: 150 }, anchors, 0)).toBe('one')
    expect(resolveAnchorActiveId(viewport, anchors, 100)).toBe('two')
    expect(resolveAnchorActiveId(viewport, anchors, -1)).toBe('one')
    expect(resolveAnchorActiveId({ ...viewport, top: 270 }, anchors, -1)).toBe('two')
    expect(resolveAnchorActiveId({ ...viewport, scrollTop: 448 }, anchors, 0)).toBe('two')
    expect(resolveAnchorActiveId(viewport, [])).toBeUndefined()
    expect(resolveAnchorActiveId({ ...viewport, scrollHeight: 150 }, [])).toBeUndefined()
  })

  it('scrolls, selects, clears feedback and detaches scheduled and global work', () => {
    const f = fixture({ targetFeedbackClass: 'flash outline', targetFeedbackDuration: 40 })
    vi.advanceTimersByTime(20)
    expect(f.store.getSnapshot().activeId).toBe('first')
    key(f.rows[0], 'Enter', { isComposing: true })
    expect(f.callbacks.onSelect).not.toHaveBeenCalled()
    key(f.rows[0], 'End')
    expect(document.activeElement).toBe(f.rows[2])
    key(f.rows[2], ' ')
    expect(f.callbacks.onSelect).toHaveBeenLastCalledWith(items[2])
    expect(f.scrollTo).not.toHaveBeenCalled()
    key(f.rows[2], 'ArrowUp')
    f.targets[1].style.scrollMarginTop = '10px'
    f.rows[1].click()
    expect(f.scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 150, behavior: 'smooth' })
    expect(f.store.getSnapshot().activeId).toBe(items[1].id)
    expect(f.targets[1].classList.contains('outline')).toBe(true)
    vi.advanceTimersByTime(45)
    expect(f.targets[1].className).toBe('')
    f.content.scrollTop = 0
    f.content.dispatchEvent(new Event('wheel'))
    f.content.dispatchEvent(new Event('scroll'))
    vi.advanceTimersByTime(20)
    expect(f.store.getSnapshot().activeId).toBe('first')

    f.rows[1].click()
    f.resize()
    f.controller.destroy()
    expect(f.targets[1].className).toBe('')
    expect(f.observers.disconnect).toHaveBeenCalledOnce()
    f.rows[1].click()
    f.content.dispatchEvent(new Event('scroll'))
    vi.runOnlyPendingTimers()
    expect(f.callbacks.onSelect).toHaveBeenCalledTimes(3)
    expect(f.scrollTo).toHaveBeenCalledTimes(2)
  })

  it('cancels a delayed hover on Escape and permits the next entry', () => {
    const f = fixture({ hoverExpandDelay: 50 })
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => f.rows[0] })
    f.rows[0].focus()
    key(f.rows[0], 'Escape')
    mouse(f.overlay, 'mouseenter')
    key(f.rows[0], 'Escape')
    vi.advanceTimersByTime(60)
    expect(f.store.getSnapshot().expanded).toBe(false)
    mouse(f.overlay, 'mouseleave')
    mouse(f.overlay, 'mouseenter')
    vi.advanceTimersByTime(60)
    expect(f.store.getSnapshot().expanded).toBe(true)
    f.controller.destroy()
  })

  it('stops requesting a removed ID even when its content remains visible', () => {
    const f = fixture({ activeId: 'first' })
    const onActiveIdChange = vi.fn()
    f.store.syncConfig({ ...f.props, onActiveIdChange })
    f.rows[1].click()
    expect(onActiveIdChange).toHaveBeenCalledWith(items[1].id)
    onActiveIdChange.mockClear()
    const next = { ...f.props, items: [items[0]], onActiveIdChange }
    f.store.syncConfig(next)
    f.update(next)
    vi.advanceTimersByTime(20)
    expect(onActiveIdChange).not.toHaveBeenCalled()
    f.controller.destroy()
  })

  it.each(['destroy', 'rebind'])('cancels native scroll after synchronous %s', (action) => {
    const f = fixture({ targetFeedbackClass: 'flash' })
    f.store.syncConfig({
      ...f.props,
      onActiveIdChange: () => {
        if (action === 'destroy') return f.controller.destroy()
        f.update({ ...f.props, scrollContainer: document.createElement('div') })
        f.update()
      },
    })
    f.rows[1].click()
    expect(f.scrollTo).not.toHaveBeenCalled()
    expect(f.targets[1].className).toBe('')
    if (action === 'rebind') f.controller.destroy()
  })

  it('keeps feedback from a newer selection started by the active-ID callback', () => {
    const f = fixture({ targetFeedbackClass: 'flash' })
    f.store.syncConfig({
      ...f.props,
      onActiveIdChange: (id) => {
        if (id === items[1].id) f.rows[0].click()
      },
    })
    f.rows[1].click()
    expect(f.scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: 'smooth' })
    expect(f.targets[0].className).toBe('flash')
    expect(f.callbacks.onSelect).toHaveBeenCalledExactlyOnceWith(items[0])
    expect(f.targets[1].className).toBe('')
    f.controller.destroy()
  })

  it('keeps navigation when an unrelated entry changes during selection', () => {
    const f = fixture({ targetFeedbackClass: 'flash' })
    f.store.syncConfig({ ...f.props, onActiveIdChange: () => f.update({ ...f.props, items: items.slice(0, 2) }) })
    f.rows[1].click()
    expect(f.scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 160, behavior: 'smooth' })
    expect(f.targets[1].className).toBe('flash')
    f.controller.destroy()
  })

  it('never scrolls or flashes a replacement target installed by the active-ID callback', () => {
    const f = fixture({ targetFeedbackClass: 'flash' })
    const replacement = f.targets[1].cloneNode(true) as HTMLElement
    f.store.syncConfig({ ...f.props, onActiveIdChange: () => f.targets[1].replaceWith(replacement) })
    f.rows[1].click()
    expect(f.scrollTo).not.toHaveBeenCalled()
    expect(replacement.className).toBe('')
    f.controller.destroy()
  })

  it('preserves existing target classes on feedback expiry and teardown', () => {
    const f = fixture({ targetFeedbackClass: 'existing flash', targetFeedbackDuration: 40 })
    f.targets[1].className = 'existing'
    f.rows[1].click()
    expect(f.targets[1].classList.contains('flash')).toBe(true)
    vi.advanceTimersByTime(45)
    expect(f.targets[1].className).toBe('existing')
    f.rows[1].click()
    f.controller.destroy()
    expect(f.targets[1].className).toBe('existing')
  })

  it('leaves custom search buttons in charge of their keyboard events', () => {
    const f = fixture({ expandTrigger: 'manual', expanded: true })
    const button = document.createElement('button')
    f.overlay.prepend(button)
    for (const name of ['Enter', ' ', 'ArrowDown']) expect(key(button, name)).toBe(true)
    expect(f.callbacks.onSelect).not.toHaveBeenCalled()
    expect(f.scrollTo).not.toHaveBeenCalled()
    f.controller.destroy()
  })

  it('does not carry scroll coordinates or feedback into a synchronously replaced container', () => {
    const f = fixture({ targetFeedbackClass: 'flash' })
    const replacement = f.content.cloneNode(true) as HTMLElement
    replacement.scrollTo = vi.fn()
    f.store.syncConfig({ ...f.props, onActiveIdChange: () => f.update({ ...f.props, scrollContainer: replacement }) })
    f.rows[1].click()
    expect(replacement.scrollTo).not.toHaveBeenCalled()
    expect(replacement.querySelector('.flash')).toBeNull()
    expect(f.callbacks.onSelect).toHaveBeenCalledWith(items[1])
    f.controller.destroy()
  })

  it('refreshes a visible tooltip when the same row receives new content', () => {
    const f = fixture({ expandTrigger: 'manual', expanded: true, tooltipDelay: 0 })
    mouse(f.rows[1], 'mouseover')
    vi.advanceTimersByTime(20)
    expect(f.callbacks.onViewChange.mock.lastCall?.[0].tooltip?.text).toBe('Full second title')
    const next = { ...f.props, items: items.map((item) => ({ ...item, tooltipText: 'Updated' })) }
    f.store.syncConfig(next)
    f.update(next)
    expect(f.callbacks.onViewChange.mock.lastCall?.[0].tooltip?.text).toBe('Updated')
    f.controller.destroy()
  })

  it('keeps smooth navigation locked across equivalent item arrays', () => {
    const f = fixture({ activeOffset: 0 })
    vi.advanceTimersByTime(20)
    f.scrollTo.mockImplementation(() => {}) // The first smooth scroll frame has not arrived yet.
    f.rows[1].click()
    const next = { ...f.props, items: items.map((item) => ({ ...item })) }
    f.store.syncConfig(next)
    f.update(next)
    vi.advanceTimersByTime(20)
    expect(f.store.getSnapshot().activeId).toBe(items[1].id)
    f.controller.destroy()
  })

  it.each(['removed', 'replaced', 'replaced during a directory update'])(
    'releases pending navigation on the next frame when its target is %s',
    (change) => {
      const f = fixture({ activeOffset: 0 })
      vi.advanceTimersByTime(20)
      f.scrollTo.mockImplementation(() => {})
      f.rows[1].click()
      vi.advanceTimersByTime(20)
      expect(f.store.getSnapshot().activeId).toBe(items[1].id)

      const target = f.targets[1]
      if (change === 'removed') {
        target.remove()
      } else {
        // The new row is visible, but has not crossed the active offset.
        const replacement = target.cloneNode(true) as HTMLElement
        vi.spyOn(replacement, 'getBoundingClientRect').mockReturnValue(rect(80, 160))
        target.replaceWith(replacement)
        if (change === 'replaced during a directory update') f.update({ ...f.props, items: items.slice(0, 2) })
      }
      f.content.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(20)
      expect(f.store.getSnapshot().activeId).toBe('first')
      f.controller.destroy()
    },
  )

  it.each(['removed', 'no longer truncated'])('hides the tooltip when its row is %s', (reason) => {
    const f = fixture({ expandTrigger: 'manual', expanded: true, tooltipDelay: 0 })
    const row = f.rows[1]
    mouse(row, 'mouseover')
    vi.advanceTimersByTime(20)
    expect(f.callbacks.onViewChange.mock.lastCall?.[0].tooltip?.text).toBe('Full second title')
    if (reason === 'removed') {
      row.remove()
      f.update()
    } else {
      const label = row.firstElementChild!
      Object.defineProperty(label, 'clientWidth', { value: 150 })
      label.dispatchEvent(Object.assign(new Event('transitionend', { bubbles: true }), { propertyName: 'max-width' }))
    }
    expect(f.callbacks.onViewChange.mock.lastCall?.[0].tooltip).toBeUndefined()
    f.controller.destroy()
  })

  it('cancels delayed hover, preserves search space and reveals a truncated label', () => {
    const f = fixture({ hoverExpandDelay: 50, tooltipDelay: 20 })
    const [first, second] = f.rows
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => second })
    mouse(f.overlay, 'mouseenter', { clientY: 65 })
    mouse(f.overlay, 'mouseleave')
    vi.advanceTimersByTime(60)
    expect(f.store.getSnapshot().expanded).toBe(false)

    mouse(f.overlay, 'mouseenter', { clientY: 65 })
    mouse(second, 'mouseover', { clientY: 65 })
    vi.advanceTimersByTime(55)
    expect(f.store.getSnapshot().expanded).toBe(true)
    const cap = document.createElement('div')
    cap.className = 'tr-anchor__search-cap'
    const search = document.createElement('input')
    cap.append(search)
    f.overlay.prepend(cap)
    vi.spyOn(cap, 'getBoundingClientRect').mockReturnValue(rect(0, 42))
    f.update()
    expect(f.observers.observe).toHaveBeenCalledWith(cap)
    expect(cap.classList.contains('is-below')).toBe(true)
    expect(parseFloat(f.overlay.style.maxHeight)).toBeLessThanOrEqual(160)
    vi.advanceTimersByTime(22)
    expect(f.callbacks.onViewChange).toHaveBeenLastCalledWith({
      hoveredId: items[1].id,
      tooltip: expect.objectContaining({ text: 'Full second title' }),
    })

    mouse(first, 'mousedown', { detail: 1, clientY: 65 })
    mouse(first, 'click', { detail: 1, clientY: 65 })
    expect(f.callbacks.onSelect).toHaveBeenCalledExactlyOnceWith(items[1])
    f.nav.dispatchEvent(new Event('wheel'))
    expect(f.callbacks.onViewChange.mock.lastCall?.[0].tooltip).toBeUndefined()
    search.focus()
    mouse(f.overlay, 'mouseleave')
    key(search, 'Escape')
    expect(f.store.getSnapshot().expanded).toBe(true)
    first.focus()
    key(first, 'Escape')
    expect(f.store.getSnapshot().expanded).toBe(false)
    cap.remove()
    f.update()
    expect(f.observers.unobserve).toHaveBeenCalledWith(cap)
    f.controller.destroy()
  })

  it('rebinds the scroll root and maintains a manual directory on keyboard or mouse exit', () => {
    const f = fixture({ expandTrigger: 'manual', expanded: true })
    f.rows[0].focus()
    key(f.rows[0], 'Escape')
    mouse(f.overlay, 'mouseleave')
    expect(f.store.getSnapshot().expanded).toBe(true)
    f.update({ ...f.props, scrollContainer: null })
    expect(f.observers.unobserve).toHaveBeenCalledWith(f.content)
    f.controller.destroy()
  })
})

it('handles page scrolling, reduced motion and scroll interruptions across a controlled value change', () => {
  const f = fixture({ activeId: 'first' })
  const pageScroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: true })),
  )
  const frame = f.overlay.parentElement!.parentElement!
  const { scrollContainer: _, ...props } = f.props
  f.update({ ...props, scrollContainer: null, activeOffset: 0 })
  f.rows[1].click()
  expect(pageScroll).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
  f.update({ ...props, scrollContainer: null, activeId: items[1].id })
  f.update({ ...props, scrollContainer: null, activeId: undefined })
  key(frame, 'ArrowDown', { ctrlKey: true })
  const prevented = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
  prevented.preventDefault()
  frame.dispatchEvent(prevented)
  key(frame, 'a')
  key(frame, 'PageDown')
  f.targets.forEach((target) => target.remove())
  window.dispatchEvent(new Event('scroll'))
  vi.advanceTimersByTime(16)
  expect(f.store.getSnapshot().activeId).toBe('first')
  f.controller.destroy()
})

it('handles pointer retargeting, nontruncated labels and dynamic row removal during a transition', () => {
  const f = fixture({ hoverExpandDelay: 0 })
  const [first, second, third] = f.rows
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => first })
  mouse(f.overlay, 'mouseenter', { clientY: 36 })
  f.update()
  expect(f.store.getSnapshot().expanded).toBe(true)
  f.nav.dispatchEvent(new Event('scroll'))
  mouse(third, 'mousemove', { clientY: 100 })
  mouse(third, 'mouseover')
  mouse(third, 'mouseover')
  mouse(third, 'mouseout', { relatedTarget: second })
  vi.advanceTimersByTime(300)
  expect(f.callbacks.onViewChange.mock.lastCall?.[0].tooltip?.text).toBe('Full second title')
  const transition = new Event('transitionend', { bubbles: true })
  Object.defineProperty(transition, 'propertyName', { value: 'max-width' })
  second.dispatchEvent(transition)
  first.focus()
  key(first, 'Home')
  key(first, 'ArrowDown')
  second.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  expect(f.store.getSnapshot().expanded).toBe(false)
  second.remove()
  f.update({ ...f.props, targetFeedbackClass: 'changed', expandTrigger: 'manual' })
  vi.runOnlyPendingTimers()
  f.controller.destroy()
})

it('defers scroll spy during a pending scroll and recovers when the selected element disappears', () => {
  const f = fixture()
  const originalFirstTarget = f.targets[0]
  f.content.prepend(f.targets[1])
  vi.advanceTimersByTime(18)
  f.scrollTo.mockImplementation(() => {})
  f.rows[1].click()
  vi.advanceTimersByTime(20)
  expect(f.store.getSnapshot().activeId).toBe(items[1].id)
  f.targets[1].remove()
  vi.advanceTimersByTime(2001)
  f.content.dispatchEvent(new Event('scroll'))
  vi.advanceTimersByTime(20)
  expect(f.store.getSnapshot().activeId).toBe('first')
  originalFirstTarget.remove()
  f.resize()
  vi.advanceTimersByTime(20)
  f.controller.destroy()
})

it('finishes instant navigation before a second scroll in the same frame', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const f = fixture()
  f.rows[1].click()
  f.content.scrollTop = 0
  vi.advanceTimersByTime(20)
  expect(f.store.getSnapshot().activeId).toBe('first')
  expect(f.scrollTo).toHaveBeenCalledWith({ top: 160, behavior: 'instant' })
  f.controller.destroy()
})

it.each(['timeout', 'scrollend', 'keyboard', 'destroy'])('recovers an interrupted smooth scroll on %s', (reason) => {
  const f = fixture()
  f.scrollTo.mockImplementation(() => {})
  f.rows[1].click()
  key(document.body, 'PageDown', { ctrlKey: true })
  vi.advanceTimersByTime(30)
  expect(f.store.getSnapshot().activeId).toBe(items[1].id)
  if (reason === 'destroy') {
    f.controller.destroy()
    expect(vi.getTimerCount()).toBe(0)
    return
  }
  if (reason === 'keyboard') {
    key(document.body, 'PageDown')
    f.content.dispatchEvent(new Event('scroll'))
  }
  if (reason === 'scrollend') f.content.dispatchEvent(new Event('scrollend'))
  vi.advanceTimersByTime(reason === 'timeout' ? 2020 : 30)
  expect(f.store.getSnapshot().activeId).toBe('first')
  f.controller.destroy()
})

it('uses the owning button and measures after the host callback', () => {
  const f = fixture()
  const child = document.createElement('span')
  child.dataset.itemId = 'first'
  f.rows[1].append(child)
  Object.defineProperty(f.content, 'clientTop', { value: 3 })
  f.store.syncConfig({
    ...f.props,
    onActiveIdChange: () => vi.mocked(f.targets[1].getBoundingClientRect).mockReturnValue(rect(130, 160)),
  })
  child.click()
  expect(f.callbacks.onSelect).toHaveBeenCalledExactlyOnceWith(items[1])
  expect(f.scrollTo).toHaveBeenCalledWith({ top: 127, behavior: 'smooth' })
  f.controller.destroy()
})

it('scans once in document order and skips unrelated scrolling', () => {
  const f = fixture({ items: [...items].reverse() })
  f.content.append(f.targets[0].cloneNode())
  const query = vi.spyOn(f.content, 'querySelectorAll')
  vi.advanceTimersByTime(20)
  expect(query).toHaveBeenCalledTimes(1)
  expect(f.store.getSnapshot().activeId).toBe('first')
  const sibling = document.createElement('div')
  document.body.append(sibling)
  sibling.dispatchEvent(new Event('scroll'))
  f.nav.dispatchEvent(new Event('scroll'))
  vi.advanceTimersByTime(20)
  expect(query).toHaveBeenCalledTimes(1)
  f.content.parentElement!.dispatchEvent(new Event('scroll'))
  vi.advanceTimersByTime(20)
  expect(query).toHaveBeenCalledTimes(2)
  f.controller.destroy()
})

it('avoids duplicate expansion and preserves modified shortcuts', () => {
  const f = fixture()
  const change = vi.fn()
  f.store.syncConfig({ ...f.props, onExpandedChange: change })
  mouse(f.overlay, 'mouseenter')
  mouse(f.overlay, 'mouseleave')
  expect(change).not.toHaveBeenCalled()
  f.rows[0].focus()
  expect(key(f.rows[0], 'End', { metaKey: true })).toBe(true)
  key(f.rows[0], 'ArrowDown')
  expect(change).toHaveBeenCalledExactlyOnceWith(true)
  f.controller.destroy()
})

it('can expand without a hit-test API and keeps an editable shadow-root focus', () => {
  const f = fixture({ hoverExpandDelay: 0 })
  const frame = f.overlay.parentElement!.parentElement!
  const wrapper = document.createElement('div')
  document.body.append(wrapper)
  wrapper.attachShadow({ mode: 'open' }).append(frame)
  const input = document.createElement('input')
  f.overlay.prepend(input)
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: undefined })
  mouse(f.overlay, 'mouseenter', { clientY: 36 })
  expect(f.store.getSnapshot().expanded).toBe(true)
  input.focus()
  mouse(f.overlay, 'mouseleave')
  expect(f.store.getSnapshot().expanded).toBe(true)
  f.controller.destroy()
})

it('rechecks the retained row when focus switches to manual mode', () => {
  const f = fixture({ hoverExpandDelay: 0 })
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => f.rows[0] })
  mouse(f.overlay, 'mouseenter', { clientY: 36 })
  f.rows[0].addEventListener('focus', () => f.update({ ...f.props, expandTrigger: 'manual' }))
  mouse(f.rows[1], 'click', { detail: 1, clientY: 36 })
  expect(f.callbacks.onSelect).not.toHaveBeenCalled()
  f.controller.destroy()
})

it('measures the new side while a tooltip is open', () => {
  const f = fixture({ expandTrigger: 'manual', expanded: true, placement: 'right', tooltipDelay: 0 })
  mouse(f.rows[1], 'mouseover')
  vi.advanceTimersByTime(20)
  const space = () => f.overlay.parentElement!.style.getPropertyValue('--tr-anchor-tooltip-space')
  expect(space()).toBe('0px')
  f.overlay.parentElement!.classList.add('is-left')
  f.update({ ...f.props, placement: 'left' })
  expect(space()).toBe(`${window.innerWidth - 240}px`)
  f.controller.destroy()
})

it('tracks targets moving inside a nested scrollport', () => {
  const f = fixture({ activeOffset: 0 })
  const inner = document.createElement('div')
  f.content.append(inner)
  inner.append(...f.targets)
  vi.advanceTimersByTime(20)
  expect(f.store.getSnapshot().activeId).toBe('first')
  vi.mocked(f.targets[0].getBoundingClientRect).mockReturnValue(rect(-160, 160))
  vi.mocked(f.targets[1].getBoundingClientRect).mockReturnValue(rect(0, 160))
  inner.dispatchEvent(new Event('scroll'))
  vi.advanceTimersByTime(20)
  expect(f.store.getSnapshot().activeId).toBe(items[1].id)
  f.controller.destroy()
})
