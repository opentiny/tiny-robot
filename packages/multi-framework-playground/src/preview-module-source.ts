import type { ImportSpecifier } from 'es-module-lexer/js'
import type { walkIdentifiers } from 'vue/compiler-sfc'

type SyntaxNode = Parameters<typeof walkIdentifiers>[0]

export function normalizeModuleSpecifier(specifier: string, referrer: string) {
  if (!/^(?:\.{1,2})?\//.test(specifier) && !URL.canParse(specifier)) return specifier
  if (URL.canParse(specifier, referrer)) return new URL(specifier, referrer).href
}

export async function portableModuleSource(
  source: string,
  url: string,
  imports: readonly ImportSpecifier[],
  sourceMap?: string,
) {
  const edits: { start: number; end: number; value: string }[] = []
  const metaReads = imports.some(({ d }) => d === -2) ? await importMetaURLReads(source) : undefined
  for (const { d, n, s, e } of imports) {
    if (d === -2) {
      const end = metaReads?.get(s)
      if (end === undefined) return
      edits.push({ start: s, end, value: JSON.stringify(url) })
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

async function importMetaURLReads(source: string) {
  const reads = new Map<number, number>()
  try {
    const { babelParse, walk } = await import('vue/compiler-sfc')
    walk(babelParse(source, { sourceType: 'module' }), {
      enter(node: SyntaxNode, parent: SyntaxNode | null) {
        if (
          node.type !== 'MemberExpression' ||
          node.computed ||
          node.object.type !== 'MetaProperty' ||
          node.object.meta.name !== 'import' ||
          node.object.property.name !== 'meta' ||
          node.property.type !== 'Identifier' ||
          node.property.name !== 'url' ||
          node.start == null ||
          node.end == null
        )
          return
        // Restrict rewriting to contexts that read the value directly.
        if (
          ((parent?.type === 'CallExpression' || parent?.type === 'NewExpression') &&
            parent.arguments.some((argument) => argument === node)) ||
          (parent?.type === 'VariableDeclarator' && parent.init === node) ||
          parent?.type === 'ReturnStatement' ||
          parent?.type === 'BinaryExpression' ||
          parent?.type === 'TemplateLiteral' ||
          (parent?.type === 'MemberExpression' && parent.object === node)
        )
          reads.set(node.start, node.end)
      },
    })
  } catch {
    // Unsupported syntax uses the original module URL.
  }
  return reads
}
