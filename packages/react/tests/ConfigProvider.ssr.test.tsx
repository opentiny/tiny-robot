// @vitest-environment node
import { createI18nStore } from '@opentiny/tiny-robot-core/i18n'
import enUS from '@opentiny/tiny-robot-core/locales/en-US'
import zhCN from '@opentiny/tiny-robot-core/locales/zh-CN'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ConfigProvider, TrModelSelector } from '../src'

describe('React ConfigProvider SSR isolation (No-DOM Node)', () => {
  it('isolates concurrent SSR requests with independent stores and omits lang/dir on unconfigured path', () => {
    expect(typeof globalThis.window).toBe('undefined')
    expect(typeof globalThis.document).toBe('undefined')

    // Request A (en-US, dir="rtl") and Request B (zh-CN, dir="inherit")
    const storeA = createI18nStore({ locale: 'en-US', locales: [zhCN, enUS], dir: 'rtl' })
    const storeB = createI18nStore({ locale: 'zh-CN', locales: [zhCN, enUS], dir: 'inherit' })

    const htmlA = renderToString(
      <ConfigProvider i18n={storeA}>
        <TrModelSelector models={[]} />
      </ConfigProvider>,
    )
    const htmlB = renderToString(
      <ConfigProvider i18n={storeB}>
        <TrModelSelector models={[]} />
      </ConfigProvider>,
    )
    const htmlDefault = renderToString(<TrModelSelector models={[]} />)

    expect(htmlA).toContain('Select model')
    expect(htmlA).toContain('lang="en-US"')
    expect(htmlA).toContain('dir="rtl"')

    expect(htmlB).toContain('选择模型')
    expect(htmlB).toContain('lang="zh-CN"')
    expect(htmlB).not.toContain('dir=')

    expect(htmlDefault).toContain('选择模型')
    expect(htmlDefault).not.toContain('lang=')
    expect(htmlDefault).not.toContain('dir=')

    storeA.dispose()
    storeB.dispose()
  })
})
