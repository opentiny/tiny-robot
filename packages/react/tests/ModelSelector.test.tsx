import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import React, { StrictMode, Suspense, startTransition, useState } from 'react'
import { createPortal } from 'react-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TrModelSelector, useModelSelector, type ReactModelSelectorOption } from '../src'

afterEach(() => {
  cleanup()
})

const models: readonly ReactModelSelectorOption[] = [
  {
    id: 'alpha',
    label: 'Alpha model',
    description: 'Fast multimodal model',
    group: 'Team Alpha',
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
  { id: 'locked', label: 'Locked model', group: 'Team Alpha', disabled: true },
  { id: 'beta', label: 'Beta model', group: 'Team Beta' },
]

describe('React TrModelSelector (useSyncExternalStore + Render Props)', () => {
  it('works cleanly under React.StrictMode with multi-instance isolation and custom render props', () => {
    const onChangeA = vi.fn()
    const onChangeB = vi.fn()

    const { unmount } = render(
      <StrictMode>
        <TrModelSelector
          data-testid="instance-a"
          models={models}
          defaultValue="alpha"
          searchable
          searchPlaceholder="Search A"
          onChange={onChangeA}
          renderHeader={({ query, option }) => (
            <div data-testid="header-a">
              {option?.label}:{query}
            </div>
          )}
          renderItem={({ option, selected, highlighted }) => (
            <span>
              {option.label} {selected ? 'selected' : ''} {highlighted ? 'highlighted' : ''}
            </span>
          )}
          renderFooter={({ values, setFeatureValue, close }) => (
            <div>
              <button type="button" onClick={() => setFeatureValue('search', !values.search)}>
                Toggle Search ({String(values.search)})
              </button>
              <button type="button" onClick={close}>
                Close Footer
              </button>
            </div>
          )}
        />
        <TrModelSelector data-testid="instance-b" models={models} defaultValue="beta" onChange={onChangeB} />
      </StrictMode>,
    )

    const triggerA = screen.getByTestId('instance-a').querySelector('button')!
    const triggerB = screen.getByTestId('instance-b').querySelector('button')!

    expect(triggerA.getAttribute('aria-controls')).not.toBe(triggerB.getAttribute('aria-controls'))

    fireEvent.click(triggerA)
    expect(triggerA.getAttribute('aria-expanded')).toBe('true')
    expect(triggerB.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByTestId('header-a').textContent).toBe('Alpha model:')

    // Dynamic footer render prop executes setFeatureValue command
    fireEvent.click(screen.getByText('Toggle Search (false)'))
    expect(onChangeA).toHaveBeenCalledTimes(1)
    expect(onChangeB).not.toHaveBeenCalled()
    expect(screen.getByText('Toggle Search (true)')).toBeTruthy()

    // Dynamic footer render prop executes close command
    fireEvent.click(screen.getByText('Close Footer'))
    expect(triggerA.getAttribute('aria-expanded')).toBe('false')

    unmount()
  })

  it('respects controlled value/open and rejected updates synchronously', () => {
    const events: string[] = []

    function ControlledHarness() {
      const [val, setVal] = useState<string | null>('alpha')
      const [open, setOpen] = useState(false)
      return (
        <>
          <TrModelSelector
            data-testid="controlled"
            models={models}
            value={val}
            open={open}
            onValueChange={(next) => {
              events.push(`val:${next}`)
              setVal(next)
            }}
            onOpenChange={(next) => {
              events.push(`open:${next}`)
              setOpen(next)
            }}
          />
          <TrModelSelector
            data-testid="rejected"
            models={models}
            value="alpha"
            open={false}
            onOpenChange={(next) => events.push(`rejected-open:${next}`)}
          />
        </>
      )
    }

    render(<ControlledHarness />)

    const controlledTrigger = screen.getByTestId('controlled').querySelector('button')!
    fireEvent.click(controlledTrigger)
    expect(controlledTrigger.getAttribute('aria-expanded')).toBe('true')

    const betaOption = screen.getByRole('option', { name: /Beta model/ })
    fireEvent.click(betaOption)
    expect(controlledTrigger.textContent).toContain('Beta model')
    expect(controlledTrigger.getAttribute('aria-expanded')).toBe('false')

    const rejectedTrigger = screen.getByTestId('rejected').querySelector('button')!
    fireEvent.click(rejectedTrigger)
    expect(rejectedTrigger.getAttribute('aria-expanded')).toBe('false')
    expect(events).toEqual(['open:true', 'val:beta', 'open:false', 'rejected-open:true'])
  })

  it('does not loop infinitely when disabled transitions while controlled open is rejected (F002)', () => {
    function DisabledRejectedHarness() {
      const [disabled, setDisabled] = useState(false)
      const [rejectedLog, setRejectedLog] = useState<boolean[]>([])
      return (
        <>
          <button type="button" data-testid="disable-btn" onClick={() => setDisabled(true)}>
            Disable
          </button>
          <TrModelSelector
            data-testid="disabled-controlled"
            models={[...models]}
            open={true}
            disabled={disabled}
            onOpenChange={(next) => setRejectedLog((prev) => [...prev, next])}
          />
          <output data-testid="disabled-log">{JSON.stringify(rejectedLog)}</output>
        </>
      )
    }

    render(<DisabledRejectedHarness />)
    fireEvent.click(screen.getByTestId('disable-btn'))
    expect(screen.getByTestId('disabled-log').textContent).toBe('[false]')
  })

  it('does not let suspended concurrent transition overwrite committed callbacks (F005)', () => {
    let resolvePending!: () => void
    const pendingPromise = new Promise<void>((resolve) => {
      resolvePending = resolve
    })
    let shouldSuspend = false

    function SuspendingChild() {
      if (shouldSuspend) {
        throw pendingPromise
      }
      return null
    }

    const committedSpy = vi.fn()
    const pendingSpy = vi.fn()

    function ConcurrentHarness() {
      const [phase, setPhase] = useState<'committed' | 'pending'>('committed')
      const { store } = useModelSelector({
        models,
        onOpenChange: phase === 'committed' ? committedSpy : pendingSpy,
      })

      return (
        <div>
          <button
            type="button"
            data-testid="start-transition"
            onClick={() => {
              shouldSuspend = true
              startTransition(() => {
                setPhase('pending')
              })
            }}
          >
            Transition
          </button>
          <button type="button" data-testid="trigger-committed" onClick={() => store.requestOpen()}>
            Open
          </button>
          <Suspense fallback={<span>loading</span>}>
            <SuspendingChild />
          </Suspense>
        </div>
      )
    }

    render(<ConcurrentHarness />)
    act(() => {
      fireEvent.click(screen.getByTestId('start-transition'))
    })
    fireEvent.click(screen.getByTestId('trigger-committed'))
    expect(committedSpy).toHaveBeenCalledTimes(1)
    expect(pendingSpy).not.toHaveBeenCalled()

    shouldSuspend = false
    resolvePending()
  })

  it('syncs cleared query to header context when toggling searchable to false (F006)', () => {
    function SearchableToggleHarness() {
      const [searchable, setSearchable] = useState(true)
      return (
        <>
          <button type="button" data-testid="toggle-searchable" onClick={() => setSearchable((v) => !v)}>
            Toggle
          </button>
          <TrModelSelector
            data-testid="searchable-toggle"
            models={models}
            defaultValue="alpha"
            defaultOpen={true}
            searchable={searchable}
            renderHeader={({ query }) => <div data-testid="header-query">query:{query}</div>}
          />
        </>
      )
    }

    render(<SearchableToggleHarness />)
    const search = screen.getByRole('combobox')
    fireEvent.change(search, { target: { value: 'Beta' } })
    expect(screen.getByTestId('header-query').textContent).toBe('query:Beta')
    expect(screen.getAllByRole('option')).toHaveLength(1)

    fireEvent.click(screen.getByTestId('toggle-searchable'))
    expect(screen.getByTestId('header-query').textContent).toBe('query:')
    expect(screen.getAllByRole('option')).toHaveLength(3)
  })

  it('restores focus to trigger when parent programmatically closes controlled open panel (F009)', () => {
    function ControlledCloseFocusHarness() {
      const [open, setOpen] = useState(true)
      return (
        <>
          <button type="button" data-testid="close-from-parent" onClick={() => setOpen(false)}>
            Close
          </button>
          <TrModelSelector data-testid="focus-controlled" models={models} open={open} searchable />
        </>
      )
    }

    render(<ControlledCloseFocusHarness />)
    const search = screen.getByRole('combobox')
    search.focus()
    expect(document.activeElement).toBe(search)

    fireEvent.click(screen.getByTestId('close-from-parent'))
    const trigger = screen.getByTestId('focus-controlled').querySelector('button')!
    expect(document.activeElement).toBe(trigger)
  })

  it('renders ReactPortal icons safely without throwing Element type is invalid (F010)', () => {
    const portalTarget = document.createElement('div')
    document.body.appendChild(portalTarget)
    const portalIcon = createPortal(<span data-testid="portal-icon">P</span>, portalTarget)
    const portalModels: readonly ReactModelSelectorOption[] = [
      { id: 'portal', label: 'Portal Model', icon: portalIcon },
    ]

    render(<TrModelSelector data-testid="portal-selector" models={portalModels} defaultValue="portal" />)
    expect(screen.getByTestId('portal-selector').textContent).toContain('Portal Model')
    expect(portalTarget.querySelector('[data-testid="portal-icon"]')?.textContent).toBe('P')
    portalTarget.remove()
  })
})
