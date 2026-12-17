import { makeProjectLink } from '../src/project-link.mjs'
import { createPlaygroundProject } from './project-url.mjs'

const cdn = 'https://cdn.jsdelivr.net/npm/'
const esm = 'https://esm.sh/'
const monaco = esm + 'monaco-editor@0.57.0'

/**
 * @param {{ entry: string, files: Record<string, string>, title?: string, tinyRobotVersion?: string, imports?: Record<string, string>, stylesheet?: string | false }} options
 */
export function createVueDemoProject({ entry, files, title, tinyRobotVersion = 'latest', imports = {}, stylesheet }) {
  const bundle = (name, external = 'vue') =>
    `${esm}${name}@${tinyRobotVersion}?bundle&external=${external}&target=es2022`
  const dependencies = {
    '@opentiny/tiny-robot/vanilla': `${cdn}@opentiny/tiny-robot@${tinyRobotVersion}/dist/vanilla/index.js`,
    '@opentiny/tiny-robot/vanilla/style.css': `${cdn}@opentiny/tiny-robot@${tinyRobotVersion}/dist/vanilla/style.css`,
    '@opentiny/tiny-robot/dist/style.css': `${cdn}@opentiny/tiny-robot@${tinyRobotVersion}/dist/style.css`,
    '@opentiny/tiny-robot-kit': bundle('@opentiny/tiny-robot-kit'),
    '@opentiny/tiny-robot-svgs': bundle('@opentiny/tiny-robot-svgs'),
    '@opentiny/tiny-robot-chat': bundle(
      '@opentiny/tiny-robot-chat',
      'vue,@opentiny/vue,@opentiny/tiny-robot,@opentiny/tiny-robot-kit,@opentiny/tiny-robot-svgs',
    ),
    '@opentiny/tiny-robot-chat/dist/style.css': `${cdn}@opentiny/tiny-robot-chat@${tinyRobotVersion}/dist/style.css`,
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
              `@import "${dependencies['@opentiny/tiny-robot/dist/style.css']}" layer(base);`,
              `@import "${cdn}@opentiny/vue-theme@3.22.0/index.min.css" layer(base);`,
            ]
    if (usesMonaco) rules.push(`@import "${monaco}/es2022/editor/editor.api.css";`)
    sources[style] = rules.join('\n') + '\n'
  }
  const startup = availablePath(sources, 'main.ts')
  sources[startup] = [
    "import { createApp } from 'vue'",
    `import App from ${JSON.stringify('./' + entry)}`,
    ...(style ? [`import ${JSON.stringify('./' + style)}`] : []),
    '',
    "createApp(App).mount('#app')",
    '',
  ].join('\n')
  return createPlaygroundProject({
    framework: 'vue',
    entry: startup,
    openFile: entry,
    files: sources,
    tinyRobotVersion,
    ...(title === undefined ? {} : { title }),
    importMap: { imports: { ...dependencies, ...monacoImports, ...imports } },
  })
}

/** @param {Record<string, string>} files @param {string} filename */
function availablePath(files, filename) {
  const dot = filename.lastIndexOf('.')
  const stem = filename.slice(0, dot)
  const extension = filename.slice(dot)
  const paths = Object.keys(files)
  let name = filename
  let suffix = 2
  while (paths.some((path) => path === name || path.startsWith(name + '/'))) {
    name = stem + '-' + suffix++ + extension
  }
  return name
}

/** @param {URL | string} base @param {Parameters<typeof createVueDemoProject>[0]} options */
export function createVueDemoUrl(base, options) {
  return makeProjectLink(new URL(base), createVueDemoProject(options))
}
