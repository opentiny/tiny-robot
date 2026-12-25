import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ThemeProvider, useTheme } from '@opentiny/tiny-robot-react/theme-provider'
import { getThemeStorage } from '../../../theme-storage'

function ThemeModeButton({ children }: { children: ReactNode }) {
  const { toggleColorMode } = useTheme()!
  return (
    <button type="button" style={{ color: 'var(--tr-text-primary)' }} onClick={toggleColorMode}>
      {children}
    </button>
  )
}

export function ThemeProviderScenario() {
  const [showInner, setShowInner] = useState(true)
  const [showMenu, setShowMenu] = useState(false)
  const [innerTarget, setInnerTarget] = useState<HTMLDivElement | null>(null)
  const [storage] = useState(getThemeStorage)

  return (
    <section id="theme-provider-outer-target" className="demo-card" data-testid="theme-provider-outer-target">
      <h2>Nested themes</h2>
      <ThemeProvider
        targetElement="#theme-provider-outer-target"
        defaultTheme="ocean"
        defaultColorMode="light"
        storage={storage}
        storageKey="theme-provider-outer"
      >
        <div className="demo-row">
          <ThemeModeButton>Toggle outer theme</ThemeModeButton>
        </div>
        {showInner && (
          <>
            <div
              id="theme-provider-inner-target"
              className="demo-row"
              data-testid="theme-provider-inner-target"
              style={{ position: 'relative' }}
              ref={setInnerTarget}
            >
              <ThemeProvider
                targetElement="#theme-provider-inner-target"
                defaultTheme="forest"
                defaultColorMode="dark"
                storage={storage}
                storageKey="theme-provider-inner"
              >
                <ThemeModeButton>Toggle inner theme</ThemeModeButton>
              </ThemeProvider>
            </div>
            <div className="demo-row">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={showMenu}
                onClick={() => setShowMenu(!showMenu)}
              >
                Open actions
              </button>
              <button type="button" data-testid="theme-provider-unmount-inner" onClick={() => setShowInner(false)}>
                Unmount inner theme
              </button>
            </div>
            {showMenu &&
              innerTarget &&
              createPortal(
                <div
                  data-testid="theme-provider-menu-panel"
                  style={{
                    position: 'absolute',
                    insetInlineStart: '100%',
                    padding: 4,
                    backgroundColor: 'var(--tr-dropdown-menu-bg-color)',
                  }}
                >
                  <div role="menu" aria-label="Actions">
                    <button
                      type="button"
                      role="menuitem"
                      style={{ color: 'var(--tr-text-primary)' }}
                      onClick={() => setShowMenu(false)}
                    >
                      Rename
                    </button>
                  </div>
                </div>,
                innerTarget,
              )}
          </>
        )}
      </ThemeProvider>
    </section>
  )
}
