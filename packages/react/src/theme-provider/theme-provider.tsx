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
  const [local, setLocal] = useState<Partial<ThemeData> & { ready: boolean }>({ ready: false })
  const [systemColorMode, setSystemColorMode] = useState<ResolvedColorMode>('light')
  const previous = useRef<ThemeData>()
  const theme = controlledTheme ?? local.theme ?? initial.defaultTheme
  const colorMode = controlledMode ?? local.colorMode ?? initial.defaultColorMode
  const resolvedColorMode = resolveColorMode(colorMode, systemColorMode)

  useIsomorphicLayoutEffect(() => {
    if (!previous.current) {
      const stored = readThemeData(initial.storage, initial.storageKey)
      const defaults = {
        theme: stored.theme ?? initial.defaultTheme,
        colorMode: stored.colorMode ?? initial.defaultColorMode,
      }
      previous.current = { theme: controlledTheme ?? defaults.theme, colorMode: controlledMode ?? defaults.colorMode }
      // Preserve fields already set by a child's layout effect.
      setLocal((current) => ({ ...defaults, ...current, ready: true }))
    }
  }, [initial, controlledTheme, controlledMode])

  useIsomorphicLayoutEffect(() => subscribeToSystemColorMode(window, setSystemColorMode), [])

  const { ready } = local
  useIsomorphicLayoutEffect(() => {
    if (ready) applyThemeToTarget(document, targetElement, theme, resolvedColorMode)
  }, [ready, targetElement, theme, resolvedColorMode])

  useIsomorphicLayoutEffect(() => {
    if (!ready) return

    const before = previous.current
    const current = { theme, colorMode }
    previous.current = current
    persistThemeChanges(storage, storageKey, before, current)
    if (!before) return
    if (controlledTheme === undefined && before.theme !== theme) onThemeChange?.(theme)
    if (controlledMode === undefined && before.colorMode !== colorMode) onColorModeChange?.(colorMode)
  }, [ready, storage, storageKey, theme, colorMode, controlledTheme, controlledMode, onThemeChange, onColorModeChange])

  function setTheme(value: string) {
    if (controlledTheme === undefined) {
      setLocal((current) => (current.theme === value ? current : { ...current, theme: value }))
    } else if (controlledTheme !== value) {
      onThemeChange?.(value)
    }
  }

  function setColorMode(value: ColorMode) {
    if (controlledMode === undefined) {
      setLocal((current) => (current.colorMode === value ? current : { ...current, colorMode: value }))
    } else if (controlledMode !== value) {
      onColorModeChange?.(value)
    }
  }

  function toggleColorMode() {
    if (controlledMode !== undefined) {
      onColorModeChange?.(oppositeColorMode(resolvedColorMode))
      return
    }
    setLocal((current) => ({
      ...current,
      colorMode: oppositeColorMode(resolveColorMode(current.colorMode ?? colorMode, systemColorMode)),
    }))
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
