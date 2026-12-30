import React, { useState } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createCloseFocusIntent, isFocusInsideElement, observeFocusInside } from '@opentiny/tiny-robot-core/dom'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'
import { useIsomorphicLayoutEffect } from '../src'
import { isDevEnvironment } from '../src/utils/isDev'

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

  it('tracks focusin/focusout via observeFocusInside across Shadow DOM and blank-area blur', () => {
    const panel = document.createElement('div')
    const btnA = document.createElement('button')
    const btnB = document.createElement('button')
    const outside = document.createElement('button')
    panel.append(btnA, btnB)
    document.body.append(panel, outside)

    const transitions: boolean[] = []
    const stop = observeFocusInside(panel, document, (inside) => transitions.push(inside))
    try {
      expect(transitions).toEqual([false])

      btnA.focus()
      expect(transitions).toEqual([false, true])

      // Move focus within panel -> never flashes false
      btnB.focus()
      expect(transitions).toEqual([false, true, true])

      // Blur to blank canvas (relatedTarget: null) -> immediately reports false
      btnB.blur()
      expect(transitions).toEqual([false, true, true, false])

      // Focus external button -> stays false without duplicate emission
      outside.focus()
      expect(transitions).toEqual([false, true, true, false])
    } finally {
      stop()
      panel.remove()
      outside.remove()
    }
  })

  it('clears stale controlled close intent when focus shifts within a real open ShadowRoot panel', () => {
    const host = document.createElement('div')
    const shadowRoot = host.attachShadow({ mode: 'open' })
    const panel = document.createElement('div')
    const btnA = document.createElement('button')
    const btnB = document.createElement('button')
    panel.append(btnA, btnB)
    shadowRoot.appendChild(panel)
    document.body.appendChild(host)

    const intent = createCloseFocusIntent()
    let focusInside = false
    const transitions: boolean[] = []
    const stop = observeFocusInside(panel, document, (inside) => {
      focusInside = inside
      transitions.push(inside)
      if (inside) {
        intent.clear()
      }
    })

    try {
      btnA.focus()
      expect(focusInside).toBe(true)

      // Controlled close requested with restoreFocus=true, but parent rejects so panel remains open.
      expect(intent.requestClose(true, true, () => true)).toBe(true)
      expect(intent.getPending()).toBe(true)

      // User moves focus to another control inside the same ShadowRoot panel -> stale intent MUST be cleared.
      btnB.focus()
      expect(focusInside).toBe(true)
      expect(intent.getPending()).toBeNull()

      // User blurs to blank canvas -> external controlled close later must NOT steal focus back.
      btnB.blur()
      expect(focusInside).toBe(false)
      expect(intent.consume(focusInside)).toBe(false)
      expect(transitions).toEqual([false, true, true, false])
    } finally {
      stop()
      host.remove()
    }
  })

  it('clears stale controlled close intent when focus shifts within a descendant open ShadowRoot inside panel', () => {
    const panel = document.createElement('div')
    const widgetHost = document.createElement('div')
    const widgetShadow = widgetHost.attachShadow({ mode: 'open' })
    const btnA = document.createElement('button')
    const btnB = document.createElement('button')
    widgetShadow.append(btnA, btnB)
    panel.appendChild(widgetHost)
    document.body.appendChild(panel)

    const intent = createCloseFocusIntent()
    let focusInside = false
    const transitions: boolean[] = []
    const stop = observeFocusInside(panel, document, (inside) => {
      focusInside = inside
      transitions.push(inside)
      if (inside) {
        intent.clear()
      }
    })

    try {
      btnA.focus()
      expect(focusInside).toBe(true)

      // Controlled close requested with restoreFocus=true, but parent rejects so panel stays open.
      expect(intent.requestClose(true, true, () => true)).toBe(true)
      expect(intent.getPending()).toBe(true)

      // Focus moves between two buttons inside the descendant open ShadowRoot -> stale intent MUST be cleared.
      btnB.focus()
      expect(focusInside).toBe(true)
      expect(intent.getPending()).toBeNull()

      // Blurring to blank canvas leaves focus outside, so later external close must NOT steal focus back.
      btnB.blur()
      expect(focusInside).toBe(false)
      expect(intent.consume(focusInside)).toBe(false)
      expect(transitions).toEqual([false, true, true, false])
    } finally {
      stop()
      panel.remove()
    }
  })

  it('evaluates isDevEnvironment accurately across development, production, and process-free environments', () => {
    const globalWithProcess = globalThis as { process?: { env?: { NODE_ENV?: string } } }
    const originalNodeEnv = globalWithProcess.process?.env?.NODE_ENV
    const processDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'process')
    try {
      if (globalWithProcess.process?.env) {
        globalWithProcess.process.env.NODE_ENV = 'development'
      }
      expect(isDevEnvironment()).toBe(true)

      if (globalWithProcess.process?.env) {
        globalWithProcess.process.env.NODE_ENV = 'production'
      }
      expect(isDevEnvironment()).toBe(false)

      Object.defineProperty(globalThis, 'process', {
        value: undefined,
        configurable: true,
        writable: true,
      })
      expect(isDevEnvironment()).toBe(false)
    } finally {
      if (processDescriptor) {
        Object.defineProperty(globalThis, 'process', processDescriptor)
      }
      if (globalWithProcess.process?.env) {
        globalWithProcess.process.env.NODE_ENV = originalNodeEnv
      }
    }
  })
})
