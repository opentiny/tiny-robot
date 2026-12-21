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
    let start = labelIndex
    let end = labelIndex + query.length
    // Lowercase expansion (e.g. İ → i + combining dot) shifts UTF-16 offsets.
    if (normalizedLabel.length !== item.label.length) {
      let original = 0
      let normalized = 0
      for (const char of item.label) {
        if (normalized <= labelIndex) start = original
        original += char.length
        normalized += char.toLowerCase().length
        if (normalized >= end) {
          end = original
          break
        }
      }
    }
    return [
      { text: item.label.slice(0, start), highlighted: false },
      { text: item.label.slice(start, end), highlighted: true },
      { text: item.label.slice(end), highlighted: false },
    ].filter((segment) => segment.text.length > 0)
  }

  if (source.toLowerCase().includes(query)) {
    return [{ text: item.label, highlighted: false }]
  }

  return false
}
