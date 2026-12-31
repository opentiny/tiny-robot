import enUS from '@opentiny/tiny-robot-core/locales/en-US'
import zhCN from '@opentiny/tiny-robot-core/locales/zh-CN'
import {
  ConfigProvider,
  TrModelSelector,
  type Direction,
  type ModelSelectorSnapshot,
  type ReactModelSelectorOption,
} from '@opentiny/tiny-robot-react'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'
import React, { useState } from 'react'

const I18N_LOCALES = [zhCN, enUS] as const

const BETA_ICON_URL =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="%231476ff"/></svg>'

const baseModels: readonly ReactModelSelectorOption[] = [
  {
    id: 'alpha',
    label: 'Alpha model',
    description: 'Fast multimodal model',
    group: 'Team Alpha',
    icon: IconDeepseek,
    features: [
      { key: 'search', label: '搜索', type: 'switch', defaultValue: false },
      {
        key: 'mode',
        label: '模式',
        type: 'select',
        defaultValue: 'off',
        options: [
          { value: 'off', label: '关闭' },
          { value: 'high', label: '高' },
        ],
      },
    ],
  },
  {
    id: 'locked',
    label: 'Locked model',
    description: 'Unavailable model',
    group: 'Team Alpha',
    disabled: true,
  },
  {
    id: 'beta',
    label: 'Beta model',
    description: 'Only custom filter finds this',
    group: 'Team Beta',
    icon: BETA_ICON_URL,
  },
]

const shortModels: readonly ReactModelSelectorOption[] = [
  { id: 'short-a', label: 'A' },
  { id: 'short-b', label: 'B' },
]

const wideModels: readonly ReactModelSelectorOption[] = [
  { id: 'wide-a', label: 'A model name intentionally wider than the initial panel' },
  { id: 'wide-b', label: 'Another wide model name' },
]

function customFilterById(query: string, option: ReactModelSelectorOption) {
  return option.id.includes(query.trim().toLowerCase())
}

export function ModelSelectorScenario() {
  const [basicEvents, setBasicEvents] = useState<string[]>([])
  const [keyboardEvents, setKeyboardEvents] = useState<string[]>([])

  const [controlledValue, setControlledValue] = useState<string | null>('alpha')
  const [controlledOpen, setControlledOpen] = useState(false)
  const [rejectUpdates, setRejectUpdates] = useState(false)
  const [controlledEvents, setControlledEvents] = useState<string[]>([])

  const [showMountable, setShowMountable] = useState(true)
  const [dynamicModels, setDynamicModels] = useState<readonly ReactModelSelectorOption[]>(shortModels)
  const [i18nLocale, setI18nLocale] = useState<'zh-CN' | 'en-US'>('zh-CN')
  const [i18nDir, setI18nDir] = useState<Direction>('inherit')

  function handleBasicChange(current: ModelSelectorSnapshot, previous: ModelSelectorSnapshot) {
    if (current.modelId !== previous.modelId) {
      setBasicEvents((prev) => [...prev, `model:${current.modelId}`])
      return
    }
    for (const [key, value] of Object.entries(current.featureValues)) {
      if (value !== previous.featureValues[key]) {
        setBasicEvents((prev) => [...prev, `field:${key}=${String(value)}`])
      }
    }
  }

  function handleKeyboardChange(current: ModelSelectorSnapshot, previous: ModelSelectorSnapshot) {
    if (current.modelId !== previous.modelId) {
      setKeyboardEvents((prev) => [...prev, `model:${current.modelId}`])
    }
  }

  return (
    <>
      <section className="demo-card">
        <h2>1. Basic Grouped Selection, Icons, Search &amp; Feature Fields</h2>
        <div className="demo-row">
          <div data-testid="model-selector-basic">
            <TrModelSelector
              models={baseModels}
              defaultValue="alpha"
              searchable
              placeholder="Choose model"
              searchPlaceholder="Search models"
              onChange={handleBasicChange}
            />
          </div>
          <output className="demo-output" data-testid="model-selector-basic-events">
            {JSON.stringify(basicEvents)}
          </output>
        </div>
      </section>

      <section className="demo-card">
        <h2>2. Controlled Value/Open &amp; Rejected Updates</h2>
        <div className="demo-row">
          <button
            type="button"
            data-testid="model-selector-controlled-open-btn"
            onClick={() => setControlledOpen((prev) => !prev)}
          >
            Toggle Controlled Open
          </button>
          <button
            type="button"
            data-testid="model-selector-controlled-reject-toggle"
            onClick={() => setRejectUpdates((prev) => !prev)}
          >
            Reject Updates: {String(rejectUpdates)}
          </button>
          <div data-testid="model-selector-controlled">
            <TrModelSelector
              models={baseModels}
              value={controlledValue}
              open={controlledOpen}
              placeholder="Controlled model"
              onValueChange={(value) => {
                setControlledEvents((prev) => [...prev, `model:${value}`])
                if (!rejectUpdates) {
                  setControlledValue(value)
                }
              }}
              onOpenChange={(open) => {
                setControlledEvents((prev) => [...prev, `open:${open}`])
                if (!rejectUpdates) {
                  setControlledOpen(open)
                }
              }}
            />
          </div>
          <output className="demo-output" data-testid="model-selector-controlled-state">
            {String(controlledValue)}:{String(controlledOpen)}:{String(rejectUpdates)}
          </output>
          <output className="demo-output" data-testid="model-selector-controlled-events">
            {JSON.stringify(controlledEvents)}
          </output>
        </div>
      </section>

      <section className="demo-card">
        <h2>3. Contextual Dynamic Renderers (Header, Item, Empty, Footer)</h2>
        <div className="demo-row">
          <div data-testid="model-selector-slots">
            <TrModelSelector
              models={baseModels}
              defaultValue="alpha"
              searchable
              closeOnSelect={false}
              placeholder="Choose model"
              searchPlaceholder="Search models"
              renderHeader={({ option, query }) => (
                <div data-testid="model-selector-slots-header">
                  {option?.label}:{query}
                </div>
              )}
              renderItem={({ option, selected, highlighted }) => (
                <span>
                  {option.label} {selected ? 'selected' : ''} {highlighted ? 'highlighted' : ''}
                </span>
              )}
              renderEmpty={({ query }) => <span data-testid="model-selector-slots-empty">Nothing for {query}</span>}
              renderFooter={({ values, setFeatureValue, close }) => (
                <div className="demo-row">
                  <button
                    type="button"
                    data-testid="model-selector-slots-footer-toggle"
                    onClick={() => setFeatureValue('search', values.search !== true)}
                  >
                    Footer Search: {String(values.search)}
                  </button>
                  <button type="button" data-testid="model-selector-slots-footer-close" onClick={close}>
                    Close Panel
                  </button>
                </div>
              )}
            />
          </div>
        </div>
      </section>

      <section className="demo-card">
        <h2>4. Keyboard Navigation &amp; Disabled Skipping</h2>
        <div className="demo-row">
          <div data-testid="model-selector-keyboard">
            <TrModelSelector
              models={baseModels}
              defaultValue="alpha"
              searchable={false}
              closeOnSelect={false}
              placeholder="Keyboard model"
              onChange={handleKeyboardChange}
            />
          </div>
          <output className="demo-output" data-testid="model-selector-keyboard-events">
            {JSON.stringify(keyboardEvents)}
          </output>
        </div>
      </section>

      <section className="demo-card">
        <h2>5. Multi-Instance Isolation, Outside Click, Disabled &amp; Unmount Cleanup</h2>
        <div className="demo-row">
          <button type="button" data-testid="model-selector-outside-action">
            Outside
          </button>
          <div data-testid="model-selector-primary">
            <TrModelSelector models={baseModels} defaultValue="alpha" placeholder="Primary model" />
          </div>
          <div data-testid="model-selector-secondary">
            <TrModelSelector models={baseModels} defaultValue="beta" placeholder="Secondary model" />
          </div>
          <div data-testid="model-selector-disabled">
            <TrModelSelector models={baseModels} disabled placeholder="Disabled model" />
          </div>
          <button
            type="button"
            data-testid="model-selector-unmount-btn"
            onClick={() => setShowMountable((prev) => !prev)}
          >
            Toggle Mount
          </button>
          {showMountable && (
            <div data-testid="model-selector-mountable">
              <TrModelSelector
                models={baseModels}
                defaultValue="alpha"
                searchable
                placeholder="Mountable model"
                searchPlaceholder="Search mountable"
              />
            </div>
          )}
        </div>
      </section>

      <section className="demo-card">
        <h2>6. Sizes, Custom Panel Class, Custom Filter, Non-Shrinking Width &amp; Floating Host</h2>
        <div className="demo-row">
          <div data-testid="model-selector-size-small">
            <TrModelSelector models={shortModels} size="small" placeholder="Small" />
          </div>
          <div data-testid="model-selector-size-normal">
            <TrModelSelector models={shortModels} size="normal" placeholder="Normal" />
          </div>
          <div data-testid="model-selector-size-large">
            <TrModelSelector models={shortModels} size="large" placeholder="Large" />
          </div>
          <div data-testid="model-selector-custom-panel">
            <TrModelSelector models={baseModels} panelClass="demo-custom-panel" placeholder="Custom panel" />
          </div>
          <div data-testid="model-selector-custom-filter">
            <TrModelSelector
              models={baseModels}
              defaultValue="alpha"
              searchable
              searchPlaceholder="Filter by id"
              filterMethod={customFilterById}
            />
          </div>
          <div data-testid="model-selector-dynamic-width">
            <TrModelSelector
              models={dynamicModels}
              defaultValue="short-a"
              searchable
              searchPlaceholder="Filter width"
              renderHeader={() => (
                <button
                  type="button"
                  data-testid="model-selector-load-wide"
                  onClick={() => setDynamicModels(wideModels)}
                >
                  Load wide models
                </button>
              )}
            />
          </div>
        </div>

        <div className="demo-floating-surface" data-tr-layout-mode="floating">
          <div data-tr-floating-overlay-host="" data-testid="model-selector-floating-overlay-host" />
          <div data-testid="model-selector-floating-host">
            <TrModelSelector models={baseModels} defaultValue="alpha" placeholder="Floating host model" />
          </div>
        </div>
      </section>

      <section className="demo-card">
        <h2>7. Internationalization (i18n) &amp; Direction (lang / dir)</h2>
        <div className="demo-row">
          <div data-testid="model-selector-i18n-unconfigured">
            <TrModelSelector models={baseModels} searchable />
          </div>
          <button
            type="button"
            data-testid="model-selector-i18n-toggle-locale"
            onClick={() => setI18nLocale((prev) => (prev === 'zh-CN' ? 'en-US' : 'zh-CN'))}
          >
            Locale: {i18nLocale}
          </button>
          <button
            type="button"
            data-testid="model-selector-i18n-toggle-dir"
            onClick={() => setI18nDir((prev) => (prev === 'inherit' ? 'rtl' : 'inherit'))}
          >
            Dir: {i18nDir}
          </button>
          <ConfigProvider locale={i18nLocale} locales={I18N_LOCALES} dir={i18nDir}>
            <div data-testid="model-selector-i18n-dynamic">
              <TrModelSelector models={baseModels} searchable />
            </div>
            <div data-testid="model-selector-i18n-explicit">
              <TrModelSelector models={baseModels} searchable lang="zh-Hans" dir="ltr" />
            </div>
            <div data-testid="model-selector-i18n-explicit-inherit">
              <TrModelSelector models={baseModels} searchable lang="" dir="inherit" />
            </div>
            <div data-testid="model-selector-i18n-explicit-auto">
              <TrModelSelector models={baseModels} searchable dir="auto" />
            </div>
            <div data-testid="model-selector-i18n-empty">
              <TrModelSelector models={[]} placeholder="" searchPlaceholder="" emptyText="" searchable />
            </div>
          </ConfigProvider>
        </div>
      </section>
    </>
  )
}
