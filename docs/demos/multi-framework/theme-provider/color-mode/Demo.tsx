import { ThemeProvider, useTheme } from '@opentiny/tiny-robot-react'
import '@opentiny/tiny-robot-styles'

function ColorModeControls() {
  const { colorMode, resolvedColorMode, toggleColorMode, setColorMode } = useTheme()!

  return (
    <>
      <p>
        颜色模式：{colorMode}，实际配色：{resolvedColorMode}
      </p>
      <div className="theme-provider-demo-controls">
        <button type="button" onClick={toggleColorMode}>
          切换亮暗配色
        </button>
        <button type="button" onClick={() => setColorMode('light')}>
          亮色
        </button>
        <button type="button" onClick={() => setColorMode('dark')}>
          暗色
        </button>
        <button type="button" onClick={() => setColorMode('auto')}>
          跟随系统
        </button>
      </div>
    </>
  )
}

export default function Demo() {
  return (
    <section id="theme-provider-color-mode" className="theme-provider-demo">
      <ThemeProvider targetElement="#theme-provider-color-mode">
        <ColorModeControls />
      </ThemeProvider>
      <style>{`
      /* @example-styles */
    `}</style>
    </section>
  )
}
