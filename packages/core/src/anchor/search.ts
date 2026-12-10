import type { AnchorSearchMatcher } from './types'

export const defaultAnchorSearchMatcher: AnchorSearchMatcher = (item, rawQuery) => {
  const query = rawQuery.trim().toLowerCase()
  const source = (item.searchText || item.label).trim()

  if (!query) {
    return [{ text: item.label, highlighted: false }]
  }

  const normalizedLabel = item.label.toLowerCase()
  const labelIndex = normalizedLabel.indexOf(query)

  if (labelIndex !== -1) {
    return [
      { text: item.label.slice(0, labelIndex), highlighted: false },
      { text: item.label.slice(labelIndex, labelIndex + query.length), highlighted: true },
      { text: item.label.slice(labelIndex + query.length), highlighted: false },
    ].filter((segment) => segment.text.length > 0)
  }

  if (source.toLowerCase().includes(query)) {
    return [{ text: item.label, highlighted: false }]
  }

  return false
}
