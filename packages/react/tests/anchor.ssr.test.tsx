// @vitest-environment node
import { renderToString } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { Anchor } from '@opentiny/tiny-robot-react/anchor'

it('renders the directory in Node with no DOM and no layout-effect warnings', () => {
  expect(typeof window).toBe('undefined')
  const error = vi.spyOn(console, 'error')
  try {
    const html = renderToString(
      <Anchor items={[{ id: 'intro', label: 'Introduction' }]} activeId="intro" expandTrigger="manual" expanded />,
    )
    expect(html).toContain('aria-label="Content navigation"')
    expect(html).toContain('aria-current="location"')
    expect(html).toContain('Introduction')
    expect(error).not.toHaveBeenCalled()
  } finally {
    error.mockRestore()
  }
})
