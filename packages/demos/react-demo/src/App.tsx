import React, { useState } from 'react'
import { useIsomorphicLayoutEffect } from '@opentiny/tiny-robot-react'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'

function readHarnessParams() {
  const params = new URLSearchParams(window.location.search)
  return {
    initialTheme: (params.get('theme') === 'dark' ? 'dark' : 'light') as 'light' | 'dark',
    activeScenario: params.get('component')?.trim() || 'infrastructure',
  }
}

export function App() {
  const [{ initialTheme, activeScenario }] = useState(readHarnessParams)
  const [colorMode, setColorMode] = useState<'light' | 'dark'>(initialTheme)
  const [mounted, setMounted] = useState(false)

  useIsomorphicLayoutEffect(() => {
    setMounted(true)
  }, [])

  useIsomorphicLayoutEffect(() => {
    document.documentElement.dataset.trColorMode = colorMode
  }, [colorMode])

  return (
    <main
      className="demo-page"
      data-framework="react"
      data-scenario={activeScenario}
      data-tr-color-mode={colorMode}
      data-mounted={String(mounted)}
    >
      <header className="demo-header">
        <h1>
          TinyRobot Multi-Framework Demo
          <span className="demo-badge" data-testid="framework-badge">
            React 18
          </span>
        </h1>
        <div className="demo-row">
          <span className="demo-output" data-testid="theme-status">
            {colorMode}
          </span>
          <button
            type="button"
            data-testid="toggle-theme"
            onClick={() => setColorMode((mode) => (mode === 'light' ? 'dark' : 'light'))}
          >
            Theme: {colorMode}
          </button>
        </div>
      </header>

      {activeScenario === 'infrastructure' ? (
        <section className="demo-card">
          <h2>Shared Styles &amp; Multi-Target SVG Icons</h2>
          <div className="demo-row">
            <IconDeepseek className="demo-icon" data-testid="svg-icon" />
          </div>
        </section>
      ) : (
        <section className="demo-card" data-testid="unknown-scenario">
          <h2>Unknown Scenario</h2>
          <p>No React harness registered for component &quot;{activeScenario}&quot;.</p>
        </section>
      )}
    </main>
  )
}
