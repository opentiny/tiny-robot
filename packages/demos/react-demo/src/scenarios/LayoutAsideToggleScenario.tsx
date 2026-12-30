import { Layout, LayoutAsideToggle } from '@opentiny/tiny-robot-react'
import { useState } from 'react'
export function LayoutAsideToggleScenario() {
  const [calls, setCalls] = useState<unknown[]>([])
  const [submitCount, setSubmitCount] = useState(0)
  return (
    <form
      aria-label="Aside toggle contract"
      style={{ height: 360 }}
      onSubmit={(e) => {
        e.preventDefault()
        setSubmitCount((v) => v + 1)
      }}
    >
      <button type="button">Before toggles</button>
      <Layout
        mode="normal"
        leftAside={{ defaultOpen: false }}
        rightAside={{ defaultOpen: true }}
        onAsideOpenChange={(event) => setCalls((v) => [...v, event])}
        leftAsideContent={<div data-testid="toggle-left-content">Navigation content</div>}
        rightAsideContent={<div data-testid="toggle-right-content">Side panel content</div>}
        header={
          <>
            <LayoutAsideToggle side="left" />
            <LayoutAsideToggle side="right" />
            <LayoutAsideToggle side="left" disabled>
              Disabled navigation toggle
            </LayoutAsideToggle>
            <button type="button">After toggles</button>
          </>
        }
        main={
          <LayoutAsideToggle side="left">
            {(open) => <span data-testid="toggle-slot-state">{open ? 'open' : 'closed'}</span>}
          </LayoutAsideToggle>
        }
      />
      <output data-testid="toggle-calls">{JSON.stringify(calls)}</output>
      <output data-testid="toggle-submit-count">{submitCount}</output>
    </form>
  )
}
