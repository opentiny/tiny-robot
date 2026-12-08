import { useState } from 'react'
import { useIsomorphicLayoutEffect } from '@opentiny/tiny-robot-react'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'
import { REACT_SCENARIOS } from './scenarios'

function readHarnessParams() {
  const params = new URLSearchParams(window.location.search)
  return {
    initialTheme: (params.get('theme') === 'dark' ? 'dark' : 'light') as 'light' | 'dark',
    activeScenario: params.get('component')?.trim() || 'infrastructure',
    scenarioVariant: params.get('scenario')?.trim() || 'default',
    isVisualMode: params.get('visual') === '1',
  }
}

export function App() {
  const [{ initialTheme, activeScenario, scenarioVariant, isVisualMode }] = useState(readHarnessParams)
  const [colorMode, setColorMode] = useState<'light' | 'dark'>(initialTheme)
  const [mounted, setMounted] = useState(false)
  const ScenarioComponent = REACT_SCENARIOS[activeScenario] ?? null

  useIsomorphicLayoutEffect(() => {
    setMounted(true)
  }, [])

  useIsomorphicLayoutEffect(() => {
    document.documentElement.dataset.trColorMode = colorMode
  }, [colorMode])

  if (isVisualMode) {
    return (
      <div
        className="visual-stage visual-stage--compact"
        data-testid="visual-root"
        data-framework="react"
        data-component={activeScenario}
        data-scenario={scenarioVariant}
        data-tr-color-mode={colorMode}
        data-visual-ready={String(mounted)}
      >
        {activeScenario === 'infrastructure' ? (
          <section className="visual-stage-box">
            <h2 style={{ margin: '0 0 12px', fontSize: '15px' }}>Shared Styles &amp; Multi-Target SVG Icons</h2>
            <div className="visual-stage-row">
              <IconDeepseek className="demo-icon" data-testid="svg-icon" style={{ width: '24px', height: '24px' }} />
              <span style={{ color: 'var(--tr-text-primary)', fontSize: '14px' }}>TinyRobot Primary Text</span>
              <span style={{ color: 'var(--tr-text-secondary)', fontSize: '14px' }}>Secondary Text</span>
            </div>
          </section>
        ) : (
          <section className="visual-stage-box" data-testid="unknown-visual-scenario">
            <p>
              No React visual fixture registered for &quot;{activeScenario}/{scenarioVariant}&quot;.
            </p>
          </section>
        )}
      </div>
    )
  }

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

      {ScenarioComponent ? (
        <ScenarioComponent />
      ) : (
        <section className="demo-card" data-testid="unknown-scenario">
          <h2>Unknown Scenario</h2>
          <p>No React harness registered for component &quot;{activeScenario}&quot;.</p>
        </section>
      )}
    </main>
  )
}
