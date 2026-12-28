// @vitest-environment node
import { createElement, StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { Attachments } from '../src'

it('renders URL attachments without File, window or document', () => {
  vi.stubGlobal('File', undefined)
  try {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    const html = renderToString(
      createElement(StrictMode, null, createElement(Attachments, { items: [{ url: '/report.pdf' }] })),
    )
    expect(html).toContain('report.pdf')
    expect(html).toContain('data-file-type="pdf"')
  } finally {
    vi.unstubAllGlobals()
  }
})
