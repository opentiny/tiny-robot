export type ColorMode = 'light' | 'dark' | 'auto'
export type ResolvedColorMode = Exclude<ColorMode, 'auto'>

export interface ThemeStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface ThemeData {
  theme: string
  colorMode: ColorMode
}

export interface ThemeProviderOptions extends Partial<ThemeData> {
  defaultTheme?: string
  defaultColorMode?: ColorMode
  targetElement?: string
  storage?: ThemeStorage
  storageKey?: string
}

export const DEFAULT_THEME_TARGET = 'html'
export const DEFAULT_THEME_STORAGE_KEY = 'tiny-robot-theme-data'

export function resolveColorMode(mode: ColorMode, system: ResolvedColorMode): ResolvedColorMode {
  return mode === 'auto' ? system : mode
}

export function oppositeColorMode(mode: ResolvedColorMode): ResolvedColorMode {
  return mode === 'light' ? 'dark' : 'light'
}

function parseStorageRecord(raw: string | null): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(raw ?? '{}')
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>
    }
  } catch {
    // Unreadable storage falls back to the provider defaults.
  }
  return {}
}

export function readThemeData(storage: ThemeStorage | undefined, key: string): Partial<ThemeData> {
  let raw: string | null
  try {
    raw = storage?.getItem(key) ?? null
  } catch {
    return {}
  }
  const { theme, colorMode } = parseStorageRecord(raw)
  const data: Partial<ThemeData> = {}
  if (typeof theme === 'string') data.theme = theme
  if (colorMode === 'auto' || colorMode === 'light' || colorMode === 'dark') data.colorMode = colorMode
  return data
}

export function writeThemeData(storage: ThemeStorage | undefined, key: string, patch: Partial<ThemeData>): void {
  if (!storage) return
  try {
    storage.setItem(key, JSON.stringify({ ...parseStorageRecord(storage.getItem(key)), ...patch }))
  } catch {
    // Persistence is optional. A full or blocked store must not interrupt theme updates.
  }
}

export function persistThemeChanges(
  storage: ThemeStorage | undefined,
  key: string,
  previous: ThemeData | undefined,
  current: ThemeData,
): void {
  if (!storage || !previous) return

  const patch: Partial<ThemeData> = {}
  if (previous.theme !== current.theme) patch.theme = current.theme
  if (previous.colorMode !== current.colorMode) patch.colorMode = current.colorMode

  if (patch.theme !== undefined || patch.colorMode !== undefined) writeThemeData(storage, key, patch)
}
