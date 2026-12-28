import React from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { IconButton } from '@opentiny/tiny-robot-react/icon-button'
import { ThemeProvider, useTheme } from '@opentiny/tiny-robot-react/theme-provider'

afterEach(cleanup)

function ToggleTheme() {
  const theme = useTheme()!
  return <IconButton aria-label={theme.resolvedColorMode} icon={<svg />} onClick={theme.toggleColorMode} />
}

it('keeps the committed color mode when the parent declines an update in StrictMode', () => {
  const changes: string[] = []
  const requests: string[] = []
  const storage = {
    getItem: () => '{"colorMode":"dark"}',
    setItem: (_key: string, value: string) => changes.push(value),
  }
  const tree = (colorMode: 'light' | 'dark') => (
    <React.StrictMode>
      <div id="react-theme-target">
        <ThemeProvider
          colorMode={colorMode}
          targetElement="#react-theme-target"
          storage={storage}
          onColorModeChange={(value) => requests.push(value)}
        >
          <ToggleTheme />
        </ThemeProvider>
      </div>
    </React.StrictMode>
  )
  const { rerender } = render(tree('light'))
  fireEvent.click(screen.getByRole('button', { name: 'light' }))
  expect(screen.getByRole('button').getAttribute('aria-label')).toBe('light')
  expect(requests).toEqual(['dark'])
  expect(changes).toEqual([])

  rerender(tree('dark'))
  expect(screen.getByRole('button').getAttribute('aria-label')).toBe('dark')
  expect(changes.map((value) => JSON.parse(value))).toEqual([{ colorMode: 'dark' }])
})

it('keeps the selected mode when Suspense reconnects layout effects', () => {
  const pending = new Promise(() => {})
  function Content({ hidden }: { hidden: boolean }) {
    if (hidden) throw pending
    return <ToggleTheme />
  }
  const tree = (hidden: boolean) => (
    <React.StrictMode>
      <React.Suspense fallback="Loading">
        <ThemeProvider defaultColorMode="light">
          <Content hidden={hidden} />
        </ThemeProvider>
      </React.Suspense>
    </React.StrictMode>
  )
  const { rerender } = render(tree(false))
  fireEvent.click(screen.getByRole('button', { name: 'light' }))
  rerender(tree(true))
  expect(screen.getByText('Loading')).toBeTruthy()
  rerender(tree(false))
  expect(screen.getByRole('button').getAttribute('aria-label')).toBe('dark')
  expect(document.documentElement.dataset.trColorMode).toBe('dark')
})

it('combines child layout updates with stored fields on mount', () => {
  function Consumer() {
    const { setColorMode, theme, colorMode } = useTheme()!
    React.useLayoutEffect(() => setColorMode('dark'), [])
    return (
      <output>
        {theme}/{colorMode}
      </output>
    )
  }
  localStorage.setItem('mount', '{"theme":"forest"}')
  render(
    <ThemeProvider defaultColorMode="light" storage={localStorage} storageKey="mount">
      <Consumer />
    </ThemeProvider>,
  )
  expect(screen.getByRole('status').textContent).toBe('forest/dark')
  expect(document.documentElement.dataset.trColorMode).toBe('dark')
  expect(JSON.parse(localStorage.getItem('mount')!)).toEqual({ theme: 'forest', colorMode: 'dark' })
})

it('applies batched uncontrolled commands in order and restores the committed values', () => {
  function Consumer() {
    const { theme, colorMode, setTheme, setColorMode, toggleColorMode } = useTheme()!
    return (
      <>
        <output>
          {theme}/{colorMode}
        </output>
        <button
          onClick={() => {
            setTheme('forest')
            setTheme('ocean')
            setColorMode('dark')
            setColorMode('light')
          }}
        >
          Restore
        </button>
        <button
          onClick={() => {
            toggleColorMode()
            toggleColorMode()
          }}
        >
          Toggle twice
        </button>
      </>
    )
  }
  localStorage.setItem('batch', '{"theme":"ocean","colorMode":"light"}')
  const tree = (
    <React.StrictMode>
      <ThemeProvider storage={localStorage} storageKey="batch">
        <Consumer />
      </ThemeProvider>
    </React.StrictMode>
  )
  const { unmount } = render(tree)
  for (const name of ['Restore', 'Toggle twice']) {
    fireEvent.click(screen.getByRole('button', { name }))
    expect(screen.getByRole('status').textContent).toBe('ocean/light')
    expect(document.documentElement.dataset.trColorMode).toBe('light')
    expect(document.documentElement.dataset.trTheme).toBe('ocean')
  }
  unmount()
  render(tree)
  expect(screen.getByRole('status').textContent).toBe('ocean/light')
})

it('keeps working during a storage quota error and persists subsequent changes', () => {
  let full = true
  const storage = {
    getItem: (key: string) => localStorage.getItem(key),
    setItem(key: string, value: string) {
      if (full) throw new DOMException('Storage full', 'QuotaExceededError')
      localStorage.setItem(key, value)
    },
  }
  render(
    <ThemeProvider defaultColorMode="light" storage={storage} storageKey="quota">
      <ToggleTheme />
    </ThemeProvider>,
  )
  for (const mode of ['dark', 'light', 'dark']) {
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByRole('button').getAttribute('aria-label')).toBe(mode)
    expect(document.documentElement.dataset.trColorMode).toBe(mode)
    if (mode === 'light') full = false
  }
  expect(JSON.parse(localStorage.getItem('quota')!)).toEqual({ colorMode: 'dark' })
})

it('keeps suspended theme changes out of urgent color updates until the transition commits', async () => {
  const changes: string[] = []
  let resume!: () => void
  const pending = new Promise<void>((resolve) => {
    resume = resolve
  })
  let loading = true
  function Consumer() {
    const [next, setNext] = React.useState(false)
    const { theme, colorMode, setTheme, toggleColorMode } = useTheme()!
    if (next && loading) throw pending
    return (
      <>
        <button
          onClick={() =>
            React.startTransition(() => {
              setNext(true)
              setTheme('forest')
            })
          }
        >
          Next
        </button>
        <button onClick={toggleColorMode}>Toggle</button>
        <output>
          {next ? 'detail' : 'home'}/{theme}/{colorMode}
        </output>
      </>
    )
  }
  localStorage.setItem('transition', '{"theme":"ocean","colorMode":"light"}')
  render(
    <React.StrictMode>
      <React.Suspense fallback="Loading">
        <ThemeProvider storage={localStorage} storageKey="transition" onThemeChange={(theme) => changes.push(theme)}>
          <Consumer />
        </ThemeProvider>
      </React.Suspense>
    </React.StrictMode>,
  )
  const check = (page: string, theme: string) => {
    expect(screen.getByRole('status').textContent).toBe(`${page}/${theme}/dark`)
    expect(document.documentElement.dataset.trTheme).toBe(theme)
    expect(document.documentElement.dataset.trColorMode).toBe('dark')
    expect(JSON.parse(localStorage.getItem('transition')!)).toEqual({ theme, colorMode: 'dark' })
  }
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
  check('home', 'ocean')
  expect(changes).toEqual([])
  await act(async () => {
    loading = false
    resume()
    await pending
  })
  check('detail', 'forest')
  expect(changes).toEqual(['forest'])
})

it.each([
  ['auto', 'light'],
  ['light', 'dark'],
  ['dark', 'light'],
])('toggles the initial %s preference against a dark system in a child layout effect', (initial, expected) => {
  const query = Object.assign(new EventTarget(), { matches: true })
  vi.stubGlobal('matchMedia', () => query)
  function Consumer() {
    const { toggleColorMode } = useTheme()!
    React.useLayoutEffect(() => toggleColorMode(), [])
    return <ToggleTheme />
  }
  try {
    localStorage.setItem('first-toggle', JSON.stringify({ colorMode: initial }))
    const tree = (initialize: boolean) => (
      <ThemeProvider storage={localStorage} storageKey="first-toggle">
        {initialize ? <Consumer /> : <ToggleTheme />}
      </ThemeProvider>
    )
    const { unmount } = render(tree(true))
    expect(screen.getByRole('button').getAttribute('aria-label')).toBe(expected)
    expect(document.documentElement.dataset.trColorMode).toBe(expected)
    expect(JSON.parse(localStorage.getItem('first-toggle')!)).toEqual({ colorMode: expected })
    unmount()
    render(tree(false))
    expect(screen.getByRole('button').getAttribute('aria-label')).toBe(expected)
  } finally {
    vi.unstubAllGlobals()
  }
})
