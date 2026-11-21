import React, { useState } from 'react'
import { TrModelSelector, type ModelSelectorSnapshot, type ReactModelSelectorOption } from '@opentiny/tiny-robot-react'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'

const SVG_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#1476ff"/></svg>',
  )

const models: readonly ReactModelSelectorOption[] = [
  {
    id: 'alpha',
    label: 'Alpha model',
    description: 'Fast multimodal model',
    group: 'Team Alpha',
    icon: IconDeepseek,
    features: [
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
      { key: 'search', label: '搜索', type: 'switch' },
    ],
  },
  { id: 'locked', label: 'Locked model', description: 'Unavailable model', group: 'Team Alpha', disabled: true },
  {
    id: 'beta',
    label: 'Beta model',
    description: 'Only custom filter finds this',
    group: 'Team Beta',
    icon: SVG_DATA_URL,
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

function customFilter(query: string, option: ReactModelSelectorOption) {
  return option.id.includes(query.trim().toLowerCase())
}

function appendChange(
  setter: React.Dispatch<React.SetStateAction<string[]>>,
  current: ModelSelectorSnapshot,
  previous: ModelSelectorSnapshot,
) {
  if (current.modelId !== previous.modelId) {
    setter((prev) => [...prev, `model:${current.modelId}`])
    return
  }
  for (const [key, value] of Object.entries(current.featureValues)) {
    if (value !== previous.featureValues[key]) {
      setter((prev) => [...prev, `field:${key}=${String(value)}`])
    }
  }
}

export function App() {
  const [colorMode, setColorMode] = useState<'light' | 'dark'>('light')
  const [basicEvents, setBasicEvents] = useState<string[]>([])
  const [controlledValue, setControlledValue] = useState<string | null>('alpha')
  const [controlledOpen, setControlledOpen] = useState(false)
  const [controlledEvents, setControlledEvents] = useState<string[]>([])
  const [rejectedEvents, setRejectedEvents] = useState<string[]>([])
  const [slotsSelected, setSlotsSelected] = useState<string | null>('alpha')
  const [slotsEvents, setSlotsEvents] = useState<string[]>([])
  const [keyboardSelected, setKeyboardSelected] = useState<string | null>('alpha')
  const [keyboardEvents, setKeyboardEvents] = useState<string[]>([])
  const [dynamicModels, setDynamicModels] = useState<readonly ReactModelSelectorOption[]>(shortModels)
  const [floatingValue, setFloatingValue] = useState<string | null>('alpha')

  function toggleTheme() {
    const next = colorMode === 'light' ? 'dark' : 'light'
    setColorMode(next)
    document.documentElement.setAttribute('data-tr-color-mode', next)
  }

  return (
    <main className="demo-page" data-framework="react" data-tr-color-mode={colorMode}>
      <header className="demo-header">
        <h1>
          TinyRobot ModelSelector
          <span className="demo-badge" data-testid="framework-badge">
            React 18
          </span>
        </h1>
        <button type="button" data-testid="toggle-theme" onClick={toggleTheme}>
          Theme: {colorMode}
        </button>
      </header>

      <section className="demo-card">
        <h2>1. Basic + Grouped + Search + Feature Fields</h2>
        <div className="demo-row">
          <TrModelSelector
            data-testid="basic-selector"
            models={models}
            defaultValue="alpha"
            searchable
            placeholder="Choose model"
            searchPlaceholder="Search models"
            closeOnSelect={false}
            onChange={(cur, prev) => appendChange(setBasicEvents, cur, prev)}
          />
          <output className="demo-output" data-testid="basic-events">
            {JSON.stringify(basicEvents)}
          </output>
        </div>
      </section>

      <section className="demo-card">
        <h2>2. Controlled Mode & Rejected Controlled Updates</h2>
        <div className="demo-row">
          <button type="button" data-testid="toggle-controlled-open" onClick={() => setControlledOpen((open) => !open)}>
            Toggle controlled panel
          </button>
          <TrModelSelector
            data-testid="controlled-selector"
            models={models}
            value={controlledValue}
            open={controlledOpen}
            placeholder="Choose model"
            onValueChange={(val) => {
              setControlledEvents((prev) => [...prev, `model:${val}`])
              setControlledValue(val)
            }}
            onOpenChange={(val) => {
              setControlledEvents((prev) => [...prev, `open:${val}`])
              setControlledOpen(val)
            }}
          />
          <output className="demo-output" data-testid="controlled-state">
            {controlledValue}:{String(controlledOpen)}
          </output>
          <output className="demo-output" data-testid="controlled-events">
            {JSON.stringify(controlledEvents)}
          </output>
        </div>
        <div className="demo-row">
          <TrModelSelector
            data-testid="rejected-selector"
            models={models}
            value="alpha"
            open={false}
            onOpenChange={(val) => setRejectedEvents((prev) => [...prev, `open:${val}`])}
          />
          <output className="demo-output" data-testid="rejected-events">
            {JSON.stringify(rejectedEvents)}
          </output>
        </div>
      </section>

      <section className="demo-card">
        <h2>3. Custom Dynamic Renderers (Typed Render Props)</h2>
        <div className="demo-row">
          <TrModelSelector
            data-testid="slots-selector"
            models={models}
            value={slotsSelected}
            onValueChange={setSlotsSelected}
            searchable
            placeholder="Choose model"
            searchPlaceholder="Search models"
            closeOnSelect={false}
            onChange={(cur, prev) => appendChange(setSlotsEvents, cur, prev)}
            renderHeader={({ option, query }) => (
              <div data-testid="custom-header">
                {option?.label}:{query}
              </div>
            )}
            renderItem={({ option, selected, highlighted }) => (
              <span>
                {option.label} {selected ? 'selected' : ''} {highlighted ? 'highlighted' : ''}
              </span>
            )}
            renderEmpty={({ query }) => <span data-testid="custom-empty">Nothing for {query}</span>}
            renderFooter={({ values, setFeatureValue, close }) => (
              <div className="demo-row">
                <button
                  type="button"
                  data-testid="footer-toggle-search"
                  onClick={() => setFeatureValue('search', values.search !== true)}
                >
                  Footer Search: {String(values.search ?? false)}
                </button>
                <button
                  type="button"
                  data-testid="footer-close"
                  onClick={() => {
                    setSlotsEvents((prev) => [...prev, 'footer-close'])
                    close()
                  }}
                >
                  Done
                </button>
              </div>
            )}
          />
          <output className="demo-output" data-testid="slots-events">
            {JSON.stringify(slotsEvents)}
          </output>
        </div>
      </section>

      <section className="demo-card">
        <h2>4. Keyboard Navigation (Non-Searchable)</h2>
        <div className="demo-row">
          <TrModelSelector
            data-testid="keyboard-selector"
            models={models}
            value={keyboardSelected}
            onValueChange={setKeyboardSelected}
            searchable={false}
            placeholder="Choose model"
            closeOnSelect={false}
            onChange={(cur, prev) => appendChange(setKeyboardEvents, cur, prev)}
          />
          <output className="demo-output" data-testid="keyboard-events">
            {JSON.stringify(keyboardEvents)}
          </output>
        </div>
      </section>

      <section className="demo-card">
        <h2>5. Multi-Instance Isolation, Outside Click & Disabled</h2>
        <div className="demo-row">
          <TrModelSelector data-testid="primary-selector" models={models} defaultValue="alpha" />
          <TrModelSelector data-testid="secondary-selector" models={models} defaultValue="beta" />
          <button type="button" data-testid="outside-action">
            Outside
          </button>
          <TrModelSelector data-testid="disabled-selector" models={models} defaultValue="alpha" disabled />
        </div>
      </section>

      <section className="demo-card">
        <h2>6. Variants, Sizes, Custom Filter, Non-Shrinking Width & Overlay Host</h2>
        <div className="demo-row">
          <TrModelSelector data-testid="size-small" models={shortModels} size="small" variant="outline" />
          <TrModelSelector data-testid="size-normal" models={shortModels} size="normal" variant="muted" />
          <TrModelSelector data-testid="size-large" models={shortModels} size="large" variant="ghost" />
          <TrModelSelector
            data-testid="custom-panel-selector"
            models={models}
            defaultValue="alpha"
            panelClass="demo-custom-panel"
          />
          <TrModelSelector
            data-testid="custom-filter-selector"
            models={models}
            defaultValue="alpha"
            searchable
            searchPlaceholder="Filter by id"
            filterMethod={customFilter}
          />
          <TrModelSelector
            data-testid="dynamic-width-selector"
            models={dynamicModels}
            defaultValue="short-a"
            searchable
            searchPlaceholder="Filter width"
            renderHeader={() => (
              <button type="button" data-testid="load-wide-models" onClick={() => setDynamicModels(wideModels)}>
                Load wide models
              </button>
            )}
          />
        </div>
        <div className="demo-floating-surface" data-tr-layout-mode="floating">
          <TrModelSelector
            data-testid="floating-host-selector"
            models={models}
            value={floatingValue}
            onValueChange={setFloatingValue}
          />
          <div data-tr-floating-overlay-host="" />
        </div>
      </section>
    </main>
  )
}
