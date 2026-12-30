import { useState } from 'react'
import { anchorVisualItems } from '../../anchor-visual'
import {
  Anchor,
  Layout,
  LayoutAsideToggle,
  IconButton,
  ThemeProvider,
  TrModelSelector,
  useIsomorphicLayoutEffect,
  type ReactModelSelectorOption,
} from '@opentiny/tiny-robot-react'
import { IconDeepseek, IconSparkles } from '@opentiny/tiny-robot-svgs/react'
import { REACT_SCENARIOS } from './scenarios'
import { AttachmentsVisual } from './scenarios/AttachmentsScenario'
import { DragOverlayVisual } from './visual/DragOverlayVisual'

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
        ) : activeScenario === 'icon-button' ? (
          <section className="visual-stage-box">
            <div className="visual-stage-row">
              <IconButton icon={<IconSparkles />} size="28" svgSize="16" aria-label="默认图标按钮" />
              <IconButton icon={<IconSparkles />} size="36" svgSize="20" rounded aria-label="圆形图标按钮" />
              <IconButton icon={<IconDeepseek />} size="40" svgSize="22" aria-label="大尺寸图标按钮" />
              <IconButton icon={<IconDeepseek />} size="36" svgSize="18" rounded disabled aria-label="禁用图标按钮" />
            </div>
          </section>
        ) : activeScenario === 'theme-provider' ? (
          <section className="visual-stage-stack">
            {(['light', 'dark'] as const).map((mode) => (
              <div key={mode} id={`visual-scoped-theme-${mode}`} className="visual-stage-box">
                <ThemeProvider colorMode={mode} targetElement={`#visual-scoped-theme-${mode}`}>
                  <div
                    style={{
                      padding: 12,
                      background: 'var(--tr-container-bg-default)',
                      color: 'var(--tr-text-primary)',
                      borderRadius: 8,
                    }}
                  >
                    <strong>{mode === 'light' ? 'Scoped Light Provider' : 'Scoped Dark Provider'}</strong>
                    <p style={{ margin: '4px 0 0', color: 'var(--tr-text-secondary)' }}>
                      {`局部${mode === 'light' ? '亮' : '暗'}色主题容器（独立于页面全局主题）`}
                    </p>
                  </div>
                </ThemeProvider>
              </div>
            ))}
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
        ) : activeScenario === 'layout' ? (
          <section className="visual-stage-box" style={{ height: 560, padding: 0, overflow: 'hidden' }}>
            <Layout
              mode="normal"
              leftAside={{ mode: 'dock', open: scenarioVariant === 'expanded', expandedWidth: 240, collapsedWidth: 52 }}
              rightAside={{ mode: 'dock', open: scenarioVariant === 'expanded', expandedWidth: 220 }}
              leftAsideContent={
                <div style={{ padding: 16, height: '100%', background: 'var(--tr-container-bg-default-2)' }}>
                  Session history
                </div>
              }
              header={
                <div
                  className="visual-stage-row"
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid var(--tr-border-color-default)',
                    justifyContent: 'space-between',
                  }}
                >
                  <LayoutAsideToggle side="left" />
                  <span style={{ fontWeight: 600 }}>TinyRobot Layout</span>
                  <LayoutAsideToggle side="right" />
                </div>
              }
              main={
                <div style={{ padding: 20 }}>
                  <h3 style={{ margin: '0 0 8px' }}>Conversation workspace</h3>
                  <p style={{ margin: 0, color: 'var(--tr-text-secondary)' }}>
                    Desktop dual-panel layout visual baseline.
                  </p>
                </div>
              }
              footer={
                <div
                  style={{
                    padding: '12px 16px',
                    borderTop: '1px solid var(--tr-border-color-default)',
                    color: 'var(--tr-text-secondary)',
                    fontSize: 13,
                  }}
                >
                  Layout Footer
                </div>
              }
              rightAsideContent={
                <div style={{ padding: 16, height: '100%', background: 'var(--tr-container-bg-default-2)' }}>
                  Side panel
                </div>
              }
            />
          </section>
        ) : activeScenario === 'drag-overlay' && scenarioVariant === 'active' ? (
          <DragOverlayVisual />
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
