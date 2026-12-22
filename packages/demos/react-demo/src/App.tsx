import { useState } from 'react'
import { anchorVisualItems } from '../../anchor-visual'
import {
  Anchor,
  TrModelSelector,
  useIsomorphicLayoutEffect,
  type ReactModelSelectorOption,
} from '@opentiny/tiny-robot-react'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'
import { REACT_SCENARIOS } from './scenarios'
import { AttachmentsVisual } from './scenarios/AttachmentsScenario'

const VISUAL_MOCK_MODELS: readonly ReactModelSelectorOption[] = [
  {
    id: 'deepseek-r1',
    label: 'DeepSeek-R1',
    description: '深度推理与复杂架构分析',
    group: '推理模型',
    features: [
      { key: 'thinking', label: '深度思考', type: 'switch', defaultValue: true },
      {
        key: 'effort',
        label: '推理档位',
        type: 'select',
        defaultValue: 'high',
        options: [
          { value: 'low', label: '快速' },
          { value: 'high', label: '深度' },
        ],
      },
    ],
  },
  {
    id: 'qwen-3-coder',
    label: 'Qwen3-Coder',
    description: '代码生成与多文件重构',
    group: '编程模型',
    features: [{ key: 'search', label: '联网检索', type: 'switch', defaultValue: false }],
  },
  {
    id: 'legacy-model',
    label: 'Legacy-Preview',
    description: '维护中（暂不可用）',
    group: '编程模型',
    disabled: true,
  },
]

function readHarnessParams() {
  const params = new URLSearchParams(window.location.search)
  return {
    initialTheme: (params.get('theme') === 'dark' ? 'dark' : 'light') as 'light' | 'dark',
    activeScenario: params.get('component')?.trim() || 'infrastructure',
    scenarioVariant: params.get('scenario')?.trim() || 'default',
    isVisualMode: params.get('visual') === '1',
  }
}

export function App() {
  const [{ initialTheme, activeScenario, scenarioVariant, isVisualMode }] = useState(readHarnessParams)
  const [colorMode, setColorMode] = useState<'light' | 'dark'>(initialTheme)
  const [mounted, setMounted] = useState(false)
  const ScenarioComponent = REACT_SCENARIOS[activeScenario] ?? null

  useIsomorphicLayoutEffect(() => {
    setMounted(true)
  }, [])

  useIsomorphicLayoutEffect(() => {
    document.documentElement.dataset.trColorMode = colorMode
  }, [colorMode])

  if (isVisualMode) {
    return (
      <div
        className="visual-stage visual-stage--compact"
        data-testid="visual-root"
        data-framework="react"
        data-component={activeScenario}
        data-scenario={scenarioVariant}
        data-tr-color-mode={colorMode}
        data-visual-ready={String(mounted)}
      >
        {activeScenario === 'infrastructure' ? (
          <section className="visual-stage-box">
            <h2 style={{ margin: '0 0 12px', fontSize: '15px' }}>Shared Styles &amp; Multi-Target SVG Icons</h2>
            <div className="visual-stage-row">
              <IconDeepseek className="demo-icon" data-testid="svg-icon" style={{ width: '24px', height: '24px' }} />
              <span style={{ color: 'var(--tr-text-primary)', fontSize: '14px' }}>TinyRobot Primary Text</span>
              <span style={{ color: 'var(--tr-text-secondary)', fontSize: '14px' }}>Secondary Text</span>
            </div>
          </section>
        ) : activeScenario === 'anchor' ? (
          <section
            className="visual-stage-box"
            style={{
              minHeight: 280,
              display: 'flex',
              justifyContent: 'flex-end',
              position: scenarioVariant === 'positioned' ? 'relative' : undefined,
            }}
          >
            <Anchor
              items={anchorVisualItems(scenarioVariant)}
              activeId="section-2"
              expanded
              expandTrigger="manual"
              placement={scenarioVariant === 'tooltip-left' ? 'left' : 'right'}
            />
          </section>
        ) : activeScenario === 'model-selector' ? (
          <section
            className="visual-stage-box"
            style={scenarioVariant === 'open-panel' ? { minHeight: '440px' } : undefined}
          >
            {scenarioVariant === 'trigger' ? (
              <TrModelSelector value="deepseek-r1" models={VISUAL_MOCK_MODELS} open={false} variant="outline" />
            ) : (
              <div>
                <TrModelSelector
                  value="deepseek-r1"
                  models={VISUAL_MOCK_MODELS}
                  open={true}
                  searchable
                  appendTo="#visual-model-selector-host"
                />
                <div id="visual-model-selector-host" style={{ position: 'relative', marginTop: '8px' }} />
              </div>
            )}
          </section>
        ) : activeScenario === 'attachments' &&
          (scenarioVariant === 'files-and-status' || scenarioVariant === 'no-wrap-end') ? (
          <AttachmentsVisual scenario={scenarioVariant} />
        ) : (
          <section className="visual-stage-box" data-testid="unknown-visual-scenario">
            <p>
              No React visual fixture registered for &quot;{activeScenario}/{scenarioVariant}&quot;.
            </p>
          </section>
        )}
      </div>
    )
  }

  return (
    <main
      className="demo-page"
      data-framework="react"
      data-scenario={activeScenario}
      data-tr-color-mode={colorMode}
      data-mounted={String(mounted)}
    >
      <header className="demo-header">
        <h1>
          TinyRobot Multi-Framework Demo
          <span className="demo-badge" data-testid="framework-badge">
            React 18
          </span>
        </h1>
        <div className="demo-row">
          <span className="demo-output" data-testid="theme-status">
            {colorMode}
          </span>
          <button
            type="button"
            data-testid="toggle-theme"
            onClick={() => setColorMode((mode) => (mode === 'light' ? 'dark' : 'light'))}
          >
            Theme: {colorMode}
          </button>
        </div>
      </header>

      {ScenarioComponent ? (
        <ScenarioComponent />
      ) : (
        <section className="demo-card" data-testid="unknown-scenario">
          <h2>Unknown Scenario</h2>
          <p>No React harness registered for component &quot;{activeScenario}&quot;.</p>
        </section>
      )}
    </main>
  )
}
