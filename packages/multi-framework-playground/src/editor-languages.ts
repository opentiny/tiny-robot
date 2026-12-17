import type { Framework } from './project-link.mjs'
import { css, cssLanguage } from '@codemirror/lang-css'
import { html, htmlLanguage } from '@codemirror/lang-html'
import { javascript, typescriptLanguage } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { vue } from '@codemirror/lang-vue'
import { HighlightStyle } from '@codemirror/language'
import { parseMixed } from '@lezer/common'
import { tags } from '@lezer/highlight'
import { fileExtension } from './project-files'

const angularTypeScript = typescriptLanguage.configure({
  wrap: parseMixed((node, input) => {
    const property = node.node.parent
    if (node.name !== 'TemplateString' || property?.name !== 'Property') return null
    const name = property.getChild('PropertyDefinition')
    if (!name || input.read(node.to - 1, node.to) !== '`') return null
    const key = input.read(name.from, name.to)
    if (key !== 'template' && key !== 'styles') return null
    return {
      parser: key === 'template' ? htmlLanguage.parser : cssLanguage.parser,
      overlay: [{ from: node.from + 1, to: node.to - 1 }],
    }
  }),
})

export function editorLanguage(file: string, framework: Framework) {
  const extension = fileExtension(file)
  switch (extension) {
    case 'vue':
      return vue()
    case 'css':
      return css()
    case 'html':
      return html()
    case 'json':
      return json()
    case 'ts':
      if (framework === 'angular') return angularTypeScript
      return javascript({ typescript: true })
    case 'tsx':
      return javascript({ typescript: true, jsx: true })
    case 'jsx':
      return javascript({ jsx: true })
    default:
      return javascript()
  }
}

export const editorHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.moduleKeyword], color: 'light-dark(#6d28a9, #d8b4fe)' },
  { tag: [tags.string, tags.special(tags.string), tags.regexp], color: 'light-dark(#166344, #86efac)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'light-dark(#a24916, #fdba74)' },
  { tag: [tags.tagName, tags.typeName, tags.className], color: 'light-dark(#0e578c, #93c5fd)' },
  {
    tag: [tags.propertyName, tags.attributeName, tags.function(tags.variableName)],
    color: 'light-dark(#854aaa, #e9b8f7)',
  },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: 'var(--muted)' },
  { tag: tags.invalid, color: 'var(--error)' },
])
