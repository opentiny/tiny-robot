// @vitest-environment node
import { createI18nStore, type LocalePack } from '@opentiny/tiny-robot-core/i18n'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import enUS from '@opentiny/tiny-robot-core/locales/en-US'
import zhCN from '@opentiny/tiny-robot-core/locales/zh-CN'
import { ConfigProvider, TrModelSelector, useLocale } from '../src'

const sampleZhCN: LocalePack = Object.freeze({
  locale: 'zh-CN',
  messages: Object.freeze({
    sample: Object.freeze({
      placeholder: '选择模型',
    }),
  }),
})

const sampleEnUS: LocalePack = Object.freeze({
  locale: 'en-US',
  messages: Object.freeze({
    sample: Object.freeze({
      placeholder: 'Select model',
    }),
  }),
})

function SsrProbe() {
  const locale = useLocale()
  return (
    <div lang={locale.domLang} dir={locale.domDir}>
      {`${locale.locale}:${locale.t('sample.placeholder')}`}
    </div>
  )
}

describe('React ConfigProvider SSR isolation (No-DOM Node)', () => {
  it('isolates concurrent SSR requests with independent stores and omits lang/dir on unconfigured path', () => {
    expect(typeof globalThis.window).toBe('undefined')
    expect(typeof globalThis.document).toBe('undefined')

    // Request A (en-US, dir="rtl") and Request B (zh-CN, dir="inherit")
    const storeA = createI18nStore({ locale: 'en-US', locales: [sampleZhCN, sampleEnUS], dir: 'rtl' })
    const storeB = createI18nStore({ locale: 'zh-CN', locales: [sampleZhCN, sampleEnUS], dir: 'inherit' })

    const htmlA = renderToString(
      <ConfigProvider i18n={storeA}>
        <SsrProbe />
      </ConfigProvider>,
    )
    const htmlB = renderToString(
      <ConfigProvider i18n={storeB}>
        <SsrProbe />
      </ConfigProvider>,
    )
    const htmlDefault = renderToString(<SsrProbe />)

    expect(htmlA).toContain('en-US:Select model')
    expect(htmlA).toContain('lang="en-US"')
    expect(htmlA).toContain('dir="rtl"')

    expect(htmlB).toContain('zh-CN:选择模型')
    expect(htmlB).toContain('lang="zh-CN"')
    expect(htmlB).not.toContain('dir=')

    expect(htmlDefault).toContain('zh-CN:sample.placeholder')
    expect(htmlDefault).not.toContain('lang=')
    expect(htmlDefault).not.toContain('dir=')

    storeA.dispose()
    storeB.dispose()
  })
})

describe('ModelSelector SSR isolation (No-DOM Node)', () => {
  it('adds missing Chinese messages to a strict external store only for the selector', () => {
    const store = createI18nStore({
      defaultPacks: [{ locale: 'zh-CN', messages: { app: { title: '名称' } } }],
      missingKeyBehavior: 'throw',
    })
    const html = renderToString(
      <ConfigProvider i18n={store}>
        <TrModelSelector models={[]} />
      </ConfigProvider>,
    )
    expect(html).toContain('aria-label="选择模型"')
    expect(store.getSnapshot().hasMessage('modelSelector.placeholder')).toBe(false)
    store.dispose()
  })

  it('isolates successive SSR requests with independent stores and omits lang/dir on unconfigured path', () => {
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
