import { existsSync } from 'node:fs'
import { dirname, extname, posix, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { MarkdownOptions } from 'vitepress'

const demos = fileURLToPath(new URL('../../demos/', import.meta.url))
const languages: Record<string, string> = { '.vue': 'vue', '.ts': 'ts', '.tsx': 'tsx', '.css': 'css', '.html': 'html' }

export const docsDemoMarkdown: NonNullable<MarkdownOptions['config']> = (md) => {
  md.block.ruler.before('html_block', 'tiny-robot-docs-demo', (state, start, end, silent) => {
    const line = (index: number) => state.src.slice(state.bMarks[index] + state.tShift[index], state.eMarks[index])
    if (!/^<DocsDemo(?:\s|$)/.test(line(start))) return false
    if (silent) return true

    const source = state.getLines(start, end, state.blkIndent, false)
    const tag = /^<DocsDemo\s+((?:[^"<>]|"[^"]*")*?)\s*\/>[ \t]*(?:\n|$)/.exec(source)
    const page = state.env.realPath ?? state.env.path
    if (!tag || !page) throw new Error(`无效的 DocsDemo（${page ?? '无路径'}:${start + 1}）`)

    const attributes = new Map(Array.from(tag[1].matchAll(/([\w-]+)="([^"]*)"/g), ([, key, value]) => [key, value]))
    const entry = attributes.get('entry')
    if (!entry) throw new Error(`DocsDemo 缺少 entry（${page}:${start + 1}）`)
    const parseFiles = (key: string) =>
      attributes
        .get(key)
        ?.split(',')
        .map((file) => file.trim()) ?? []
    const code = (files: string[]) => {
      const snippets = [...new Set(files)].map((file) => {
        const path = resolve(demos, file)
        const extension = extname(file)
        if (!path.startsWith(demos) || !languages[extension] || !existsSync(path)) {
          throw new Error(`DocsDemo 源文件无效：${file}（${page}:${start + 1}）`)
        }
        const snippetPath = relative(dirname(page), path).split('\\').join('/')
        return `<<< ${snippetPath}{${languages[extension]}} [${posix.basename(file)}]`
      })
      return snippets.length === 1 ? snippets[0] : ['::: code-group', ...snippets, ':::'].join('\n\n')
    }
    const sharedFiles = parseFiles('shared-files')
    const vueCode = code([entry, ...parseFiles('files'), ...sharedFiles])
    const variants = ['react', 'angular'].flatMap((framework) => {
      const files = parseFiles(framework)
      return files.length ? [`<template #${framework}>`, code([...files, ...sharedFiles]), '</template>'] : []
    })
    const markdown = [`<docs-demo ${tag[1]}>`, vueCode, ...variants, '</docs-demo>'].join('\n\n')

    state.md.block.parse(markdown, state.md, state.env, state.tokens)
    state.line = start + tag[0].split('\n').length - (tag[0].endsWith('\n') ? 1 : 0)
    return true
  })
}
