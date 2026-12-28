import { useState } from 'react'
import { storage, temporary } from './storage'
import { ThemeProvider, useTheme } from '@opentiny/tiny-robot-react'
import '@opentiny/tiny-robot-styles'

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

export default function Demo() {
  const [visible, setVisible] = useState(true)
  return (
    <>
      {temporary && (
        <label>
          <input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} />
          显示主题卡片
        </label>
      )}
      {visible && (
        <section id="theme-provider-storage" className="theme-provider-demo">
          <ThemeProvider
            targetElement="#theme-provider-storage"
            storage={storage}
            storageKey="custom-theme-data-storage"
          >
            <StorageControls />
          </ThemeProvider>
          <style>{`
      /* @example-styles */
    `}</style>
        </section>
      )}
    </>
  )
}
