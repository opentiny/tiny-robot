import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import {
  DEFAULT_THEME_STORAGE_KEY,
  DEFAULT_THEME_TARGET,
  oppositeColorMode,
  persistThemeChanges,
  readThemeData,
  resolveColorMode,
  type ColorMode,
  type ResolvedColorMode,
  type ThemeData,
  type ThemeProviderOptions,
} from '@opentiny/tiny-robot-core/theme-provider'
import { applyThemeToTarget, subscribeToSystemColorMode } from '@opentiny/tiny-robot-core/dom'
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect'

export interface ThemeProviderProps extends ThemeProviderOptions {
  children?: ReactNode
  onThemeChange?: (theme: string) => void
  onColorModeChange?: (colorMode: ColorMode) => void
}

export interface ThemeContextValue extends ThemeData {
  resolvedColorMode: ResolvedColorMode
  systemColorMode: ResolvedColorMode
  setTheme: (theme: string) => void
  setColorMode: (colorMode: ColorMode) => void
  toggleColorMode: () => void
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

export function useTheme(): ThemeContextValue | undefined {
  return useContext(ThemeContext)
}

export function ThemeProvider({
  children,
  theme: controlledTheme,
  colorMode: controlledMode,
  defaultTheme = '',
  defaultColorMode = 'auto',
  targetElement = DEFAULT_THEME_TARGET,
  storage,
  storageKey = DEFAULT_THEME_STORAGE_KEY,
  onThemeChange,
  onColorModeChange,
}: ThemeProviderProps) {
  const [initial] = useState(() => ({ defaultTheme, defaultColorMode, storage, storageKey }))
  const [local, setLocal] = useState<Partial<ThemeData> | null>(null)
  // Child layout effects and batched commands can run before React commits the next render.
  const pending = useRef<Partial<ThemeData>>({})
  const [systemColorMode, setSystemColorMode] = useState<ResolvedColorMode>('light')
  const previous = useRef<ThemeData>()
  const theme = controlledTheme ?? local?.theme ?? initial.defaultTheme
  const colorMode = controlledMode ?? local?.colorMode ?? initial.defaultColorMode
  const resolvedColorMode = resolveColorMode(colorMode, systemColorMode)

  useIsomorphicLayoutEffect(() => {
    if (!previous.current) {
      const stored = readThemeData(initial.storage, initial.storageKey)
      const defaults = {
        theme: stored.theme ?? initial.defaultTheme,
        colorMode: stored.colorMode ?? initial.defaultColorMode,
      }
      previous.current = { theme: controlledTheme ?? defaults.theme, colorMode: controlledMode ?? defaults.colorMode }
      pending.current = { ...defaults, ...pending.current }
      setLocal(pending.current)
    }
  }, [initial, controlledTheme, controlledMode])

  useIsomorphicLayoutEffect(() => subscribeToSystemColorMode(window, setSystemColorMode), [])

  const ready = local !== null
  useIsomorphicLayoutEffect(() => {
    if (ready) applyThemeToTarget(document, targetElement, theme, resolvedColorMode)
  }, [ready, targetElement, theme, resolvedColorMode])

  useIsomorphicLayoutEffect(() => {
    if (!ready) return

    const current = { theme, colorMode }
    persistThemeChanges(storage, storageKey, previous.current, current)
    previous.current = current
  }, [ready, storage, storageKey, theme, colorMode])

  function updateLocal(patch: Partial<ThemeData>) {
    pending.current = { ...pending.current, ...patch }
    if (previous.current) setLocal(pending.current)
  }

  function setTheme(value: string) {
    const current = controlledTheme ?? pending.current.theme
    if (value === current) return
    if (controlledTheme === undefined) updateLocal({ theme: value })
    if (value !== (current ?? initial.defaultTheme)) onThemeChange?.(value)
  }

  function setColorMode(value: ColorMode) {
    const current = controlledMode ?? pending.current.colorMode
    if (value === current) return
    if (controlledMode === undefined) updateLocal({ colorMode: value })
    if (value !== (current ?? initial.defaultColorMode)) onColorModeChange?.(value)
  }

  function toggleColorMode() {
    const current = controlledMode ?? pending.current.colorMode ?? initial.defaultColorMode
    setColorMode(oppositeColorMode(resolveColorMode(current, systemColorMode)))
  }

  return (
    <ThemeContext.Provider
      value={{
        theme,
        colorMode,
        resolvedColorMode,
        systemColorMode,
        setTheme,
        setColorMode,
        toggleColorMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}
