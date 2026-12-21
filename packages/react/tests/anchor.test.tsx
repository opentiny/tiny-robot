import { StrictMode, startTransition } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Anchor, type AnchorProps } from '../src/anchor'

const items = [
  { id: 'one', label: 'First section' },
  { id: 'two', label: 'Second section' },
]
const options = { placeholder: 'Directory search' }
const strict = (props: AnchorProps) => (
  <StrictMode>
    <Anchor {...props} />
  </StrictMode>
)

afterEach(cleanup)

it('commits controlled inputs, rejects changes and preserves the original item with Strict Mode replay', async () => {
  const onSearchQueryChange = vi.fn()
  const onSelect = vi.fn()
  const props: AnchorProps = {
    items,
    expandTrigger: 'manual',
    expanded: true,
    activeId: 'one',
    searchQuery: 'first',
    searchOptions: options,
    onSearchQueryChange,
    onSelect,
    renderItem: ({ item, active }) => <span data-testid={item.id}>{active ? 'Current' : 'Available'}</span>,
  }
  const { rerender, unmount } = render(strict(props))
  const search = screen.getByRole('searchbox', { name: 'Directory search' }) as HTMLInputElement
  fireEvent.change(search, { target: { value: 'second' } })
  expect(onSearchQueryChange).toHaveBeenCalledExactlyOnceWith('second')
  expect(search.value).toBe('first')
  expect(screen.queryByRole('button', { name: 'Second section' })).toBeNull()

  startTransition(() => rerender(strict({ ...props, searchQuery: 'second', activeId: 'two' })))
  const second = await screen.findByRole('button', { name: 'Second section' })
  expect(second.getAttribute('aria-current')).toBe('location')
  expect(screen.getByTestId('two').textContent).toBe('Current')
  fireEvent.click(second)
  expect(onSelect).toHaveBeenCalledOnce()
  expect(onSelect.mock.calls[0][0]).toBe(items[1])
  unmount()
  fireEvent.click(second)
  expect(onSelect).toHaveBeenCalledOnce()
})

it('handles a local query and passes the current query and command to the renderer', async () => {
  render(
    strict({
      items,
      expandTrigger: 'manual',
      expanded: true,
      searchOptions: options,
      renderSearch: ({ searchQuery, setSearchQuery, searchOptions }) => (
        <input
          aria-label={searchOptions.placeholder}
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.currentTarget.value)}
        />
      ),
      empty: 'Filtered directory is empty',
    }),
  )
  const search = screen.getByRole('textbox', { name: 'Directory search' })
  fireEvent.change(search, { target: { value: 'second' } })
  await waitFor(() => expect(screen.getAllByRole('button')).toHaveLength(1))
  expect(screen.getByRole('button', { name: 'Second section' })).toBeDefined()
  fireEvent.change(search, { target: { value: 'nothing' } })
  expect(screen.getByText('Filtered directory is empty')).toBeDefined()
})

it('opens on hover even when the environment has no elementFromPoint', () => {
  render(strict({ items, hoverExpandDelay: 0, searchOptions: options }))
  const overlay = screen.getByTestId('anchor-overlay')
  const row = screen.getByRole('button', { name: 'First section' })
  vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 32))
  fireEvent.mouseEnter(overlay, { clientY: 10 })
  expect(screen.getByRole('searchbox')).toBeDefined()
})
