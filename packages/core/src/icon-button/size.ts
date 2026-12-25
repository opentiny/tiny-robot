export const DEFAULT_ICON_BUTTON_SIZE = '24px'
export const DEFAULT_ICON_SIZE = '16px'

export function toCssUnit(value?: string | number): string {
  if (typeof value === 'number') return `${value}px`

  const trimmed = value?.trim()
  if (!trimmed) return '0px'

  if (/^[+-]?(?:\d+|\d*\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmed)) return `${trimmed}px`
  return trimmed
}
