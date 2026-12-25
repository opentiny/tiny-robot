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

  it('preserves the entire record when an update cannot read it and merges after recovery', () => {
    const original = { theme: 'forest', colorMode: 'light', retained: true }
    const record = createStorage({ key: JSON.stringify(original) })
    let offline = true
    const storage = {
      ...record,
      getItem(key: string) {
        if (offline) throw new Error('Temporarily unavailable')
        return record.getItem(key)
      },
    }
    const light = { theme: 'forest', colorMode: 'light' } as const
    const dark = { ...light, colorMode: 'dark' } as const
    expect(readThemeData(storage, 'key')).toEqual({})
    persistThemeChanges(storage, 'key', light, dark)
    expect(JSON.parse(record.getItem('key')!)).toEqual(original)
    offline = false
    persistThemeChanges(storage, 'key', dark, { ...light, colorMode: 'auto' })
    expect(JSON.parse(record.getItem('key')!)).toEqual({ ...original, colorMode: 'auto' })
  })
})
