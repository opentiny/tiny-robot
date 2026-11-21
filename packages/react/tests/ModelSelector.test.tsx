import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import React, { StrictMode, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TrModelSelector, type ReactModelSelectorOption } from '../src'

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
})
