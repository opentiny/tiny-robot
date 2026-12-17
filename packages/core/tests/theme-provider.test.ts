import { describe, expect, it } from 'vitest'
import { oppositeColorMode, persistThemeChanges, readThemeData, resolveColorMode } from '../src'

function createStorage(initial: Record<string, string>) {
  const entries = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
  }
}

describe('ThemeProvider Core', () => {
  it('resolves auto from the system and toggles the visible color mode', () => {
    expect(resolveColorMode('auto', 'dark')).toBe('dark')
    expect(resolveColorMode('light', 'dark')).toBe('light')
    expect(oppositeColorMode('dark')).toBe('light')
    expect(oppositeColorMode('light')).toBe('dark')
  })

  it.each(['{', 'null', '[]', '{"theme":4,"colorMode":"sepia"}'])(
    'falls back for invalid stored data (%s)',
    (value) => {
      expect(readThemeData(createStorage({ nested: value }), 'nested')).toEqual({})
    },
  )

  it('merges changed fields while preserving unrelated metadata and provider keys', () => {
    const storage = createStorage({
      outer: '{"theme":"ocean","colorMode":"light"}',
      inner: '{"theme":"forest","colorMode":"dark","retained":true}',
    })
    const previous = { theme: 'forest', colorMode: 'dark' } as const
    persistThemeChanges(storage, 'inner', undefined, previous)
    persistThemeChanges(storage, 'inner', previous, previous)
    expect(storage.getItem('inner')).toBe('{"theme":"forest","colorMode":"dark","retained":true}')
    persistThemeChanges(storage, 'inner', previous, { ...previous, colorMode: 'light' })
    expect(readThemeData(storage, 'inner')).toEqual({ theme: 'forest', colorMode: 'light' })
    expect(JSON.parse(storage.getItem('inner')!)).toEqual({ theme: 'forest', colorMode: 'light', retained: true })
    expect(readThemeData(storage, 'outer')).toEqual({ theme: 'ocean', colorMode: 'light' })
  })
})
