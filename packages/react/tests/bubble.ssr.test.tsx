// @vitest-environment node
import { PassThrough } from 'node:stream'
import { text } from 'node:stream/consumers'
import { Component, forwardRef, memo, StrictMode, Suspense, type ReactElement } from 'react'
import { renderToPipeableStream, renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import {
  Bubble,
  BubbleList,
  BubbleProvider,
  BubbleRenderers,
  type BubbleBoxProps,
  type BubbleContentProps,
} from '../src'

async function streamHTML(view: ReactElement, report?: (error: unknown) => void) {
  const dest = new PassThrough()
  const stream = renderToPipeableStream(view, {
    onError(error) {
      if (report) return void report(error)
      dest.destroy(error instanceof Error ? error : new Error(String(error)))
    },
    onAllReady() {
      stream.pipe(dest)
    },
  })
  return text(dest)
}

it('renders the basic transcript without a browser or tool results', () => {
  const html = renderToString(
    <StrictMode>
      <BubbleProvider errorRenderer={BubbleRenderers.Error}>
        <BubbleList
          messages={[
            { content: 'Welcome', state: { error: 0 } },
            { role: 'tool', content: 'private' },
            { loading: true },
          ]}
        />
      </BubbleProvider>
    </StrictMode>,
  )
  expect(html).toContain('Welcome')
  expect(html).toContain('role="alert"')
  expect(html).toContain('data-type="loading"')
  expect(html).not.toContain('private')
})

it.each([false, true])(
  'selects the lowest loading index after a suspended Box (custom first part: %s)',
  async (custom) => {
    let ready = false
    function Box({ contentIndex, children }: BubbleBoxProps) {
      if (contentIndex === 0 && !ready) {
        throw Promise.resolve().then(() => {
          ready = true
        })
      }
      return (
        <section>
          <BubbleProvider
            contentRendererMatches={
              custom && contentIndex === 0
                ? [{ priority: -2, find: () => true, renderer: () => <span>Lead</span> }]
                : []
            }
          >
            {children}
          </BubbleProvider>
        </section>
      )
    }
    const html = await streamHTML(
      <StrictMode>
        <Bubble
          fallbackBoxRenderer={Box}
          message={{ loading: true, content: [{ type: 'text' }, { type: 'text' }] }}
          contentRenderMode="split"
          renderContentFooter={({ contentIndex }) => <small>{contentIndex}</small>}
        />
      </StrictMode>,
    )
    expect(html.match(/data-type="loading"/g)).toHaveLength(1)
    const parts = html.split('<section>').slice(1)
    expect(parts[custom ? 1 : 0]).toContain('data-type="loading"')
    expect(parts.map((part) => part.match(/<small>(\d)<\/small>/)?.[1])).toEqual(['0', '1'])
  },
)

it.each(['direct', 'wrapped', 'omitted'])('waits for suspended descendants of a custom Box (%s)', async (mode) => {
  const forward = mode !== 'omitted'
  function Wrapper({ children }: Pick<BubbleBoxProps, 'children'>) {
    return <div>{children}</div>
  }
  let ready = false
  function DelayedBody({ children }: Pick<BubbleBoxProps, 'children'>) {
    if (!ready)
      throw Promise.resolve().then(() => {
        ready = true
      })
    return forward ? children : null
  }
  function Box({ contentIndex, children }: BubbleBoxProps) {
    const delayed = <DelayedBody>{children}</DelayedBody>
    return (
      <section>
        {contentIndex === 0 ? (
          <Suspense fallback="Waiting">{mode === 'wrapped' ? <Wrapper>{delayed}</Wrapper> : delayed}</Suspense>
        ) : (
          children
        )}
      </section>
    )
  }
  const html = await streamHTML(
    <Bubble
      fallbackBoxRenderer={Box}
      message={{ loading: true, content: [{ type: 'text' }, { type: 'text' }] }}
      contentRenderMode="split"
      renderContentFooter={({ contentIndex }) => <small>{contentIndex}</small>}
    />,
  )
  expect(html.match(/data-type="loading"/g)).toHaveLength(1)
  const parts = html.split('<section>').slice(1)
  expect(parts[forward ? 0 : 1]).toContain('data-type="loading"')
  expect(html).toContain('<small>1</small>')
  if (forward) expect(html).toContain('<small>0</small>')
})

it.each(['sync', 'stream', 'retry'])('skips a Box without children during %s rendering', async (mode) => {
  let ready = mode !== 'retry'
  function Box({ contentIndex, children }: BubbleBoxProps) {
    if (contentIndex === 0) {
      if (!ready)
        throw Promise.resolve().then(() => {
          ready = true
        })
      return <span>Omitted</span>
    }
    return <section>{children}</section>
  }
  const render = mode === 'sync' ? renderToString : streamHTML
  const html = await render(
    <Bubble
      fallbackBoxRenderer={Box}
      message={{ loading: true, content: [{ type: 'text' }, { type: 'text' }, { type: 'text' }] }}
      contentRenderMode="split"
      renderContentFooter={({ contentIndex }) => <small>{contentIndex}</small>}
    />,
  )
  expect(html.match(/data-type="loading"/g)).toHaveLength(1)
  expect(html).toMatch(/Omitted.*data-type="loading".*<small>1<\/small>.*<small>2<\/small>/s)
})

it('renders the first loading part after a custom leading part on the server', () => {
  const html = renderToString(
    <BubbleProvider
      contentRendererMatches={[
        { priority: -2, find: (_, __, index) => index === 0, renderer: () => <span>Lead</span> },
      ]}
    >
      <BubbleList
        messages={[{ loading: true, content: [{ type: 'lead' }, { type: 'text' }, { type: 'text' }] }]}
        contentRenderMode="split"
        renderContentFooter={({ contentIndex }) => <small>{contentIndex}</small>}
      />
    </BubbleProvider>,
  )
  expect(html.match(/data-type="loading"/g)).toHaveLength(1)
  expect(html).toMatch(/Lead.*<small>0<\/small>.*data-type="loading".*<small>1<\/small>/s)
})

it.each(['sync', 'suspended', 'nested', 'memo', 'forwardRef', 'class', 'wrapped', 'derived'] as const)(
  'selects a recursive Loading at the original index (%s)',
  async (mode) => {
    let ready = mode === 'sync'
    function Lead({ renderContent }: BubbleContentProps) {
      if (!ready)
        throw Promise.resolve().then(() => {
          ready = true
        })
      return renderContent({ loading: true })
    }
    class ClassLead extends Component<BubbleContentProps> {
      state = {}
      static getDerivedStateFromProps() {
        if (mode === 'derived' && !ready)
          throw Promise.resolve().then(() => {
            ready = true
          })
        return null
      }
      render() {
        return Lead(this.props)
      }
    }
    const ForwardLead = forwardRef<unknown, BubbleContentProps>((props, _ref) => Lead(props))
    const renderers = {
      sync: Lead,
      suspended: Lead,
      nested: Lead,
      memo: memo(Lead),
      forwardRef: ForwardLead,
      wrapped: memo(ForwardLead),
      class: ClassLead,
      derived: ClassLead,
    }
    const render = ready ? renderToString : streamHTML
    const html = await render(
      <StrictMode>
        <BubbleProvider
          contentRendererMatches={[
            {
              priority: -2,
              find: (_, part) => part.type === 'wrapper',
              renderer: ({ renderContent }) => (
                <section>{renderContent({ loading: true, content: [{ type: 'nested' }] })}</section>
              ),
            },
            {
              priority: -2,
              find: (_, part) => part.type === 'nested',
              renderer: renderers[mode],
            },
          ]}
        >
          <Bubble
            message={{ loading: true, content: [{ type: mode === 'nested' ? 'wrapper' : 'nested' }, { type: 'text' }] }}
            contentRenderMode="split"
            renderContentFooter={({ contentIndex }) => <small>{contentIndex}</small>}
          />
        </BubbleProvider>
      </StrictMode>,
    )
    expect(html.match(/data-type="loading"/g)).toHaveLength(1)
    expect(html).toMatch(/data-type="loading".*<small>0<\/small>.*<small>1<\/small>/s)
  },
)

it.each(['function', 'constructor', 'derived state'])('finishes the stream when an earlier %s fails', async (kind) => {
  const failure = new Error('Lead failed')
  const errors: unknown[] = []
  class FailedLead extends Component<BubbleContentProps> {
    state = {}
    constructor(props: BubbleContentProps) {
      super(props)
      if (kind === 'constructor') throw failure
    }
    static getDerivedStateFromProps(): never {
      throw failure
    }
    render() {
      return null
    }
  }
  function Box({ children }: BubbleBoxProps) {
    return <Suspense fallback={<small>Unavailable</small>}>{children}</Suspense>
  }
  const html = await streamHTML(
    <BubbleProvider
      contentRendererMatches={[
        {
          priority: -2,
          find: (_, __, index) => index === 0,
          renderer:
            kind !== 'function'
              ? FailedLead
              : () => {
                  throw failure
                },
        },
      ]}
    >
      <Bubble
        fallbackBoxRenderer={Box}
        contentRenderMode="split"
        message={{ loading: true, content: [{ type: 'lead' }, { type: 'text' }] }}
      />
    </BubbleProvider>,
    (error) => errors.push(error),
  )
  expect(errors).toEqual([failure])
  expect(html).toContain('<small>Unavailable</small>')
  expect(html.match(/data-type="loading"/g)).toHaveLength(1)
})
