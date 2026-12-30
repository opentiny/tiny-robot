import { createI18nStore, type LocalePack } from '@opentiny/tiny-robot-core/i18n'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConfigProvider, useLocale } from '../src'

const sampleZhCN: LocalePack = Object.freeze({
  locale: 'zh-CN',
  messages: Object.freeze({
    sample: Object.freeze({
      placeholder: '选择模型',
      searchPlaceholder: '搜索模型',
    }),
  }),
})

const sampleEnUS: LocalePack = Object.freeze({
  locale: 'en-US',
  messages: Object.freeze({
    sample: Object.freeze({
      placeholder: 'Select model',
      searchPlaceholder: 'Search models',
    }),
  }),
})

function LocaleProbe({ testId }: { testId: string }) {
  const locale = useLocale()
  return (
    <div data-testid={testId} lang={locale.domLang} dir={locale.domDir}>
      <span data-testid={`${testId}-locale`}>{locale.locale}</span>
      <span data-testid={`${testId}-placeholder`}>{locale.t('sample.placeholder')}</span>
      <span data-testid={`${testId}-search`}>{locale.t('sample.searchPlaceholder')}</span>
    </div>
  )
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('React ConfigProvider & useLocale (StrictMode)', () => {
  it('defaults to zh-CN with zero DOM lang/dir attributes when no ConfigProvider is mounted', () => {
    render(
      <StrictMode>
        <LocaleProbe testId="default" />
      </StrictMode>,
    )

    const root = screen.getByTestId('default')
    expect(screen.getByTestId('default-locale').textContent).toBe('zh-CN')
    expect(root.getAttribute('lang')).toBeNull()
    expect(root.getAttribute('dir')).toBeNull()
  })

  it('switches locale and dir dynamically under StrictMode and enforces dir="inherit" omission', () => {
    function Harness() {
      const [locale, setLocale] = useState<'zh-CN' | 'en-US'>('zh-CN')
      const [dir, setDir] = useState<'inherit' | 'rtl'>('inherit')
      return (
        <div>
          <button
            type="button"
            data-testid="toggle-locale"
            onClick={() => setLocale((l) => (l === 'zh-CN' ? 'en-US' : 'zh-CN'))}
          >
            Toggle Locale
          </button>
          <button
            type="button"
            data-testid="toggle-dir"
            onClick={() => setDir((d) => (d === 'inherit' ? 'rtl' : 'inherit'))}
          >
            Toggle Dir
          </button>
          <ConfigProvider locale={locale} locales={[sampleZhCN, sampleEnUS]} dir={dir}>
            <LocaleProbe testId="dynamic" />
          </ConfigProvider>
        </div>
      )
    }

    render(
      <StrictMode>
        <Harness />
      </StrictMode>,
    )

    const root = screen.getByTestId('dynamic')
    expect(screen.getByTestId('dynamic-placeholder').textContent).toBe('选择模型')
    expect(root.getAttribute('lang')).toBe('zh-CN')
    expect(root.getAttribute('dir')).toBeNull()

    fireEvent.click(screen.getByTestId('toggle-locale'))
    expect(screen.getByTestId('dynamic-placeholder').textContent).toBe('Select model')
    expect(screen.getByTestId('dynamic-search').textContent).toBe('Search models')
    expect(root.getAttribute('lang')).toBe('en-US')
    expect(root.getAttribute('dir')).toBeNull()

    fireEvent.click(screen.getByTestId('toggle-dir'))
    expect(root.getAttribute('dir')).toBe('rtl')

    fireEvent.click(screen.getByTestId('toggle-dir'))
    expect(root.getAttribute('dir')).toBeNull()
  })

  it('supports nested ConfigProvider overrides, messages-only no-lang, and strictly read-only useLocale()', () => {
    let observedKeys: string[] = []
    function KeyProbe() {
      const locale = useLocale()
      observedKeys = Object.keys(locale)
      return <span data-testid="probe">{locale.locale}</span>
    }

    render(
      <StrictMode>
        <ConfigProvider locale="en-US" locales={[sampleZhCN, sampleEnUS]}>
          <KeyProbe />
          <ConfigProvider messages={{ sample: { placeholder: 'Nested Pick' } }}>
            <LocaleProbe testId="nested-override" />
          </ConfigProvider>
          <ConfigProvider locale="zh-CN">
            <LocaleProbe testId="nested-locked" />
          </ConfigProvider>
        </ConfigProvider>
        <ConfigProvider messages={{ sample: { placeholder: 'Messages Only' } }}>
          <LocaleProbe testId="messages-only" />
        </ConfigProvider>
      </StrictMode>,
    )

    // useLocale() is strictly read-only (no setLocale exposed)
    expect(observedKeys).not.toContain('setLocale')
    expect(screen.getByTestId('probe').textContent).toBe('en-US')

    // Nested messages-only inherits en-US searchPlaceholder while overriding placeholder
    expect(screen.getByTestId('nested-override-placeholder').textContent).toBe('Nested Pick')
    expect(screen.getByTestId('nested-override-search').textContent).toBe('Search models')

    // Nested locked zh-CN stays zh-CN inside en-US parent
    expect(screen.getByTestId('nested-locked-locale').textContent).toBe('zh-CN')
    expect(screen.getByTestId('nested-locked-placeholder').textContent).toBe('选择模型')

    // Top-level messages-only writes neither lang nor dir
    const msgOnlyRoot = screen.getByTestId('messages-only')
    expect(msgOnlyRoot.getAttribute('lang')).toBeNull()
    expect(msgOnlyRoot.getAttribute('dir')).toBeNull()
    expect(screen.getByTestId('messages-only-placeholder').textContent).toBe('Messages Only')
  })

  it('subscribes to external I18nSource safely without mutating during aborted renders or disposing on unmount', () => {
    const store = createI18nStore({ locale: 'zh-CN', locales: [sampleZhCN, sampleEnUS] })
    const initialSnap = store.getSnapshot()

    function ExternalHost({ mounted }: { mounted: boolean }) {
      if (!mounted) return null
      return (
        <ConfigProvider i18n={store}>
          <LocaleProbe testId="external" />
        </ConfigProvider>
      )
    }

    const { rerender } = render(
      <StrictMode>
        <ExternalHost mounted={true} />
      </StrictMode>,
    )

    // Render phase never mutated external store
    expect(Object.is(store.getSnapshot(), initialSnap)).toBe(true)
    expect(screen.getByTestId('external-placeholder').textContent).toBe('选择模型')

    // External store update immediately propagates via useSyncExternalStore
    act(() => {
      store.setLocale('en-US')
    })
    expect(screen.getByTestId('external-placeholder').textContent).toBe('Select model')

    // Unmounting ConfigProvider only unsubscribes and NEVER disposes the external store
    rerender(
      <StrictMode>
        <ExternalHost mounted={false} />
      </StrictMode>,
    )
    const customPack: LocalePack = {
      locale: 'fr-FR',
      messages: { sample: { placeholder: 'Choisir un modèle' } },
    }
    store.setLocale(customPack)
    expect(store.getSnapshot().locale).toBe('fr-FR')
    expect(store.getSnapshot().t('sample.placeholder')).toBe('Choisir un modèle')
    store.dispose()
  })
})
