import { StrictMode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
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
  rerender(view(latest))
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
