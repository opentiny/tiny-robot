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
  const [local, setLocal] = useState<ThemeData | null>(null)
  const [systemColorMode, setSystemColorMode] = useState<ResolvedColorMode>('light')
  const previous = useRef<ThemeData>()
  const theme = controlledTheme ?? local?.theme ?? initial.defaultTheme
  const colorMode = controlledMode ?? local?.colorMode ?? initial.defaultColorMode
  const resolvedColorMode = resolveColorMode(colorMode, systemColorMode)

  useIsomorphicLayoutEffect(() => {
    const stored = readThemeData(initial.storage, initial.storageKey)
    setLocal({
      theme: stored.theme ?? initial.defaultTheme,
      colorMode: stored.colorMode ?? initial.defaultColorMode,
    })
    return subscribeToSystemColorMode(window, setSystemColorMode)
  }, [initial])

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

  function setTheme(value: string) {
    if (value === theme) return
    if (controlledTheme === undefined) setLocal((current) => ({ colorMode, ...current, theme: value }))
    onThemeChange?.(value)
  }

  function setColorMode(value: ColorMode) {
    if (value === colorMode) return
    if (controlledMode === undefined) setLocal((current) => ({ theme, ...current, colorMode: value }))
    onColorModeChange?.(value)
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
        toggleColorMode: () => setColorMode(oppositeColorMode(resolvedColorMode)),
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}
