import { forwardRef, StrictMode, useCallback, useLayoutEffect, useRef, useState, type RefCallback } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { DragOverlay, useDropzone, type DropzoneBinding } from '../src'

function Zone({ binding, replace }: { binding: DropzoneBinding; replace?: boolean }) {
  const ref = useDropzone(binding)
  return replace ? <section ref={ref} data-testid="zone" /> : <div ref={ref} data-testid="zone" />
}

it('uses the latest callback and settles replaced and removed targets once in StrictMode', () => {
  const first = vi.fn()
  const latest = vi.fn()
  const other = vi.fn()
  const callbacks = { onDrop: vi.fn(), onError: vi.fn() }
  const view = (onDraggingChange: DropzoneBinding['onDraggingChange'], replace = false) => (
    <StrictMode>
      <Zone binding={{ ...callbacks, onDraggingChange }} replace={replace} />
      <Zone binding={{ ...callbacks, onDraggingChange: other }} />
    </StrictMode>
  )
  const { rerender, unmount } = render(view(first))
  const [original, sibling] = screen.getAllByTestId('zone')
  fireEvent.dragEnter(original)
  fireEvent.dragEnter(sibling)
  rerender(view(latest, true))
  const replacement = screen.getAllByTestId('zone')[0]
  fireEvent.dragEnter(original)
  fireEvent.dragEnter(replacement)
  unmount()
  fireEvent.dragEnter(replacement)
  expect(first.mock.calls).toEqual([[true, original]])
  expect(latest.mock.calls).toEqual([
    [false, null],
    [true, replacement],
    [false, null],
  ])
  expect(other.mock.calls).toEqual([
    [true, sibling],
    [false, null],
  ])
})

it('preserves an active drag when only callbacks change', () => {
  const first = vi.fn()
  const latest = vi.fn()
  const binding = { onDrop: vi.fn(), onError: vi.fn(), onDraggingChange: first }
  const { rerender, unmount } = render(
    <StrictMode>
      <Zone binding={binding} />
    </StrictMode>,
  )
  const target = screen.getByTestId('zone')
  fireEvent.dragEnter(target)
  rerender(
    <StrictMode>
      <Zone binding={{ ...binding, onDraggingChange: latest }} />
    </StrictMode>,
  )
  expect(latest).not.toHaveBeenCalled()
  fireEvent.dragLeave(target)
  unmount()
  expect(first.mock.calls).toEqual([[true, target]])
  expect(latest.mock.calls).toEqual([[false, null]])
})

it('settles a target removed by a child without rerendering the hook owner', async () => {
  const onDraggingChange = vi.fn()
  function Child({ dropzone }: { dropzone: RefCallback<HTMLDivElement> }) {
    const [visible, setVisible] = useState(true)
    return (
      <>
        <button onClick={() => setVisible(false)}>Remove target</button>
        {visible && <div ref={dropzone} data-testid="zone" />}
      </>
    )
  }
  function Host() {
    const dropzone = useDropzone<HTMLDivElement>({ onDrop: vi.fn(), onError: vi.fn(), onDraggingChange })
    return <Child dropzone={dropzone} />
  }
  const { unmount } = render(<Host />)
  const target = screen.getByTestId('zone')
  fireEvent.dragEnter(target)
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Remove target' }))
  })
  expect(onDraggingChange.mock.calls).toEqual([
    [true, target],
    [false, null],
  ])
  fireEvent.dragEnter(target)
  unmount()
  expect(onDraggingChange).toHaveBeenCalledTimes(2)
})

it.each([false, true])('uses disabled=%s on a replaced target before child layout effects', (disabled) => {
  const onDrop = vi.fn()
  const onError = vi.fn()
  const onDraggingChange = vi.fn()
  const Child = forwardRef<HTMLDivElement, { replace: boolean }>(({ replace }, ref) => {
    const element = useRef<HTMLDivElement | null>(null)
    const attach = useCallback(
      (target: HTMLDivElement | null) => {
        element.current = target
        if (typeof ref === 'function') ref(target)
        else if (ref) ref.current = target
      },
      [ref],
    )
    useLayoutEffect(() => {
      if (replace && element.current) {
        fireEvent.drop(element.current, { dataTransfer: { files: [new File(['text'], 'valid.txt')] } })
      }
    }, [replace])
    return <div key={String(replace)} ref={attach} />
  })
  function Host({ replace }: { replace: boolean }) {
    const ref = useDropzone<HTMLDivElement>({
      disabled: replace ? disabled : !disabled,
      accept: replace ? '.txt' : '.png',
      onDrop,
      onError,
      onDraggingChange,
    })
    return <Child ref={ref} replace={replace} />
  }
  const { rerender, unmount } = render(
    <StrictMode>
      <Host replace={false} />
    </StrictMode>,
  )
  rerender(
    <StrictMode>
      <Host replace />
    </StrictMode>,
  )
  expect(onDrop).toHaveBeenCalledTimes(disabled ? 0 : 1)
  expect(onError).not.toHaveBeenCalled()
  unmount()
})

it('switches measurement targets and renders contextual content', () => {
  const a = document.createElement('div')
  const b = document.createElement('div')
  document.body.append(a, b)
  const measure = vi.spyOn(a, 'getBoundingClientRect')
  vi.spyOn(b, 'getBoundingClientRect').mockReturnValue(new DOMRect(6, 8, 10, 12))
  const { rerender, unmount } = render(
    <StrictMode>
      <DragOverlay isDragging dragTarget={a} />
    </StrictMode>,
  )
  try {
    expect(screen.getByRole('img', { name: '上传文件' }).getAttribute('viewBox')).toBe('0 0 80 80')
    rerender(
      <StrictMode>
        <DragOverlay
          isDragging
          dragTarget={b}
          renderOverlay={({ isDragging }) => String(isDragging)}
          data-testid="overlay"
        />
      </StrictMode>,
    )
    measure.mockClear()
    fireEvent.scroll(document)
    expect(measure).not.toHaveBeenCalled()
    const overlay = screen.getByTestId('overlay')
    expect(overlay.textContent).toBe('true')
    expect(overlay.style.width).toBe('10px')
    expect(overlay.style.left).toBe('6px')
  } finally {
    unmount()
    a.remove()
    b.remove()
  }
})
