import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import React, { forwardRef, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TrModelSelector, type ReactModelSelectorOption } from '../src'

afterEach(() => {
  cleanup()
})

const ForwardRefIcon = forwardRef<SVGSVGElement, React.SVGProps<SVGSVGElement>>(function ForwardRefIcon(props, ref) {
  return (
    <svg ref={ref} data-testid="forward-ref-icon" {...props}>
      <circle cx="8" cy="8" r="6" />
    </svg>
  )
})

const MODELS: readonly ReactModelSelectorOption[] = [
  {
    id: 'alpha',
    label: 'Alpha model',
    description: 'Fast multimodal model',
    group: 'Team Alpha',
    icon: IconDeepseek,
    features: [
      { key: 'search', label: '搜索', type: 'switch', defaultValue: false },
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
    ],
  },
  {
    id: 'locked',
    label: 'Locked model',
    description: 'Unavailable',
    group: 'Team Alpha',
    disabled: true,
    icon: ForwardRefIcon,
  },
  {
    id: 'beta',
    label: 'Beta model',
    description: 'Reasoning model',
    group: 'Team Beta',
    icon: 'https://example.com/beta.svg',
  },
]

describe('TrModelSelector (React 18+)', () => {
  it('works under React.StrictMode for uncontrolled selection, feature fields, search, and IME guard', () => {
    const onChange = vi.fn()

    render(
      <React.StrictMode>
        <TrModelSelector
          models={MODELS}
          defaultValue="alpha"
          searchable
          placeholder="Choose model"
          searchPlaceholder="Search models"
          onChange={onChange}
        />
      </React.StrictMode>,
    )

    const trigger = screen.getByRole('button', { name: 'Alpha model' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')

    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    const listbox = screen.getByRole('listbox', { name: 'Choose model' })
    const search = screen.getByRole('combobox', { name: 'Search models' })
    expect(search.getAttribute('aria-controls')).toBe(listbox.id)

    // Toggle switch & select field
    const switchBtn = screen.getByRole('switch', { name: '搜索' })
    expect(switchBtn.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(switchBtn)
    expect(switchBtn.getAttribute('aria-checked')).toBe('true')

    const highBtn = screen.getByRole('button', { name: '高' })
    fireEvent.click(highBtn)
    expect(highBtn.getAttribute('aria-pressed')).toBe('true')

    // IME composition guard ignores Enter and Escape while composing
    const activeBefore = search.getAttribute('aria-activedescendant')
    const composingArrowDown = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
    Object.defineProperty(composingArrowDown, 'isComposing', { value: true })
    search.dispatchEvent(composingArrowDown)
    expect(search.getAttribute('aria-activedescendant')).toBe(activeBefore)

    const composingEscape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    Object.defineProperty(composingEscape, 'isComposing', { value: true })
    search.dispatchEvent(composingEscape)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    // Search filters options
    fireEvent.change(search, { target: { value: 'Reasoning' } })
    expect(screen.getAllByRole('option')).toHaveLength(1)

    // Select Beta closes panel
    fireEvent.click(screen.getByRole('option', { name: /Beta model/ }))
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByRole('button', { name: 'Beta model' })).toBeTruthy()
    expect(onChange).toHaveBeenCalledTimes(3)
  })

  it('respects controlled value/open and preserves locked UI on rejected updates', () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()

    function ControlledHost({ accept }: { accept: boolean }) {
      const [value, setValue] = useState<string | null>('alpha')
      const [open, setOpen] = useState(false)

      return (
        <div>
          <button type="button" data-testid="force-open" onClick={() => setOpen(true)}>
            Force Open
          </button>
          <TrModelSelector
            models={MODELS}
            value={value}
            open={open}
            onValueChange={(next) => {
              onValueChange(next)
              if (accept) setValue(next)
            }}
            onOpenChange={(next) => {
              onOpenChange(next)
              if (accept) setOpen(next)
            }}
          />
        </div>
      )
    }

    const { rerender } = render(
      <React.StrictMode>
        <ControlledHost accept={false} />
      </React.StrictMode>,
    )

    const trigger = screen.getByRole('button', { name: 'Alpha model' })
    fireEvent.click(trigger)
    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    // Force open while still rejecting model selection
    fireEvent.click(screen.getByTestId('force-open'))
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(screen.getByRole('option', { name: /Beta model/ }))
    expect(onValueChange).toHaveBeenCalledWith('beta')
    expect(screen.getByRole('button', { name: 'Alpha model' })).toBeTruthy()

    // Switch to accepting updates
    rerender(
      <React.StrictMode>
        <ControlledHost accept={true} />
      </React.StrictMode>,
    )
    fireEvent.click(screen.getByRole('option', { name: /Beta model/ }))
    expect(screen.getByRole('button', { name: 'Beta model' })).toBeTruthy()
  })

  it('supports contextual render props (trigger, header, item, empty, footer) with domain commands', () => {
    render(
      <React.StrictMode>
        <TrModelSelector
          models={MODELS}
          defaultValue="alpha"
          searchable
          closeOnSelect={false}
          searchPlaceholder="Search models"
          renderTrigger={({ text, open }) => (
            <span data-testid="custom-trigger">
              {text} ({open ? 'open' : 'closed'})
            </span>
          )}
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
          renderEmpty={({ query }) => <span data-testid="custom-empty">Empty:{query}</span>}
          renderFooter={({ values, setFeatureValue, close }) => (
            <div>
              <button
                type="button"
                data-testid="footer-toggle"
                onClick={() => setFeatureValue('search', values.search !== true)}
              >
                Search:{String(values.search)}
              </button>
              <button type="button" data-testid="footer-close" onClick={close}>
                Close
              </button>
            </div>
          )}
        />
      </React.StrictMode>,
    )

    const trigger = screen.getByRole('button', { name: 'Alpha model' })
    expect(screen.getByTestId('custom-trigger').textContent).toBe('Alpha model (closed)')
    fireEvent.click(trigger)
    expect(screen.getByTestId('custom-trigger').textContent).toBe('Alpha model (open)')
    expect(screen.getByTestId('custom-header').textContent).toBe('Alpha model:')

    const footerToggle = screen.getByTestId('footer-toggle')
    expect(footerToggle.textContent).toBe('Search:false')
    fireEvent.click(footerToggle)
    expect(footerToggle.textContent).toBe('Search:true')

    const search = screen.getByRole('combobox', { name: 'Search models' })
    fireEvent.change(search, { target: { value: 'missing' } })
    expect(screen.getByTestId('custom-header').textContent).toBe('Alpha model:missing')
    expect(screen.getByTestId('custom-empty').textContent).toBe('Empty:missing')

    fireEvent.click(screen.getByTestId('footer-close'))
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('handles keyboard navigation, disabled skipping, forwardRef/ReactElement icons, and unmount cleanup', () => {
    const { unmount } = render(
      <React.StrictMode>
        <TrModelSelector
          models={[...MODELS, { id: 'el-icon', label: 'Element icon', icon: <span data-testid="el-icon">E</span> }]}
          defaultValue="alpha"
          closeOnSelect={false}
          placeholder="Choose model"
        />
      </React.StrictMode>,
    )

    const trigger = screen.getByRole('button', { name: 'Alpha model' })
    fireEvent.keyDown(trigger, { key: 'Enter' })

    const listbox = screen.getByRole('listbox', { name: 'Choose model' })
    expect(screen.getByTestId('forward-ref-icon')).toBeTruthy()
    expect(screen.getByTestId('el-icon')).toBeTruthy()

    // ArrowDown skips locked -> beta
    fireEvent.keyDown(listbox, { key: 'ArrowDown' })
    fireEvent.keyDown(listbox, { key: 'Enter' })
    expect(screen.getByRole('button', { name: 'Beta model' })).toBeTruthy()

    // Home/End & Space selection
    fireEvent.keyDown(listbox, { key: 'Home' })
    fireEvent.keyDown(listbox, { key: ' ' })
    expect(screen.getByRole('button', { name: 'Alpha model' })).toBeTruthy()

    // Unmount cleanly removes portal
    unmount()
    expect(screen.queryByRole('listbox')).toBeNull()
  })
})
