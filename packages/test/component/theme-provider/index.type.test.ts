import {
  ThemeProvider,
  TrThemeProvider,
  useTheme,
  type ColorMode,
  type ThemeProviderProps,
  type ThemeStorage,
} from '@opentiny/tiny-robot'

declare const storage: ThemeStorage
const props = {
  theme: 'forest',
  colorMode: 'auto',
  targetElement: '#theme-target',
  storage,
  storageKey: 'theme-test',
} satisfies ThemeProviderProps

const originalProps: InstanceType<typeof ThemeProvider>['$props'] = props
const prefixedProps: InstanceType<typeof TrThemeProvider>['$props'] = {
  ...props,
  'onUpdate:theme': (theme: string) => void theme,
  'onUpdate:colorMode': (mode: ColorMode) => void mode,
}

const { theme, colorMode, resolvedColorMode, systemColorMode, setTheme, setColorMode, toggleColorMode } = useTheme()
const selectedTheme: string | undefined = theme?.value
const selectedMode: ColorMode | undefined = colorMode?.value
const resolvedMode: 'light' | 'dark' | undefined = resolvedColorMode?.value
const systemMode: 'light' | 'dark' | undefined = systemColorMode?.value
const updates: boolean[] = [setTheme('ocean'), setColorMode('auto'), toggleColorMode()]

void originalProps
void prefixedProps
void selectedTheme
void selectedMode
void resolvedMode
void systemMode
void updates
