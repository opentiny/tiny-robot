import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { normalizePath } from 'vite'
import type { MarkdownOptions } from 'vitepress'
import { compileScript, parse, type SFCTemplateBlock } from 'vue/compiler-sfc'
import type { DemoSnippet } from './build/dependencies.js'
import { createDemoVitePlugin, type DemoOptions, type DemoVitePlugin } from './build/vitepress.js'

export type { PlaygroundExample } from './build/prepare.js'
export type { DemoOptions } from './build/vitepress.js'
export type { Framework } from './frameworks.js'
export type { DemoRegistry } from './registry.js'

const components = {
  MultiFrameworkExamplePreview: normalizePath(
    fileURLToPath(new URL('./components/ExamplePreview.vue', import.meta.url)),
  ),
  MultiFrameworkSwitcher: normalizePath(fileURLToPath(new URL('./components/FrameworkSwitcher.vue', import.meta.url))),
}

type TemplateChild = NonNullable<SFCTemplateBlock['ast']>['children'][number]
type ScriptBlock = {
  type: string
  tagOpen: string
  tagClose: string
  content: string
  contentStripped: string
}
type MarkdownEnv = {
  path?: string
  sfcBlocks?: {
    scriptSetup: ScriptBlock | null
    scripts: ScriptBlock[]
  }
}

const vueComponentTag = 1
const snippetLanguages = new Map([
  ['cjs', 'js'],
  ['cts', 'ts'],
  ['mjs', 'js'],
  ['mts', 'ts'],
  ['svg', 'xml'],
])

function collectComponentTags(nodes: TemplateChild[], tags: Set<string>) {
  for (const node of nodes) {
    if (!('tag' in node)) continue
    if (node.tagType === vueComponentTag) tags.add(node.tag)
    collectComponentTags(node.children, tags)
  }
}

function unwrapExpression(expression: ts.Expression) {
  while (
    ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isTypeAssertionExpression(expression) ||
    ts.isSatisfiesExpression(expression) ||
    ts.isNonNullExpression(expression)
  ) {
    expression = expression.expression
  }
  return expression
}

function staticPropertyName(name: ts.PropertyName | undefined) {
  if (!name) return
  if (ts.isIdentifier(name) || ts.isStringLiteral(name)) return name.text
  if (ts.isComputedPropertyName(name)) {
    const key = unwrapExpression(name.expression)
    if (ts.isStringLiteralLike(key)) return key.text
  }
}

function readComponentRegistration(script: string, lang: string | undefined, scripts: string) {
  const source = ts.createSourceFile('page.' + (lang ?? 'js'), script, ts.ScriptTarget.Latest, false)
  const declaration = source.statements.find(ts.isExportAssignment)
  if (!declaration || declaration.isExportEquals) return
  const constants = new Map<string, ts.Expression>()
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) continue
    for (const { name, initializer } of statement.declarationList.declarations) {
      if (ts.isIdentifier(name) && initializer) constants.set(name.text, initializer)
    }
  }

  function resolveLocal(expression: ts.Expression | undefined) {
    const aliases = new Set<string>()
    while (expression) {
      const value = unwrapExpression(expression)
      if (!ts.isIdentifier(value)) return value
      if (aliases.has(value.text)) return
      aliases.add(value.text)
      expression = constants.get(value.text)
    }
  }

  const exported = resolveLocal(declaration.expression)
  const options = exported && ts.isCallExpression(exported) ? resolveLocal(exported.arguments[0]) : exported
  if (!options || !ts.isObjectLiteralExpression(options)) return

  function findComponentsProperty(
    object: ts.ObjectLiteralExpression,
    visited = new Set<ts.ObjectLiteralExpression>(),
  ): ts.ObjectLiteralElementLike | undefined {
    if (visited.has(object)) return
    visited.add(object)

    // Later properties and spreads replace earlier values of the entire registry.
    for (const property of [...object.properties].reverse()) {
      if (ts.isSpreadAssignment(property)) {
        const spread = resolveLocal(property.expression)
        if (spread && ts.isObjectLiteralExpression(spread)) {
          const registration = findComponentsProperty(spread, visited)
          if (registration) return registration
        }
      } else if (staticPropertyName(property.name) === 'components') {
        return property
      }
    }
  }

  const registration = findComponentsProperty(options)
  const registry = resolveLocal(
    registration && ts.isPropertyAssignment(registration)
      ? registration.initializer
      : registration && ts.isShorthandPropertyAssignment(registration)
        ? registration.name
        : undefined,
  )
  if (!registry || !ts.isObjectLiteralExpression(registry)) return
  const names = new Set<string>()
  const visited = new Set<ts.ObjectLiteralExpression>()
  function collectNames(object: ts.ObjectLiteralExpression) {
    if (visited.has(object)) return
    visited.add(object)
    for (const property of object.properties) {
      if (ts.isSpreadAssignment(property)) {
        const spread = resolveLocal(property.expression)
        if (spread && ts.isObjectLiteralExpression(spread)) collectNames(spread)
      } else {
        const name = staticPropertyName(property.name)
        if (name !== undefined) names.add(name)
      }
    }
  }
  collectNames(registry)

  const expression = declaration.expression
  if (!ts.isParenthesizedExpression(expression)) return { names, content: script }

  // Vue's default-export rewrite can drop the opening parentheses. A named export keeps
  // the complete expression valid in both normal scripts and scripts compiled with setup.
  let binding = '__multiFrameworkDemoOptions'
  while (scripts.includes(binding)) binding += '_'
  const prefix = script.slice(0, declaration.getStart(source))
  const value = script.slice(expression.getFullStart(), expression.end)
  const suffix = script.slice(declaration.end)
  const content = `${prefix}const ${binding} =${value};\nexport { ${binding} as default };${suffix}`
  return { names, content }
}

const markdownPlugin: NonNullable<MarkdownOptions['config']> = (md) => {
  const render = md.render.bind(md)

  md.render = (source, env: MarkdownEnv = {}) => {
    const html = render(source, env)
    const sfc = env.sfcBlocks
    if (!sfc || !Object.keys(components).some((name) => html.includes(`<${name}`))) return html

    const scripts = sfc.scripts.map((block) => block.content).join('\n')
    const { descriptor } = parse(`${scripts}\n<template><div>${html}</div></template>`)
    const tags = new Set<string>()
    collectComponentTags(descriptor.template?.ast?.children ?? [], tags)
    const usedComponents = Object.entries(components).filter(([name]) => tags.has(name))
    if (!usedComponents.length) return html

    const bindings =
      descriptor.scriptSetup && usedComponents.some(([name]) => scripts.includes(name))
        ? (compileScript(descriptor, { id: env.path ?? 'multi-framework-demo' }).bindings ?? {})
        : {}
    const normalScript = descriptor.script
    const registration = normalScript && readComponentRegistration(normalScript.content, normalScript.lang, scripts)
    const imports = usedComponents
      .filter(([name]) => !Object.hasOwn(bindings, name) && !registration?.names.has(name))
      .map(([name, path]) => `import ${name} from ${JSON.stringify(path)}`)
    const setup = sfc.scriptSetup
    if (
      normalScript &&
      registration &&
      registration.content !== normalScript.content &&
      usedComponents.some(([name]) => registration.names.has(name))
    ) {
      const block = sfc.scripts.find((script) => script !== setup && script.contentStripped === normalScript.content)
      if (block) {
        block.contentStripped = registration.content
        block.content = block.tagOpen + registration.content + block.tagClose
      }
    }
    if (!imports.length) return html

    const lang = descriptor.script?.lang
    const tagOpen = setup?.tagOpen ?? (lang ? `<script setup lang=${JSON.stringify(lang)}>` : '<script setup>')
    const tagClose = setup?.tagClose ?? '</script>'
    const contentStripped = `\n${imports.join('\n')}\n${setup?.contentStripped ?? ''}`
    const content = `${tagOpen}${contentStripped}${tagClose}`

    if (setup) {
      Object.assign(setup, { content, contentStripped })
    } else {
      const block = { type: 'script', tagOpen, tagClose, content, contentStripped }
      sfc.scriptSetup = block
      sfc.scripts.push(block)
    }

    return html
  }
}

export function multiFrameworkDemo(options: DemoOptions): {
  markdownPlugin: NonNullable<MarkdownOptions['config']>
  vitePlugin: DemoVitePlugin
} {
  let snippets: ReadonlyMap<string, DemoSnippet> = new Map()

  const vitePlugin = createDemoVitePlugin(options, (prepared) => {
    snippets = prepared
  })

  const configureMarkdown: NonNullable<MarkdownOptions['config']> = (md) => {
    md.core.ruler.after('block', 'multi-framework-demo:snippets', (state) => {
      const tokens: typeof state.tokens = []
      let groupDepth = 0

      for (const token of state.tokens) {
        if (token.type === 'container_code-group_open') groupDepth++
        if (token.type === 'container_code-group_close') groupDepth--

        // VitePress stores a resolved path and an optional region on imported fences.
        type SnippetToken = typeof token & { src?: [path: string, region: string] }
        const source = (token as SnippetToken).src
        const snippet = source && snippets.get(source[0])
        if (!source || !snippet) {
          tokens.push(token)
          continue
        }

        source[0] = snippet.file
        if (groupDepth || source[1] || !snippet.files.length) {
          tokens.push(token)
          continue
        }

        const label = (name: string) => md.utils.escapeHtml(name).replace(/\]/g, '&#93;')
        if (!/\[.*\]/.test(token.info)) token.info = `${token.info.trim()} [${label(snippet.label)}]`
        tokens.push(new state.Token('container_code-group_open', 'div', 1), token)
        for (const file of snippet.files) {
          const fence: SnippetToken = new state.Token('fence', 'code', 0)
          fence.block = true
          fence.markup = '```'
          const extension = extname(file.file).slice(1)
          fence.info = `${snippetLanguages.get(extension) ?? extension} [${label(file.label)}]`
          fence.src = [file.file, '']
          tokens.push(fence)
        }
        tokens.push(new state.Token('container_code-group_close', 'div', -1))
      }

      state.tokens = tokens
    })
    markdownPlugin(md)
  }

  return { markdownPlugin: configureMarkdown, vitePlugin }
}
