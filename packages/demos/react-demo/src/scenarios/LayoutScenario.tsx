import { Layout, LayoutAsideToggle, ModelSelector } from '@opentiny/tiny-robot-react'
import { useState } from 'react'

export function LayoutScenario() {
  const params = new URLSearchParams(window.location.search)
  const [mode, setMode] = useState<'normal' | 'floating'>(params.get('variant') === 'floating' ? 'floating' : 'normal')
  const [mounted, setMounted] = useState(true)
  const [accept, setAccept] = useState(false)
  const [leftOpen, setLeftOpen] = useState(false)
  const [selected, setSelected] = useState('first')
  const [calls, setCalls] = useState<unknown[]>([])
  const record = (value: unknown) => setCalls((items) => [...items, value])
  return (
    <section aria-label="Layout contract" style={{ minHeight: 1200 }}>
      <button type="button" onClick={() => setAccept(true)}>
        Accept sidebar requests
      </button>
      <button type="button" onClick={() => setLeftOpen((value) => !value)}>
        Toggle left sidebar from host
      </button>
      <button type="button" onClick={() => setMode((value) => (value === 'normal' ? 'floating' : 'normal'))}>
        Toggle Layout mode
      </button>
      <button type="button" data-testid="layout-unmount" onClick={() => setMounted((value) => !value)}>
        Toggle Layout mount
      </button>
      <div
        id="layout-explicit-overlay"
        data-testid="layout-explicit-overlay"
        style={{ position: 'relative', zIndex: 10000 }}
      />
      <div style={{ height: 360, width: '100%' }}>
        {mounted && (
          <Layout
            mode={mode}
            data-testid="layout-surface"
            leftAside={mode === 'normal' ? { open: leftOpen, expandedWidth: 180, minExpandedWidth: 140 } : undefined}
            rightAside={
              mode === 'normal' ? { defaultOpen: true, expandedWidth: 180, minExpandedWidth: 140 } : undefined
            }
            defaultFloatingState={{ placement: 'top-left', offsetX: 80, offsetY: 120, width: 420, height: 340 }}
            floatingOptions={{ resizable: true, minWidth: 320, minHeight: 240 }}
            leftAsideContent={<div data-testid="layout-left-content">Left navigation</div>}
            rightAsideContent={<div data-testid="layout-right-content">Right panel</div>}
            header={
              <div style={{ height: 52, display: 'flex', gap: 16, alignItems: 'center', padding: '0 20px' }}>
                {mode === 'normal' && (
                  <>
                    <LayoutAsideToggle side="left">
                      {(open) => <span data-testid="layout-left-state">{open ? 'Left open' : 'Left closed'}</span>}
                    </LayoutAsideToggle>
                    <LayoutAsideToggle side="right">
                      {(open) => <span data-testid="layout-right-state">{open ? 'Right open' : 'Right closed'}</span>}
                    </LayoutAsideToggle>
                  </>
                )}
                <ModelSelector
                  value={selected}
                  models={[
                    { id: 'first', label: 'First model' },
                    { id: 'second', label: 'Second model' },
                  ]}
                  onValueChange={setSelected}
                  appendTo={params.get('appendTo') ?? undefined}
                  data-testid="layout-model-selector"
                />
              </div>
            }
            main={
              <div
                data-testid="layout-inner-scroll"
                tabIndex={0}
                aria-label="Layout messages"
                style={{ height: '100%', overflow: 'auto', overscrollBehavior: 'contain' }}
              >
                {Array.from({ length: 50 }, (_, i) => (
                  <div key={i} style={{ height: 32, paddingInline: 20, boxSizing: 'border-box' }}>
                    Message {i + 1}
                  </div>
                ))}
              </div>
            }
            footer={<div style={{ height: 24 }}>Layout footer</div>}
            onAsideOpenChange={(detail) => record(['aside-open-change', detail])}
            onLeftAsideOpenChange={(detail) => {
              record(['left-aside-open-change', detail])
              if (accept) setLeftOpen(detail.open)
            }}
            onRightAsideOpenChange={(detail) => record(['right-aside-open-change', detail])}
            onFloatingDragStart={(detail) => record(['drag-start', detail])}
            onFloatingDrag={(detail) => record(['drag', detail])}
            onFloatingDragEnd={(detail) => record(['drag-end', detail])}
            onFloatingResizeStart={(detail) => record(['resize-start', detail])}
            onFloatingResize={(detail) => record(['resize', detail])}
            onFloatingResizeEnd={(detail) => record(['resize-end', detail])}
          />
        )}
      </div>
      <output data-testid="layout-calls">{JSON.stringify(calls)}</output>
      <output data-testid="layout-selected">{selected}</output>
    </section>
  )
}
