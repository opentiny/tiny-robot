import { ThemeProvider, useTheme } from '@opentiny/tiny-robot-react/theme-provider'
import '@opentiny/tiny-robot-styles/index.css'

function ThemeControl() {
  const { resolvedColorMode, toggleColorMode } = useTheme()!
  return (
    <button type="button" style={{ color: 'var(--tr-text-primary)' }} onClick={toggleColorMode}>
      {resolvedColorMode === 'light' ? '切换为暗色' : '切换为亮色'}
    </button>
  )
}

export default function ThemeProviderExample() {
  return (
    <section id="theme-example" style={{ background: 'var(--tr-dropdown-menu-bg-color)', padding: 12 }}>
      <ThemeProvider targetElement="#theme-example" defaultColorMode="light">
        <ThemeControl />
      </ThemeProvider>
    </section>
  )
}
