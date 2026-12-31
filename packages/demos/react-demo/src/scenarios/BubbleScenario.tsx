import { useRef, useState } from 'react'
import {
  Bubble,
  BubbleList,
  BubbleProvider,
  BubbleRenderers,
  type BubbleBoxProps,
  type BubbleContentProps,
  type BubbleListHandle,
} from '@opentiny/tiny-robot-react/bubble'
import {
  draftGroups,
  drafts,
  guarded,
  toolResults,
  list,
  parts,
  preview,
  photo,
  illustrated,
  selectParts,
  nextBatch,
} from '../../../bubble-data'

function PlainBox({ children }: BubbleBoxProps) {
  return <section>{children}</section>
}
function Draft({ message, emit }: BubbleContentProps) {
  return (
    <div>
      <input aria-label={message.name} />
      <button onClick={() => emit({ name: 'confirm', payload: message.name })}>Confirm {message.name}</button>
    </div>
  )
}
function Save({ attributes, emit }: BubbleContentProps) {
  return (
    <button onClick={() => emit({ name: 'state:update', payload: { key: 'saved', value: true } })}>
      Save {String(attributes.label)}
    </button>
  )
}
function Reminder({ message, emit }: BubbleContentProps) {
  return <button onClick={() => emit({ name: 'remind', payload: message.id })}>Remind me</button>
}

export function BubbleScenario() {
  const [visible, setVisible] = useState(true)
  const [reversed, reverse] = useState(false)
  const [events, record] = useState<string[]>([])
  const [pending, setPending] = useState(true)
  const [override, setOverride] = useState(true)
  const [change, setChange] = useState('')
  const [step, setStep] = useState(0)
  const [event, setEvent] = useState('')
  const [transcript, append] = useState('Update\n'.repeat(16))
  const archive = useRef<BubbleListHandle>(null)
  const messages = [{ role: 'assistant', content: transcript }]
  return (
    <>
      <button data-testid="bubble-host-toggle" onClick={() => setVisible(!visible)}>
        {visible ? 'Close' : 'Open'} conversation
      </button>
      {visible && (
        <div data-testid="bubble-host-content">
          <section className="demo-card">
            <button onClick={() => reverse(true)}>Reorder drafts</button>
            <BubbleList
              data-testid="bubble-drafts"
              messages={drafts}
              groupStrategy={(items) => draftGroups(items, reversed)}
              roleConfigs={{ assistant: { fallbackContentRenderer: Draft } }}
              onBubbleEvent={({ payload, messageIndex }) =>
                record((prev) => [...prev, [payload, messageIndex].join(':')])
              }
              renderAfter={({ role, messageIndexes }) => (
                <span data-testid="draft-indexes" data-role={role}>
                  {messageIndexes.join(',')}
                </span>
              )}
            />
            <output data-testid="draft-events">{events.join(',')}</output>
          </section>
          <section className="demo-card">
            <button onClick={() => setOverride(false)}>Use default rules</button>
            <button onClick={() => setPending(false)}>Finish parts</button>
            <BubbleProvider
              contentAttributes={{ label: 'base' }}
              errorRenderer={BubbleRenderers.Error}
              contentRendererMatches={
                override
                  ? [{ find: (_, __, i) => i === 0, priority: -2, renderer: Save, attributes: { label: 'override' } }]
                  : []
              }
            >
              <BubbleList
                data-testid="bubble-parts"
                messages={parts(pending)}
                groupStrategy={selectParts}
                contentRenderMode="split"
                onStateChange={({ key, value, messageIndex, contentIndex }) =>
                  setChange([key, value, messageIndex, contentIndex].join(':'))
                }
                renderContentFooter={({ contentIndex }) => <small data-testid="part-footer">{contentIndex}</small>}
              />
            </BubbleProvider>
            <output data-testid="part-change">{change}</output>
            <button onClick={() => setStep(1)}>Load preview</button>
            <button onClick={() => setStep(2)}>Retry preview</button>
            <Bubble data-testid="bubble-image" message={preview(step)} contentRenderMode="split" />
            <Bubble message={photo} data-testid="photo" />
            <Bubble
              message={illustrated}
              data-testid="illustrated"
              renderContentFooter={() => <Bubble message={photo} data-testid="nested-photo" />}
            />
          </section>
          <section className="demo-card">
            <BubbleProvider
              contentRendererMatches={[{ find: (_, item) => item.type === 'reminder', renderer: Reminder }]}
            >
              <BubbleList
                data-testid="bubble-list-messages"
                messages={list}
                roleConfigs={{ internal: { hidden: true }, user: { placement: 'end' } }}
                onBubbleEvent={({ name, payload, messageIndex, contentIndex }) =>
                  setEvent([name, payload, messageIndex, contentIndex].join(':'))
                }
                renderContentFooter={({ role, messageIndexes }) => (
                  <span data-testid="bubble-list-footer">
                    {role}:{messageIndexes.join(',')}
                  </span>
                )}
              />
            </BubbleProvider>
            <output data-testid="bubble-list-event">{event}</output>
          </section>
          <section className="demo-card">
            <BubbleList
              data-testid="guarded"
              messages={guarded}
              fallbackRole="internal"
              roleConfigs={{ internal: { hidden: true }, assistant: { fallbackContentRenderer: Draft } }}
              onBubbleEvent={({ messageIndex }) => setEvent(String(messageIndex))}
            />
            <BubbleList data-testid="tool-results" messages={toolResults} groupStrategy="consecutive" />
            <BubbleList data-testid="mixed-results" messages={toolResults} />
            <BubbleProvider errorRenderer={BubbleRenderers.Error}>
              <Bubble message={{ role: 'tool', state: { error: 'Lookup failed' } }} />
            </BubbleProvider>
            <Bubble message={{ role: 'tool' }} renderContentFooter={() => <small>Lookup complete</small>} />
            <Bubble
              placement="end"
              message={{ content: 'Outer' }}
              renderAfter={() => (
                <Bubble avatar={<span>AI</span>} message={{ content: 'Custom' }} fallbackBoxRenderer={PlainBox} />
              )}
            />
          </section>
          <section className="demo-card">
            <button onClick={() => append(transcript + 'Next update\n'.repeat(4))}>Append updates</button>
            <button onClick={() => archive.current?.scrollToBottom()}>Go to latest</button>
            <button
              onClick={async () => {
                const batch = await nextBatch()
                append((prev) => prev + batch)
                await archive.current?.scrollToBottom()
              }}
            >
              Append and jump
            </button>
            <BubbleList data-testid="bubble-scroll-live" style={{ height: 140 }} autoScroll messages={messages} />
            <BubbleList data-testid="bubble-scroll-archive" style={{ height: 140 }} ref={archive} messages={messages} />
          </section>
        </div>
      )}
    </>
  )
}
