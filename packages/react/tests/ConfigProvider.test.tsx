import { createI18nStore, type LocalePack } from '@opentiny/tiny-robot-core/i18n'
import enUS from '@opentiny/tiny-robot-core/locales/en-US'
import zhCN from '@opentiny/tiny-robot-core/locales/zh-CN'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConfigProvider, TrModelSelector, useLocale, type ReactModelSelectorOption } from '../src'

const MODELS: readonly ReactModelSelectorOption[] = [
  { id: 'alpha', label: 'Alpha model', description: 'Fast model' },
  { id: 'beta', label: 'Beta model', description: 'Reasoning model' },
]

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

function ModelSelectorLocaleProbe() {
  const locale = useLocale()
  return (
    <span data-testid="model-selector-public-locale">
      {JSON.stringify([
        locale.t('modelSelector.placeholder'),
        locale.t('modelSelector.searchPlaceholder'),
        locale.t('modelSelector.emptyText'),
      ])}
    </span>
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

describe('React ConfigProvider & ModelSelector i18n (StrictMode)', () => {
  it('defaults to zh-CN with zero DOM lang/dir attributes when no ConfigProvider is mounted', () => {
    const { container } = render(
      <StrictMode>
        <TrModelSelector models={MODELS} searchable />
      </StrictMode>,
    )

    const root = container.querySelector('.tr-model-selector')!
    const trigger = screen.getByRole('button')
    expect(trigger.textContent).toContain('选择模型')
    expect(root.getAttribute('lang')).toBeNull()
    expect(root.getAttribute('dir')).toBeNull()

    fireEvent.click(trigger)
    const wrapper = document.querySelector('.tr-model-selector__dropdown-wrapper')!
    expect(wrapper.getAttribute('lang')).toBeNull()
    expect(wrapper.getAttribute('dir')).toBeNull()
    expect(screen.getByRole('combobox').getAttribute('placeholder')).toBe('搜索模型')
  })

  it('switches locale dynamically under StrictMode, preserves open state & query, and enforces dir="inherit" omission', () => {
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
          <ConfigProvider locale={locale} locales={[zhCN, enUS]} dir={dir}>
            <TrModelSelector models={MODELS} searchable />
          </ConfigProvider>
        </div>
      )
    }

    const { container } = render(
      <StrictMode>
        <Harness />
      </StrictMode>,
    )

    const root = container.querySelector('.tr-model-selector')!
    const trigger = root.querySelector('button')!
    expect(trigger.textContent).toContain('选择模型')
    expect(root.getAttribute('lang')).toBe('zh-CN')
    expect(root.getAttribute('dir')).toBeNull()

    // Open and enter non-matching search query
    fireEvent.click(trigger)
    const search = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.change(search, { target: { value: 'missing-query' } })
    expect(screen.getByRole('status').textContent).toContain('暂无可用模型')

    // Switch locale while open -> preserves open state and query, updates trigger, search placeholder, emptyText, and lang
    fireEvent.click(screen.getByTestId('toggle-locale'))
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.textContent).toContain('Select model')
    expect(search.value).toBe('missing-query')
    expect(search.getAttribute('placeholder')).toBe('Search models')
    expect(screen.getByRole('status').textContent).toContain('No available models')
    expect(root.getAttribute('lang')).toBe('en-US')

    const wrapper = document.querySelector('.tr-model-selector__dropdown-wrapper')!
    expect(wrapper.getAttribute('lang')).toBe('en-US')
    expect(wrapper.getAttribute('dir')).toBeNull()

    // Switch dir to rtl -> syncs to both root and Portal wrapper
    fireEvent.click(screen.getByTestId('toggle-dir'))
    expect(root.getAttribute('dir')).toBe('rtl')
    expect(wrapper.getAttribute('dir')).toBe('rtl')

    // Switch dir back to inherit -> removes dir attribute completely
    fireEvent.click(screen.getByTestId('toggle-dir'))
    expect(root.getAttribute('dir')).toBeNull()
    expect(wrapper.getAttribute('dir')).toBeNull()
  })

  it('supports nested ConfigProvider overrides, messages-only no-lang, explicit empty strings, and strictly read-only useLocale()', () => {
    let observedKeys: string[] = []
    function LocaleProbe() {
      const locale = useLocale()
      observedKeys = Object.keys(locale)
      return <span data-testid="probe">{locale.locale}</span>
    }

    const { container } = render(
      <StrictMode>
        <ConfigProvider locale="en-US" locales={[zhCN, enUS]}>
          <LocaleProbe />
          <ConfigProvider messages={{ modelSelector: { placeholder: 'Nested Pick' } }}>
            <div data-testid="nested-override">
              <TrModelSelector models={MODELS} searchable />
            </div>
          </ConfigProvider>
          <ConfigProvider locale="zh-CN">
            <div data-testid="nested-locked">
              <TrModelSelector models={MODELS} searchable />
            </div>
          </ConfigProvider>
        </ConfigProvider>
        <ConfigProvider messages={{ modelSelector: { placeholder: 'Messages Only' } }}>
          <div data-testid="messages-only">
            <TrModelSelector models={MODELS} />
          </div>
        </ConfigProvider>
        <ConfigProvider locale={enUS}>
          <div data-testid="empty-props">
            <TrModelSelector models={[]} placeholder="" searchPlaceholder="" emptyText="" searchable />
          </div>
        </ConfigProvider>
      </StrictMode>,
    )

    // useLocale() is strictly read-only (no setLocale exposed)
    expect(observedKeys).not.toContain('setLocale')
    expect(screen.getByTestId('probe').textContent).toBe('en-US')

    // Nested messages-only inherits en-US searchPlaceholder while overriding placeholder
    const nestedTrigger = screen.getByTestId('nested-override').querySelector('button')!
    expect(nestedTrigger.textContent).toContain('Nested Pick')
    fireEvent.click(nestedTrigger)
    expect(screen.getByRole('combobox').getAttribute('placeholder')).toBe('Search models')
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })

    // Nested locked zh-CN stays zh-CN inside en-US parent
    expect(screen.getByTestId('nested-locked').querySelector('button')!.textContent).toContain('选择模型')

    // Top-level messages-only writes neither lang nor dir
    const msgOnlyRoot = screen.getByTestId('messages-only').querySelector('.tr-model-selector')!
    expect(msgOnlyRoot.getAttribute('lang')).toBeNull()
    expect(msgOnlyRoot.getAttribute('dir')).toBeNull()
    expect(msgOnlyRoot.querySelector('button')!.textContent).toContain('Messages Only')

    // Explicit empty strings preserved (never falls back via ||)
    const emptyTrigger = screen.getByTestId('empty-props').querySelector('button')!
    expect(emptyTrigger.getAttribute('aria-label')).toBe('')
    fireEvent.click(emptyTrigger)
    expect(screen.getByRole('combobox').getAttribute('placeholder')).toBe('')
    expect(screen.getByRole('status').textContent?.trim()).toBe('')
    void container
  })
})

it('fills missing selector messages after switching locales and preserves empty translations', () => {
  const store = createI18nStore({
    locale: enUS,
    defaultPacks: [{ locale: 'zh-CN', messages: { app: { title: '名称' } } }],
    missingKeyBehavior: 'throw',
  })
  const view = render(
    <StrictMode>
      <ConfigProvider i18n={store}>
        <ModelSelectorLocaleProbe />
        <TrModelSelector models={[]} searchable />
      </ConfigProvider>
    </StrictMode>,
  )
  const trigger = screen.getByRole('button', { name: 'Select model' })
  expect(screen.getByTestId('model-selector-public-locale').textContent).toBe(
    '["Select model","Search models","No available models"]',
  )
  fireEvent.click(trigger)
  act(() => {
    store.setLocale('zh-CN')
  })
  expect(trigger.getAttribute('aria-label')).toBe('选择模型')
  expect(screen.getByTestId('model-selector-public-locale').textContent).toBe('["选择模型","搜索模型","暂无可用模型"]')
  expect(screen.getByRole('combobox').getAttribute('placeholder')).toBe('搜索模型')
  expect(screen.getByRole('status').textContent).toContain('暂无可用模型')
  act(() => {
    store.setMessages('zh-CN', { modelSelector: { placeholder: '' } })
  })
  expect(trigger.getAttribute('aria-label')).toBe('')
  expect(screen.getByTestId('model-selector-public-locale').textContent).toBe('["","搜索模型","暂无可用模型"]')
  view.unmount()
  store.dispose()
})
