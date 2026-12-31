// @vitest-environment node
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { BubbleList, BubbleProvider, BubbleRenderers } from '../src'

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
