import type { Framework } from './project-link.mjs'
import type { compileExample } from './compile'

export const previewErrorType = 'tinyrobot-playground-error'
export const previewReadyType = 'tinyrobot-playground-ready'
declare const __PLAYGROUND_DOCS_BASE__: string | null

function inline(value: unknown) {
  return JSON.stringify(value).replaceAll('<', '\\u003c')
}

export function previewDocument(
  framework: Framework,
  resolvedImports: Record<string, string>,
  { js, css, imports, dependencies, stylesheets }: Awaited<ReturnType<typeof compileExample>>,
  parentOrigin: string,
  statusKey: string,
  sourceMaps: string[],
  restoredStyles = false,
) {
  const origins = new Set(Object.values(imports).map((url) => new URL(url).origin))
  const scripts = ["'unsafe-inline'", 'blob:', 'data:', ...origins]
  if (framework === 'angular') scripts.push("'unsafe-eval'")
  const connections = new Set(sourceMaps)
  const styleOrigins = new Set(stylesheets.map((url) => new URL(url).origin))
  const images = ['data:', 'blob:']
  if (__PLAYGROUND_DOCS_BASE__) {
    const docs = new URL(__PLAYGROUND_DOCS_BASE__, parentOrigin)
    // Assistant examples use the root chat endpoint, while the WebMCP and chat demos use the docs base.
    connections.add(new URL('/api/chat/completions', docs).href)
    connections.add(new URL('api/chat/completions', docs).href)
    connections.add(new URL('api/mcp/project-knowledge', docs).href)
    connections.add(new URL('api/mcp/release-calendar', docs).href)
    images.push(docs.origin)
  }
  const connectSources = [...connections].join(' ').replaceAll('&', '&amp;') || "'none'"
  const styles = ["'unsafe-inline'", ...styleOrigins]
  if (restoredStyles) styles.push('data:')
  const fonts = ['data:', ...styleOrigins]
  const workers = imports['monaco-editor/editor/editor.api'] ? 'blob:' : "'none'"
  return `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy"
  content="default-src 'none'; script-src ${scripts.join(' ')}; connect-src ${connectSources}; style-src ${styles.join(' ')}; font-src ${fonts.join(' ')}; img-src ${images.join(' ')}; worker-src ${workers}">
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; font: 14px/1.5 system-ui, sans-serif; color: CanvasText; }
</style>
<script type="importmap">${inline({ imports: resolvedImports })}</script>
<div id="app"></div>
<script type="module" id="playground-bootstrap">
  document.getElementById('playground-bootstrap').remove()
  const post = parent.postMessage.bind(parent)
  const sendStatus = (status) => post({ ...status, key: ${inline(statusKey)} }, ${inline(parentOrigin)})
  const dependencies = ${inline(dependencies)}
  const reportError = (error, failedDependency) => {
    const message = error instanceof Error ? error.message : String(error)
    const dependency = failedDependency ?? dependencies.find(({ url }) => message.includes(url))
    const text = dependency
      ? '无法加载第三方模块「' + dependency.name + '」\\n' + dependency.url + '\\n' + message
      : message
    sendStatus({ type: ${inline(previewErrorType)}, text, dependency: !!dependency })
  }
  addEventListener('error', event => reportError(event.error ?? event.message))
  addEventListener('unhandledrejection', event => reportError(event.reason))
  const logError = console.error.bind(console)
  console.error = (...args) => {
    logError(...args)
    reportError(args.find(arg => arg instanceof Error) ?? args.join(' '))
  }
  const style = Object.assign(document.createElement('style'), { textContent: ${inline(css)} })
  const stylesheetReady = ${stylesheets.length} ? new Promise((resolve, reject) => {
    style.addEventListener('load', resolve, { once: true })
    style.addEventListener('error', () => reject(new Error('无法加载预览样式。')), { once: true })
  }) : undefined
  document.head.append(style)
  const url = URL.createObjectURL(new Blob([${inline(js)}], { type: 'text/javascript' }))
  try {
    const startup = import(url)
    await (stylesheetReady ? Promise.all([startup, stylesheetReady]) : startup)
    setTimeout(() => {
      sendStatus({ type: ${inline(previewReadyType)} })
    }, 0)
  } catch (error) {
    // A failed static dependency can surface only as a failure to import the app's blob URL.
    // Import the same modules individually to identify which module failed.
    const imports = dependencies.filter(({ staticImport }) => staticImport)
    const results = await Promise.allSettled(imports.map(({ name }) => import(name)))
    const failed = results.findIndex(({ status }) => status === 'rejected')
    if (failed === -1) reportError(error)
    else reportError(results[failed].reason, imports[failed])
  } finally {
    URL.revokeObjectURL(url)
  }
</script>
</html>`
}
