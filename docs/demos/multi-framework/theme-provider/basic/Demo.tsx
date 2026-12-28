import { ThemeProvider, useTheme } from '@opentiny/tiny-robot-react'
import '@opentiny/tiny-robot-styles'

function ThemeControls() {
  const { theme, setTheme } = useTheme()!

  return (
    <>
      <p>当前主题：{theme || '默认'}</p>
      <div className="theme-provider-demo-controls">
        <button type="button" onClick={() => setTheme('')}>
          使用默认主题
        </button>
        <button type="button" onClick={() => setTheme('custom-theme')}>
          使用自定义主题
        </button>
      </div>
    </>
  )
}

export default function Demo() {
  return (
    <section id="theme-provider-theme" className="theme-provider-demo">
      <ThemeProvider targetElement="#theme-provider-theme" defaultTheme="custom-theme">
        <ThemeControls />
      </ThemeProvider>
      <style>{`
      /* @example-styles */
    `}</style>
    </section>
  )
}
