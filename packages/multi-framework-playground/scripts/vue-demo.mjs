import { makeProjectLink } from '../src/project-link.mjs'
import { tinyRobotImports, workspaceImports } from './dependency-presets.mjs'
import { availablePath } from './file-path.mjs'
import { createPlaygroundProject } from './project-url.mjs'

const cdn = 'https://cdn.jsdelivr.net/npm/'
const esm = 'https://esm.sh/'
const monaco = esm + 'monaco-editor@0.57.0'

/**
 * @param {{ entry: string, files: Record<string, string>, title?: string, workspace?: boolean, tinyRobotVersion?: string, imports?: Record<string, string>, stylesheet?: string | false }} options
 */
export function createVueDemoProject({
  entry,
  files,
  title,
  workspace = false,
  tinyRobotVersion = 'latest',
  imports = {},
  stylesheet,
}) {
  const dependencies = {
    ...(workspace ? workspaceImports : tinyRobotImports(tinyRobotVersion)),
    '@opentiny/next-sdk': esm + '@opentiny/next-sdk@0.4.11?bundle',
    '@vueuse/core': esm + '@vueuse/core@13.9.0?external=vue&target=es2022',
    'recorder-core': esm + 'recorder-core@1.3.25011100',
    'recorder-core/src/engine/pcm': esm + 'recorder-core@1.3.25011100/src/engine/pcm.js',
  }
  const usesMonaco = Object.values(files).some((source) => source.includes('monaco-editor/'))
  const monacoEditor = monaco + '/editor/editor.api?target=es2022'
  const monacoImports = usesMonaco
    ? {
        'monaco-editor/editor/editor.api': monacoEditor,
        'monaco-editor/languages/definitions/typescript/register':
          monaco + '/languages/definitions/typescript/register?bundle=false&target=es2022',
        [monaco + '/es2022/esm/vs/editor/editor.api.nobundle.mjs']: monacoEditor,
      }
    : {}
  const sources = { ...files }
  let style = stylesheet
  if (style === undefined || usesMonaco) {
    style = availablePath(sources, 'style.css')
    const rules =
      typeof stylesheet === 'string'
        ? [`@import ${JSON.stringify('./' + stylesheet)};`]
        : stylesheet === false
          ? []
          : [
              `@import "${workspace ? '@opentiny/tiny-robot/dist/style.css' : dependencies['@opentiny/tiny-robot/dist/style.css']}" layer(base);`,
              `@import "${cdn}@opentiny/vue-theme@3.22.0/index.min.css" layer(base);`,
            ]
    if (usesMonaco) rules.push(`@import "${monaco}/es2022/editor/editor.api.css";`)
    sources[style] = rules.join('\n') + '\n'
  }
  return createPlaygroundProject({
    framework: 'vue',
    entry,
    ...(style ? { stylesheet: style } : {}),
    files: sources,
    tinyRobotVersion,
    ...(title === undefined ? {} : { title }),
    importMap: { imports: { ...dependencies, ...monacoImports, ...imports } },
  })
}

/** @param {URL | string} base @param {Parameters<typeof createVueDemoProject>[0]} options */
export function createVueDemoUrl(base, options) {
  return makeProjectLink(new URL(base), createVueDemoProject(options))
}
