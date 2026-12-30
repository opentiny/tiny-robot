// @vitest-environment node
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Layout } from '../src/layout'

it('renders the Layout adapter in a no-DOM SSR environment', () => {
  const html = renderToString(<Layout mode="normal" header={<h1>Header</h1>} main={<p>Main</p>} />)
  expect(html).toContain('data-tr-layout-mode="normal"')
  expect(html).toContain('Header')
})
