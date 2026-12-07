import React, { useState } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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
})
