import type { ImportSpecifier } from 'es-module-lexer/js'

export function normalizeModuleSpecifier(specifier: string, referrer: string) {
  if (!/^(?:\.{1,2})?\//.test(specifier) && !URL.canParse(specifier)) return specifier
  if (URL.canParse(specifier, referrer)) return new URL(specifier, referrer).href
}

export function portableModuleSource(
  source: string,
  url: string,
  imports: readonly ImportSpecifier[],
  sourceMap?: string,
) {
  const edits: { start: number; end: number; value: string }[] = []
  for (const { d, n, s, e } of imports) {
    if (d === -2) {
      const property = /^\s*\.\s*url\b(?![\w$])/.exec(source.slice(e))?.[0]
      if (!property || /^\s*(?:=(?!=|>)|\+\+|--|[+*/%&|^-]=|\?\?=)/.test(source.slice(e + property.length))) return
      edits.push({ start: s, end: e + property.length, value: JSON.stringify(url) })
    } else {
      // A computed import needs the browser's original referrer.
      if (!n) return
      const name = normalizeModuleSpecifier(n, url)
      if (name === undefined) return
      if (name !== n) {
        const literal = JSON.stringify(name)
        edits.push({
          start: d === -1 ? s - 1 : s,
          end: d === -1 ? e + 1 : e,
          value: literal,
        })
      }
    }
  }

  let output = source
  for (const { start, end, value } of edits.sort((a, b) => b.start - a.start)) {
    output = output.slice(0, start) + value + output.slice(end)
  }
  if (sourceMap && URL.canParse(sourceMap, url)) {
    output += '\n//# sourceMappingURL=' + new URL(sourceMap, url).href
  }
  return output + '\n//# sourceURL=' + url
}
