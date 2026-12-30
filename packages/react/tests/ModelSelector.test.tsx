import { IconDeepseek } from '@opentiny/tiny-robot-svgs/react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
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

    // IME composition guard ignores ArrowDown and Escape without canceling default IME actions
    const activeBefore = search.getAttribute('aria-activedescendant')
    const composingArrowDown = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
    Object.defineProperty(composingArrowDown, 'isComposing', { value: true })
    search.dispatchEvent(composingArrowDown)
    expect(composingArrowDown.defaultPrevented).toBe(false)
    expect(search.getAttribute('aria-activedescendant')).toBe(activeBefore)

    const composingEscape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    Object.defineProperty(composingEscape, 'isComposing', { value: true })
    search.dispatchEvent(composingEscape)
    expect(composingEscape.defaultPrevented).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    // Non-composing ArrowDown consumes the event and advances highlight
    const nonComposingArrowDown = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
    act(() => {
      search.dispatchEvent(nonComposingArrowDown)
    })
    expect(nonComposingArrowDown.defaultPrevented).toBe(true)
    expect(search.getAttribute('aria-activedescendant')).not.toBe(activeBefore)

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

  it('commits the live store highlight when ArrowDown and Enter fire in the same act batch', () => {
    const onValueChange = vi.fn()
    const { unmount } = render(
      <TrModelSelector models={MODELS} defaultValue="alpha" defaultOpen onValueChange={onValueChange} />,
    )

    const trigger = screen.getByRole('button', { name: 'Alpha model' })
    const listbox = screen.getByRole('listbox')

    act(() => {
      listbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      listbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledWith('beta')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByRole('button', { name: 'Beta model' })).toBeTruthy()
    unmount()
  })

  it('uses the actual portal document when clearing a rejected close intent', () => {
    const frame = document.createElement('iframe')
    document.body.appendChild(frame)
    const frameDoc = frame.contentDocument!
    const onOpenChange = vi.fn()
    const renderSelector = (open: boolean) => (
      <TrModelSelector
        models={MODELS}
        defaultValue="alpha"
        open={open}
        onOpenChange={onOpenChange}
        appendTo={frameDoc.body}
        renderHeader={() => (
          <>
            <button type="button" data-testid="frame-first">
              First
            </button>
            <button type="button" data-testid="frame-second">
              Second
            </button>
          </>
        )}
      />
    )
    const view = render(renderSelector(true))
    try {
      const trigger = screen.getByRole('button', { name: 'Alpha model' })
      const first = frameDoc.querySelector<HTMLElement>('[data-testid="frame-first"]')!
      const second = frameDoc.querySelector<HTMLElement>('[data-testid="frame-second"]')!
      act(() => first.focus())
      expect(frameDoc.activeElement).toBe(first)
      fireEvent.keyDown(first, { key: 'Escape' })
      expect(onOpenChange).toHaveBeenCalledWith(false)
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      act(() => second.focus())
      expect(frameDoc.activeElement).toBe(second)
      act(() => second.blur())
      view.rerender(renderSelector(false))
      expect(document.activeElement).not.toBe(trigger)
    } finally {
      view.unmount()
      frame.remove()
    }
  })

  it('wraps Fragment icons, resolves newly mounted appendTo targets, recovers from throwing close callbacks, and warns on mode switches', () => {
    // 1. Fragment icon gets wrapped with className + aria-hidden
    const { unmount } = render(
      <TrModelSelector
        models={[
          {
            id: 'frag',
            label: 'Frag model',
            icon: (
              <>
                <svg data-testid="frag-svg">
                  <title>Provider</title>
                </svg>
              </>
            ),
          },
        ]}
        defaultValue="frag"
      />,
    )
    const fragSvg = screen.getByTestId('frag-svg')
    expect(fragSvg.parentElement?.className).toContain('tr-model-selector__trigger-icon')
    expect(fragSvg.parentElement?.getAttribute('aria-hidden')).toBe('true')
    unmount()

    // 2. appendTo targeting a host mounted in the same render resolves after DOM commit
    function DynamicAppendHost({ mountHost }: { mountHost: boolean }) {
      return (
        <div>
          <TrModelSelector
            models={MODELS}
            defaultValue="alpha"
            defaultOpen
            appendTo={mountHost ? '#dynamic-panel-host' : undefined}
          />
          {mountHost ? <div id="dynamic-panel-host" data-testid="dynamic-host" /> : null}
        </div>
      )
    }
    const dynamicView = render(<DynamicAppendHost mountHost={false} />)
    dynamicView.rerender(<DynamicAppendHost mountHost={true} />)
    const hostEl = screen.getByTestId('dynamic-host')
    expect(hostEl.querySelector('[role="listbox"]')).toBeTruthy()
    dynamicView.unmount()

    // 3. Throwing onOpenChange(false) releases close guard so subsequent Escape works
    let shouldThrow = true
    const onOpenChange = vi.fn(() => {
      if (shouldThrow) {
        throw new Error('close failed')
      }
    })
    const guardedView = render(
      <TrModelSelector models={MODELS} defaultValue="alpha" open={true} onOpenChange={onOpenChange} />,
    )
    const listbox = screen.getByRole('listbox')
    const suppressExpectedError = (event: ErrorEvent) => {
      if (event.error instanceof Error && event.error.message === 'close failed') {
        event.preventDefault()
      }
    }
    window.addEventListener('error', suppressExpectedError)
    try {
      fireEvent.keyDown(listbox, { key: 'Escape' })
    } finally {
      window.removeEventListener('error', suppressExpectedError)
    }
    shouldThrow = false
    fireEvent.keyDown(listbox, { key: 'Escape' })
    expect(onOpenChange).toHaveBeenCalledTimes(2)
    guardedView.unmount()

    // 3b. Uncontrolled outside-click close whose onOpenChange(false) throws preserves restoreFocus=false
    const throwingUncontrolledClose = vi.fn((nextOpen: boolean) => {
      if (!nextOpen) {
        throw new Error('uncontrolled close failed')
      }
    })
    const uncontrolledView = render(
      <div>
        <button type="button" data-testid="outside-btn">
          Outside
        </button>
        <TrModelSelector
          models={MODELS}
          defaultValue="alpha"
          defaultOpen
          searchable
          onOpenChange={throwingUncontrolledClose}
        />
      </div>,
    )
    const uncontrolledTrigger = screen.getByRole('button', { name: 'Alpha model' })
    const searchInput = screen.getByRole('combobox')
    searchInput.focus()
    expect(document.activeElement).toBe(searchInput)
    const outsideBtn = screen.getByTestId('outside-btn')
    const suppressUncontrolledError = (event: ErrorEvent) => {
      if (event.error instanceof Error && event.error.message === 'uncontrolled close failed') {
        event.preventDefault()
      }
    }
    window.addEventListener('error', suppressUncontrolledError)
    try {
      fireEvent.pointerDown(outsideBtn)
    } finally {
      window.removeEventListener('error', suppressUncontrolledError)
    }
    expect(uncontrolledTrigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).not.toBe(uncontrolledTrigger)
    uncontrolledView.unmount()

    // 4. Switching uncontrolled -> controlled open warns once in dev
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const modeView = render(<TrModelSelector models={MODELS} defaultValue="alpha" />)
    modeView.rerender(<TrModelSelector models={MODELS} defaultValue="alpha" open={true} />)
    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(warnSpy.mock.calls[0][0]).toContain('open')
    warnSpy.mockRestore()
    modeView.unmount()
  })

  it('selects latest store highlight on same-tick ArrowDown+Enter, does not leak focusable onto HTML icons, tracks focusout, and allows same-tick close retries', () => {
    // 1. HTML element icon does not receive SVG-only focusable="false"
    const iconView = render(
      <TrModelSelector
        models={[{ id: 'html-icon', label: 'HTML icon', icon: <span data-testid="html-span-icon">H</span> }]}
        defaultValue="html-icon"
      />,
    )
    const spanIcon = screen.getByTestId('html-span-icon')
    expect(spanIcon.getAttribute('aria-hidden')).toBe('true')
    expect(spanIcon.hasAttribute('focusable')).toBe(false)
    iconView.unmount()

    // 2. Same-tick ArrowDown + Enter selects newly highlighted option (beta), not stale render closure (alpha)
    const onValueChange = vi.fn()
    const kbView = render(
      <TrModelSelector models={MODELS} defaultValue="alpha" defaultOpen onValueChange={onValueChange} />,
    )
    const kbListbox = screen.getByRole('listbox')
    act(() => {
      kbListbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      kbListbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })
    expect(onValueChange).toHaveBeenCalledWith('beta')
    kbView.unmount()

    // 3. Controlled close rejection allows immediate same-tick retry and focusout prevents focus theft on programmatic close
    const onOpenChange = vi.fn()
    const ctrlView = render(
      <div>
        <button type="button" data-testid="outside-el">
          Outside
        </button>
        <TrModelSelector models={MODELS} defaultValue="alpha" open={true} searchable onOpenChange={onOpenChange} />
      </div>,
    )
    const ctrlTrigger = screen.getByRole('button', { name: 'Alpha model' })
    const ctrlSearch = screen.getByRole('combobox')
    ctrlSearch.focus()
    expect(document.activeElement).toBe(ctrlSearch)

    // Same-tick double Escape while controlled open rejects both emits twice
    fireEvent.keyDown(ctrlSearch, { key: 'Escape' })
    fireEvent.keyDown(ctrlSearch, { key: 'Escape' })
    expect(onOpenChange).toHaveBeenCalledTimes(2)

    // Focus back inside clears previous close intent, then blur/focusout to null (non-focusable background)
    fireEvent.focusIn(ctrlSearch)
    ctrlSearch.blur()
    fireEvent.focusOut(ctrlSearch, { relatedTarget: null })

    // Programmatic controlled close after focus left floating must not steal focus back to trigger
    ctrlView.rerender(
      <div>
        <button type="button" data-testid="outside-el">
          Outside
        </button>
        <TrModelSelector models={MODELS} defaultValue="alpha" open={false} searchable onOpenChange={onOpenChange} />
      </div>,
    )
    expect(document.activeElement).not.toBe(ctrlTrigger)
    ctrlView.unmount()
  })
})
