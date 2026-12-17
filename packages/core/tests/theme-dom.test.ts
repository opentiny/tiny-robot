import { expect, it } from 'vitest'
import { applyThemeToTarget, subscribeToSystemColorMode } from '../src/dom'
import type { ResolvedColorMode } from '../src'

it('applies the selected theme to the requested target', () => {
  const attrs = new Map<string, string>()
  const document = {
    querySelector: (selector: string) => (selector === '#nested' ? { setAttribute: attrs.set.bind(attrs) } : null),
  } as unknown as Document

  applyThemeToTarget(document, '#nested', 'forest', 'dark')
  expect(Object.fromEntries(attrs)).toEqual({ 'data-tr-theme': 'forest', 'data-tr-color-mode': 'dark' })
})

it('reports system changes for the lifetime of the subscription', () => {
  const query = Object.assign(new EventTarget(), { matches: true })
  const view = { matchMedia: () => query as MediaQueryList }
  const modes: ResolvedColorMode[] = []
  const stop = subscribeToSystemColorMode(view, (value) => modes.push(value))

  query.dispatchEvent(Object.assign(new Event('change'), { matches: false }))
  expect(modes).toEqual(['dark', 'light'])

  stop()
  query.dispatchEvent(Object.assign(new Event('change'), { matches: true }))
  expect(modes).toEqual(['dark', 'light'])
})
