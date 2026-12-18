// @vitest-environment node
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { TrModelSelector, type ReactModelSelectorOption } from '../src'

const MODELS: readonly ReactModelSelectorOption[] = [
  { id: 'alpha', label: 'Alpha model', icon: IconDeepseek },
  { id: 'beta', label: 'Beta model' },
]

describe('TrModelSelector SSR (No-DOM Node)', () => {
  it('renders safely via renderToString without DOM globals or React SSR warnings', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const html = renderToString(<TrModelSelector models={MODELS} defaultValue="alpha" placeholder="Choose model" />)
      expect(errorSpy).not.toHaveBeenCalled()
      expect(html).toContain('Alpha model')
      expect(html).toContain('aria-haspopup="listbox"')
      expect(html).toContain('aria-expanded="false"')
    } finally {
      errorSpy.mockRestore()
    }
  })
})
