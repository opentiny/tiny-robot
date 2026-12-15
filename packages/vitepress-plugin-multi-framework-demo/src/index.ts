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

function readComponentRegistration(script: string, lang?: string) {
  const source = ts.createSourceFile('page.' + (lang ?? 'js'), script, ts.ScriptTarget.Latest, false)
  const declaration = source.statements.find(ts.isExportAssignment)
  if (!declaration || declaration.isExportEquals) return
  function resolveLocal(expression: ts.Expression | undefined) {
    if (!expression) return
    const value = unwrapExpression(expression)
    if (!ts.isIdentifier(value)) return value
    for (const statement of source.statements) {
      if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) continue
      const variable = statement.declarationList.declarations.find(
        ({ name }) => ts.isIdentifier(name) && name.text === value.text,
      )
      if (variable?.initializer) return unwrapExpression(variable.initializer)
    }
  }

  const exported = resolveLocal(declaration.expression)
  const options = exported && ts.isCallExpression(exported) ? resolveLocal(exported.arguments[0]) : exported
  if (!options || !ts.isObjectLiteralExpression(options)) return

  const registration = options.properties.find(
    ({ name }) => name && (ts.isIdentifier(name) || ts.isStringLiteral(name)) && name.text === 'components',
  )
  const registry = resolveLocal(
    registration && ts.isPropertyAssignment(registration)
      ? registration.initializer
      : registration && ts.isShorthandPropertyAssignment(registration)
        ? registration.name
        : undefined,
  )
  if (!registry || !ts.isObjectLiteralExpression(registry)) return
  const names = registry.properties.flatMap(({ name }) =>
    name && (ts.isIdentifier(name) || ts.isStringLiteral(name)) ? [name.text] : [],
  )

  // Vue's default-export rewrite consumes the opening parentheses but leaves the closing ones.
  let content = script
  for (
    let expression = declaration.expression;
    ts.isParenthesizedExpression(expression);
    expression = expression.expression
  ) {
    const start = expression.getStart(source)
    const end = expression.end
    content = content.slice(0, start) + ' ' + content.slice(start + 1, end - 1) + ' ' + content.slice(end)
  }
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
    const registration = normalScript && readComponentRegistration(normalScript.content, normalScript.lang)
    const registered = registration?.names ?? []
    if (
      normalScript &&
      registration &&
      registration.content !== normalScript.content &&
      usedComponents.some(([name]) => registered.includes(name))
    ) {
      const block = sfc.scripts.find(
        (script) => script !== sfc.scriptSetup && script.contentStripped === normalScript.content,
      )
      if (block) {
        block.contentStripped = registration.content
        block.content = block.tagOpen + registration.content + block.tagClose
      }
    }
    const imports = usedComponents
      .filter(([name]) => !Object.hasOwn(bindings, name) && !registered.includes(name))
      .map(([name, path]) => `import ${name} from ${JSON.stringify(path)}`)
    if (!imports.length) return html

    const setup = sfc.scriptSetup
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
          fence.info = `${extension === 'svg' ? 'xml' : extension} [${label(file.label)}]`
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
