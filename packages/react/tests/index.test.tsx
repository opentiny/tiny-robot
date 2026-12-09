import React, { useState } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { isFocusInsideElement } from '@opentiny/tiny-robot-core/dom'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'
import { useIsomorphicLayoutEffect } from '../src'

function Probe() {
  const [ready, setReady] = useState(false)
  useIsomorphicLayoutEffect(() => {
    setReady(true)
  }, [])
  return <div data-testid="probe">{ready ? 'ready' : 'pending'}</div>
}

describe('@opentiny/tiny-robot-react infrastructure', () => {
  it('runs useIsomorphicLayoutEffect in StrictMode', () => {
    render(
      <React.StrictMode>
        <Probe />
      </React.StrictMode>,
    )
    expect(screen.getByTestId('probe').textContent).toBe('ready')
  })

  it('ignores runtime children passed to generated React SVG icons without throwing', () => {
    const UnsafeIcon = IconDeepseek as React.ComponentType<Record<string, unknown>>
    render(<UnsafeIcon data-testid="icon" children={<title>Ignored</title>} />)
    expect(screen.getByTestId('icon').tagName.toLowerCase()).toBe('svg')
  })

  it('detects focus inside an open ShadowRoot hosted within a panel using real DOM containment', () => {
    const panel = document.createElement('div')
    const host = document.createElement('div')
    const shadowRoot = host.attachShadow({ mode: 'open' })
    const innerWrapper = document.createElement('div')
    const input = document.createElement('input')
    innerWrapper.appendChild(input)
    shadowRoot.appendChild(innerWrapper)
    panel.appendChild(host)
    document.body.appendChild(panel)

    try {
      input.focus()
      // Native DOM `contains` does NOT cross shadow boundaries:
      expect(panel.contains(input)).toBe(false)
      expect(panel.contains(host)).toBe(true)
      // `isFocusInsideElement` checks containment before descending each ShadowRoot:
      expect(isFocusInsideElement(panel, document)).toBe(true)
      expect(isFocusInsideElement(innerWrapper, document)).toBe(true)
    } finally {
      panel.remove()
    }
  })
})
