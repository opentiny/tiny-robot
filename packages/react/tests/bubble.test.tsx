import { StrictMode, Suspense, startTransition } from 'react'
import { renderToString } from 'react-dom/server'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  Bubble,
  BubbleList,
  BubbleProvider,
  BubbleRenderers,
  useBubbleStore,
  type BubbleContentProps,
  type BubbleBoxProps,
  type BubbleMessage,
} from '../src/bubble'

afterEach(cleanup)

it('stops pulsing when an image completed before hydration and tracks a new source', () => {
  const image = (url: string) => (
    <StrictMode>
      <BubbleRenderers.Image
        message={{}}
        content={{ type: 'image_url', image_url: url, text: 'Photo' }}
        contentIndex={0}
        attributes={{}}
        store={{}}
        emit={() => {}}
        renderContent={() => null}
      />
    </StrictMode>
  )
  const container = document.body.appendChild(document.createElement('div'))
  container.innerHTML = renderToString(image('cached.jpg'))
  const cached = container.querySelector('img')!
  Object.defineProperty(cached, 'complete', { value: true })
  const { rerender } = render(image('cached.jpg'), { container, hydrate: true })
  expect(screen.getByAltText('Photo')).toBe(cached)
  expect(cached.classList.contains('loading')).toBe(false)
  rerender(image('new.jpg'))
  const next = screen.getByAltText('Photo')
  expect(next.classList.contains('loading')).toBe(true)
  fireEvent.error(next)
  expect(next.classList.contains('loading')).toBe(false)
})

it('keeps drafts and event indexes with committed messages across interrupted list renders', () => {
  const onStateChange = vi.fn()
  const pending = new Promise<never>(() => {})
  function Editor({ message, emit }: BubbleContentProps) {
    if (message.loading) throw pending
    return (
      <input
        aria-label={message.id}
        onChange={(event) => emit({ name: 'state:update', payload: { key: 'draft', value: event.target.value } })}
      />
    )
  }
  const view = (messages: BubbleMessage[]) => (
    <StrictMode>
      <Suspense fallback="waiting">
        <BubbleProvider contentRendererMatches={[{ priority: -2, find: () => true, renderer: Editor }]}>
          <BubbleList messages={messages} onStateChange={onStateChange} />
        </BubbleProvider>
      </Suspense>
    </StrictMode>
  )
  const a = { id: 'a', role: 'user' }
  const b = { id: 'b', renderKey: 'stable' }
  const { rerender } = render(view([a, b]))
  const field = screen.getByLabelText('b') as HTMLInputElement
  fireEvent.change(field, { target: { value: 'draft' } })
  startTransition(() => rerender(view([{ id: 'pending', loading: true }])))
  rerender(view([{ ...b, id: 'server' }, a]))
  expect(screen.getByLabelText('server')).toBe(field)
  expect(field.value).toBe('draft')
  fireEvent.change(field, { target: { value: 'edited' } })
  expect(onStateChange.mock.calls.map(([value]) => value)).toEqual([
    { key: 'draft', value: 'draft', messageIndex: 1, contentIndex: 0 },
    { key: 'draft', value: 'edited', messageIndex: 0, contentIndex: 0 },
  ])
})

it('matches inside a custom box, reuses the outer store and reselects the first mounted Loading', () => {
  function Field({ contentIndex, attributes }: BubbleContentProps) {
    const store = useBubbleStore()
    return (
      <span>
        {String(store.name)}:{contentIndex}:{String(attributes.label)}
      </span>
    )
  }
  function Wrapper({ children }: BubbleBoxProps) {
    return (
      <BubbleProvider
        store={{ name: 'nested' }}
        contentAttributes={{ label: 'base' }}
        contentRendererMatches={[
          {
            find: (_, part) => part.type === 'field',
            priority: -2,
            renderer: Field,
            attributes: { label: 'override' },
          },
        ]}
      >
        {children}
      </BubbleProvider>
    )
  }
  const view = (parts: string[]) => (
    <StrictMode>
      <BubbleProvider store={{ name: 'outer' }} errorRenderer={BubbleRenderers.Error}>
        <Bubble
          fallbackBoxRenderer={Wrapper}
          contentRenderMode="split"
          message={{ loading: true, content: parts.map((type) => ({ type })), state: { error: false } }}
          renderContentFooter={({ contentIndex }) => <small>{contentIndex}</small>}
        />
      </BubbleProvider>
    </StrictMode>
  )
  const { container, rerender } = render(view(['field', 'text', 'text']))
  expect(screen.getByText('outer:0:override')).toBeTruthy()
  const loading = () =>
    Array.from(container.querySelectorAll('[data-type=loading]'), (el) => el.nextElementSibling?.textContent)
  expect(loading()).toEqual(['1'])
  rerender(view(['text', 'field', 'text']))
  expect(loading()).toEqual(['0'])
  expect(screen.getByRole('alert').textContent).toBe('false')
})

it('uses the role fallback during recursive rendering and preserves the original event position', () => {
  const onBubbleEvent = vi.fn()
  const Inner = ({ emit, content }: BubbleContentProps) => (
    <button onClick={() => emit({ name: 'choose', payload: content.text })}>{content.text}</button>
  )
  render(
    <StrictMode>
      <BubbleProvider
        fallbackContentRenderer={BubbleRenderers.Text}
        contentRendererMatches={[
          {
            find: (_, part) => part.type === 'nested',
            renderer: ({ message, renderContent }) =>
              renderContent({
                ...message,
                content: [
                  { type: 'text', text: 'first' },
                  { type: 'text', text: 'inner' },
                ],
              }),
          },
        ]}
      >
        <BubbleList
          messages={[{ content: [{ type: 'text', text: 'start' }, { type: 'nested' }] }]}
          roleConfigs={{ assistant: { fallbackContentRenderer: Inner } }}
          onBubbleEvent={onBubbleEvent}
        />
      </BubbleProvider>
    </StrictMode>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'inner' }))
  expect(onBubbleEvent).toHaveBeenCalledExactlyOnceWith({
    name: 'choose',
    payload: 'inner',
    messageIndex: 0,
    contentIndex: 1,
  })
})

it('uses message-level errors, loading and role slots without crossing provider boundaries', () => {
  const message = {
    loading: true,
    content: [{ type: 'text' }, { type: 'text' }],
    state: { error: { message: 'failed' } },
  }
  function Marker({ attributes }: { attributes: Record<string, unknown> }) {
    return <span>{String(attributes.note)}</span>
  }
  const { container } = render(
    <StrictMode>
      <BubbleProvider
        errorRenderer={BubbleRenderers.Error}
        fallbackContentRenderer={Marker}
        contentAttributes={{ note: 'outer' }}
      >
        <BubbleList
          messages={[message, { ...message, state: { error: null } }]}
          fallbackRole="guest"
          renderPrefix={({ role }) => <span>{role}</span>}
          renderAfter={({ messageIndexes }) => <span>{messageIndexes.join(',')}</span>}
          renderSuffix={({ messages }) => <span>{messages.length} replies</span>}
        />
        <Bubble message={{ content: 'body' }} />
        <BubbleProvider>
          <Bubble message={{ content: 'inner', state: { error: 'hidden' } }} />
        </BubbleProvider>
      </BubbleProvider>
    </StrictMode>,
  )
  expect(container.querySelectorAll('[data-type="loading"]')).toHaveLength(2)
  expect(screen.getByRole('alert').textContent).toBe('failed')
  for (const text of ['guest', '0,1', '2 replies', 'outer', 'inner']) expect(screen.getByText(text)).toBeTruthy()
})

it('uses the mounted Provider for inline errors and the parent for a split message', () => {
  const Inner = () => <span role="alert">inner</span>
  function Box({ children, contentIndex }: BubbleBoxProps) {
    return (
      <BubbleProvider errorRenderer={contentIndex === undefined && !enabled ? null : Inner}>{children}</BubbleProvider>
    )
  }
  let enabled = true
  const view = (mode: 'single' | 'split') => (
    <BubbleProvider errorRenderer={BubbleRenderers.Error}>
      <Bubble
        message={{
          content: [
            { type: 'text', text: 'one' },
            { type: 'text', text: 'two' },
          ],
          state: { error: 'outer' },
        }}
        contentRenderMode={mode}
        fallbackBoxRenderer={Box}
      />
    </BubbleProvider>
  )
  const { rerender } = render(view('single'))
  expect(screen.getByRole('alert').textContent).toBe('inner')
  enabled = false
  rerender(view('single'))
  expect(screen.queryByRole('alert')).toBeNull()
  rerender(view('split'))
  expect(screen.getByRole('alert').textContent).toBe('outer')
})
