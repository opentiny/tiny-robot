import { LayoutProxyScrollbar } from '@opentiny/tiny-robot-react'
import { useState } from 'react'
export function LayoutProxyScrollbarScenario() {
  const [active, setActive] = useState<'A' | 'B'>('A')
  const [mounted, setMounted] = useState(true)
  const [a, setA] = useState<HTMLDivElement | null>(null)
  const [b, setB] = useState<HTMLDivElement | null>(null)
  const target = active === 'A' ? a : b
  return (
    <section aria-label="Proxy scrollbar contract">
      <button type="button" data-testid="scrollbar-switch" onClick={() => setActive('B')}>
        Use scroll area B
      </button>
      <button type="button" data-testid="scrollbar-unmount" onClick={() => setMounted((v) => !v)}>
        Toggle scrollbar mount
      </button>
      <output data-testid="scrollbar-active">{active}</output>
      <div style={{ display: 'flex', gap: 24 }}>
        <div
          style={
            {
              position: 'relative',
              width: 240,
              height: 240,
              '--scrollbar-block-inset': '0px',
              '--scrollbar-inline-end': '4px',
              '--scrollbar-thumb-inset': '0px',
              '--tr-layout-main-scrollbar-width': '8px',
              '--tr-layout-main-scrollbar-thumb-bg': '#888',
            } as React.CSSProperties
          }
        >
          <div
            ref={setA}
            data-testid="scroll-area-a"
            tabIndex={0}
            aria-label="Scroll area A"
            style={{ height: '100%', overflow: 'auto' }}
          >
            {Array.from({ length: 40 }, (_, i) => (
              <div key={i} style={{ height: 32 }}>
                Area A row {i + 1}
              </div>
            ))}
          </div>
          {mounted && <LayoutProxyScrollbar scrollTarget={target} />}
        </div>
        <div
          ref={setB}
          data-testid="scroll-area-b"
          tabIndex={0}
          aria-label="Scroll area B"
          style={{ width: 240, height: 240, overflow: 'auto' }}
        >
          {Array.from({ length: 60 }, (_, i) => (
            <div key={i} style={{ height: 32 }}>
              Area B row {i + 1}
            </div>
          ))}
        </div>
      </div>
      <p data-testid="scrollbar-selectable">Selectable content after scrollbar cleanup</p>
    </section>
  )
}
