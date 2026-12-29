import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StrictMode, useEffect, useRef, useState } from 'react'
import { Layout, LayoutAsideToggle, LayoutProxyScrollbar } from '../src/layout'

afterEach(cleanup)

describe('Layout React adapter', () => {
  const pointerEvent = (
    type: string,
    init: { pointerId: number; clientX: number; clientY: number; button?: number },
  ) => {
    const event = new Event(type, { bubbles: true })
    Object.defineProperties(event, {
      pointerId: { value: init.pointerId },
      clientX: { value: init.clientX },
      clientY: { value: init.clientY },
      button: { value: init.button ?? 0 },
    })
    return event
  }

  it('keeps controlled sidebar state when the host rejects a request', () => {
    const onOpenChange = vi.fn()
    render(
      <StrictMode>
        <Layout
          mode="normal"
          leftAside={{ open: false }}
          rightAside={{ defaultOpen: true }}
          leftAsideContent={<div data-testid="left-content">Left</div>}
          rightAsideContent={<div data-testid="right-content">Right</div>}
          header={<LayoutAsideToggle side="left" />}
          main={<div>Main</div>}
          onAsideOpenChange={onOpenChange}
        />
      </StrictMode>,
    )
    const trigger = screen.getByRole('button', { name: 'Expand navigation' })
    fireEvent.click(trigger)
    expect(onOpenChange).toHaveBeenCalledWith({ side: 'left', open: true })
    expect(screen.getByRole('button', { name: 'Expand navigation' })).toBeTruthy()
    expect(screen.getByTestId('left-content').closest('aside')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('updates uncontrolled sidebar state and exposes contextual toggle state', () => {
    render(
      <Layout
        mode="normal"
        leftAside={{ defaultOpen: false }}
        leftAsideContent={<div data-testid="left-content">Left</div>}
        header={<LayoutAsideToggle side="left">{(open) => <span>{open ? 'open' : 'closed'}</span>}</LayoutAsideToggle>}
        main={<div>Main</div>}
      />,
    )
    const trigger = screen.getByRole('button', { name: 'closed' })
    expect(screen.getByText('closed')).toBeTruthy()
    fireEvent.click(trigger)
    expect(screen.getByRole('button', { name: 'open' })).toBeTruthy()
    expect(screen.getByText('open')).toBeTruthy()
    expect(screen.getByTestId('left-content').closest('aside')?.getAttribute('aria-hidden')).toBeNull()
  })

  it('forwards native toggle clicks before applying the layout action', () => {
    const onClick = vi.fn()
    render(
      <Layout
        mode="normal"
        leftAside={{ defaultOpen: false }}
        leftAsideContent={<div>Left</div>}
        header={<LayoutAsideToggle side="left" onClick={onClick} />}
        main={<div>Main</div>}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Expand navigation' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Collapse navigation' })).toBeTruthy()
  })

  it('keeps floating state within viewport bounds and emits progress', () => {
    const events: unknown[] = []
    render(
      <Layout
        mode="floating"
        defaultFloatingState={{ placement: 'top-left', offsetX: 20, offsetY: 20, width: 420, height: 340 }}
        floatingOptions={{ draggable: true, resizable: true, minWidth: 320, minHeight: 240 }}
        onFloatingDrag={(detail) => events.push(detail)}
        main={<div>Main</div>}
      />,
    )
    const drag = document.querySelector('[data-tr-layout-drag-handle]') as HTMLElement
    expect(drag).toBeTruthy()
    fireEvent(drag, pointerEvent('pointerdown', { pointerId: 1, clientX: 20, clientY: 20 }))
    fireEvent(drag, pointerEvent('pointermove', { pointerId: 1, clientX: 1000, clientY: 1000 }))
    fireEvent(drag, pointerEvent('pointerup', { pointerId: 1, clientX: 1000, clientY: 1000 }))
    expect(events.length).toBeGreaterThan(0)
    const end = events.at(-1) as { offsetX?: number; offsetY?: number; width?: number; height?: number }
    expect(Number.isFinite(end.offsetX)).toBe(true)
    expect(Number.isFinite(end.offsetY)).toBe(true)
    expect(end.width).toBeLessThanOrEqual(window.innerWidth)
    expect(end.height).toBeLessThanOrEqual(window.innerHeight)
  })

  it('cleans proxy scrollbar target class when the target changes and unmounts', () => {
    function Host() {
      const [target, setTarget] = useState<HTMLDivElement | null>(null)
      const aRef = useRef<HTMLDivElement>(null)
      useEffect(() => setTarget(aRef.current), [])
      return (
        <>
          <button onClick={() => setTarget(document.querySelector('[data-testid="b"]') as HTMLDivElement)}>
            switch
          </button>
          <div data-testid="a" ref={aRef} />
          <div data-testid="b" />
          <LayoutProxyScrollbar scrollTarget={target ?? aRef.current} />
        </>
      )
    }
    render(<Host />)
    const a = screen.getByTestId('a')
    expect(a.classList.contains('tr-layout-proxy-scrollbar-target')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'switch' }))
    expect(a.classList.contains('tr-layout-proxy-scrollbar-target')).toBe(false)
  })

  it('keeps target markers isolated between multiple proxy scrollbar instances', () => {
    function Host() {
      const [showA, setShowA] = useState(true)
      const [a, setA] = useState<HTMLDivElement | null>(null)
      const [b, setB] = useState<HTMLDivElement | null>(null)
      return (
        <>
          <button onClick={() => setShowA(false)}>remove A</button>
          <div data-testid="a" ref={setA} />
          <div data-testid="b" ref={setB} />
          {showA && <LayoutProxyScrollbar scrollTarget={a} />}
          <LayoutProxyScrollbar scrollTarget={b} />
        </>
      )
    }
    render(<Host />)
    const a = screen.getByTestId('a')
    const b = screen.getByTestId('b')
    expect(a.classList.contains('tr-layout-proxy-scrollbar-target')).toBe(true)
    expect(b.classList.contains('tr-layout-proxy-scrollbar-target')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'remove A' }))
    expect(b.classList.contains('tr-layout-proxy-scrollbar-target')).toBe(true)
  })

  it('keeps a shared target marker until the last proxy unmounts', () => {
    function Host() {
      const [count, setCount] = useState(2)
      const [target, setTarget] = useState<HTMLDivElement | null>(null)
      return (
        <>
          <button onClick={() => setCount((value) => value - 1)}>remove proxy</button>
          <div data-testid="shared" ref={setTarget} />
          {count > 0 && <LayoutProxyScrollbar scrollTarget={target} />}
          {count > 1 && <LayoutProxyScrollbar scrollTarget={target} />}
        </>
      )
    }
    render(<Host />)
    const target = screen.getByTestId('shared')
    expect(target.classList.contains('tr-layout-proxy-scrollbar-target')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'remove proxy' }))
    expect(target.classList.contains('tr-layout-proxy-scrollbar-target')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'remove proxy' }))
    expect(target.classList.contains('tr-layout-proxy-scrollbar-target')).toBe(false)
  })
})
