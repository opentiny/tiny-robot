import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { IconButton } from '@opentiny/tiny-robot-react/icon-button'
import { ThemeProvider, useTheme } from '@opentiny/tiny-robot-react/theme-provider'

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
