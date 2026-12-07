import React, { useState } from 'react'
import { useIsomorphicLayoutEffect } from '@opentiny/tiny-robot-react'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'

export function App() {
  const [colorMode, setColorMode] = useState<'light' | 'dark'>('light')
  const [mounted, setMounted] = useState(false)

  useIsomorphicLayoutEffect(() => {
    setMounted(true)
  }, [])

  useIsomorphicLayoutEffect(() => {
    document.documentElement.dataset.trColorMode = colorMode
  }, [colorMode])

  return (
    <main className="demo-page" data-framework="react" data-tr-color-mode={colorMode} data-mounted={String(mounted)}>
      <header className="demo-header">
        <h1>
          TinyRobot Multi-Framework Demo
          <span className="demo-badge" data-testid="framework-badge">
            React 18
          </span>
        </h1>
        <button
          type="button"
          data-testid="toggle-theme"
          onClick={() => setColorMode((mode) => (mode === 'light' ? 'dark' : 'light'))}
        >
          Theme: {colorMode}
        </button>
      </header>

      <section className="demo-card">
        <h2>Shared Styles &amp; Multi-Target SVG Icons</h2>
        <div className="demo-row">
          <IconDeepseek className="demo-icon" data-testid="svg-icon" />
          <span className="demo-output" data-testid="theme-status">
            {colorMode}
          </span>
        </div>
      </section>
    </main>
  )
}
