// @vitest-environment node
import React from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { IconButton } from '@opentiny/tiny-robot-react/icon-button'
import { ThemeProvider, useTheme } from '@opentiny/tiny-robot-react/theme-provider'

function ThemedButton() {
  const { resolvedColorMode } = useTheme()!
  return <IconButton aria-label={resolvedColorMode} icon={<svg />} />
}

it('renders provider context and the native button without a DOM', () => {
  const html = renderToString(
    <React.StrictMode>
      <ThemeProvider colorMode="dark">
        <ThemedButton />
      </ThemeProvider>
    </React.StrictMode>,
  )
  expect(html).toContain('aria-label="dark"')
  expect(html).toContain('<svg')
})
