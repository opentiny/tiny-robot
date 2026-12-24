import type { ResolvedColorMode } from '../theme-provider'

export function applyThemeToTarget(doc: Document, selector: string, theme: string, mode: ResolvedColorMode): void {
  const target = doc.querySelector(selector)
  target?.setAttribute('data-tr-theme', theme)
  target?.setAttribute('data-tr-color-mode', mode)
}

function systemColorModeQuery(view: Pick<Window, 'matchMedia'> | null) {
  return view?.matchMedia?.('(prefers-color-scheme: dark)')
}

export function readSystemColorMode(view: Pick<Window, 'matchMedia'> | null): ResolvedColorMode {
  return systemColorModeQuery(view)?.matches ? 'dark' : 'light'
}

export function subscribeToSystemColorMode(
  view: Pick<Window, 'matchMedia'> | null,
  update: (mode: ResolvedColorMode) => void,
): () => void {
  const query = systemColorModeQuery(view)
  const handleChange = ({ matches }: Pick<MediaQueryList, 'matches'>) => update(matches ? 'dark' : 'light')

  if (query) {
    handleChange(query)
    query.addEventListener('change', handleChange)
  }

  return () => query?.removeEventListener('change', handleChange)
}
