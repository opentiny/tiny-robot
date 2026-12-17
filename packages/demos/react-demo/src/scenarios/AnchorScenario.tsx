import { Anchor } from '@opentiny/tiny-robot-react/anchor'
import { useState } from 'react'

const items = [
  { id: 'overview', label: 'Overview' },
  { id: 'details', label: 'Details' },
  { id: 'summary', label: 'Summary' },
]
const options = { placeholder: 'Find a section', clearOnCollapse: true }

export function AnchorScenario() {
  const auto = new URLSearchParams(window.location.search).get('mode') === 'hover'
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const [mounted, setMounted] = useState(true)
  const [expanded, setExpanded] = useState(true)
  const [locked, setLocked] = useState(false)
  const [attempted, setAttempted] = useState('')
  const [selection, setSelection] = useState<string[]>([])

  return (
    <section aria-label="Anchor sample">
      <button onClick={() => setExpanded(!expanded)}>Toggle directory</button>
      <button onClick={() => setLocked(!locked)}>Toggle controlled values</button>
      <button data-testid="anchor-unmount" onClick={() => setMounted(false)}>
        Unmount directory
      </button>
      <output data-testid="anchor-selection">{selection.join(',')}</output>
      <output data-testid="anchor-query-request">{attempted}</output>
      <div style={{ position: 'relative', height: 250, maxWidth: 560 }}>
        <div ref={setContainer} data-testid="anchor-content" style={{ height: '100%', overflow: 'auto' }}>
          {items.map((item) => (
            <section key={item.id} data-anchor-id={item.id} style={{ height: 250 }}>
              <h2>{item.label}</h2>
            </section>
          ))}
        </div>
        {mounted && (
          <Anchor
            items={items}
            scrollContainer={container}
            expandTrigger={auto ? 'hover' : 'manual'}
            expanded={expanded}
            activeId={locked ? 'overview' : undefined}
            searchQuery={locked ? '' : undefined}
            searchOptions={options}
            targetFeedbackClass="anchor-sample-feedback"
            targetFeedbackDuration={30000}
            onSearchQueryChange={setAttempted}
            onSelect={(item) => setSelection((ids) => [...ids, item.id])}
            renderItem={({ item, active, segments }) => (
              <span data-testid={`anchor-row-${item.id}`} data-active={active}>
                {segments.map((segment, index) =>
                  segment.highlighted ? <mark key={index}>{segment.text}</mark> : segment.text,
                )}
              </span>
            )}
            renderMarker={({ item }) => <span data-testid={`anchor-marker-${item.id}`}>•</span>}
            renderSearch={({ searchQuery, setSearchQuery, searchOptions }) => (
              <input
                type="search"
                aria-label={searchOptions.placeholder}
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.currentTarget.value)}
              />
            )}
            empty="No sections found"
          />
        )}
      </div>
    </section>
  )
}
