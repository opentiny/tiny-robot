import { ThemeProvider, useTheme } from '@opentiny/tiny-robot-react/theme-provider'

function StorageControls() {
  const { theme, colorMode, setTheme, toggleColorMode, setColorMode } = useTheme()!

  return (
    <>
      <p>
        当前主题：{theme || '默认'}，颜色模式：{colorMode}
      </p>
      <div className="theme-provider-demo-controls">
        <button type="button" onClick={() => setTheme('')}>
          使用默认主题
        </button>
        <button type="button" onClick={() => setTheme('custom-theme')}>
          使用自定义主题
        </button>
        <button type="button" onClick={toggleColorMode}>
          切换亮暗配色
        </button>
        <button type="button" onClick={() => setColorMode('auto')}>
          跟随系统
        </button>
      </div>
    </>
  )
}

export default function StorageExample() {
  return (
    <section id="theme-provider-storage" className="theme-provider-demo">
      <ThemeProvider
        targetElement="#theme-provider-storage"
        storage={localStorage}
        storageKey="custom-theme-data-storage"
      >
        <StorageControls />
      </ThemeProvider>
    </section>
  )
}
