import { makeProjectLink } from '../src/project-link.mjs'
import { bundledRuntimes } from './runtime-assets.mjs'

/**
 * @typedef {Omit<import('../src/project-link.mjs').PlaygroundProject, 'files'> & {
 *   files: Record<string, string>,
 *   tinyRobotVersion?: string,
 *   importMap?: { imports: Record<string, string> },
 * }} ProjectUrlOptions
 */

/** @param {ProjectUrlOptions} options */
export function createPlaygroundProject({ tinyRobotVersion, importMap, ...project }) {
  const runtime = bundledRuntimes[project.framework]
  if (!runtime) throw new Error('不支持的 Playground 框架。')

  let componentImports = {}
  if (tinyRobotVersion !== undefined) {
    if (project.framework !== 'vue' || !/^(?:latest|\d+\.\d+\.\d+(?:-[\w.-]+)?)$/.test(tinyRobotVersion)) {
      throw new Error('TinyRobot 组件库版本需要 Vue 项目和 latest 或完整版本号。')
    }
    const tinyVue = 'https://cdn.jsdelivr.net/npm/@opentiny/vue-runtime@3/dist3/'
    componentImports = {
      '@opentiny/tiny-robot': `https://esm.sh/@opentiny/tiny-robot@${tinyRobotVersion}?bundle&external=vue,@opentiny/vue&target=es2022`,
      '@opentiny/vue': tinyVue + 'tiny-vue-pc.mjs',
      '@opentiny/vue-common': tinyVue + 'tiny-vue-common.mjs',
      '@opentiny/vue-icon': tinyVue + 'tiny-vue-icon.mjs',
      '@opentiny/vue-locale': tinyVue + 'tiny-vue-locale.mjs',
      echarts: 'https://esm.sh/echarts@5.6.0?bundle&target=es2022',
    }
  }

  const savedMap = JSON.parse(project.files['import-map.json'] ?? '{}')
  const imports = { ...runtime.imports, ...componentImports, ...savedMap.imports, ...importMap?.imports }
  return {
    ...project,
    files: { ...project.files, 'import-map.json': JSON.stringify({ imports }, null, 2) + '\n' },
  }
}

/** @param {URL | string} base @param {ProjectUrlOptions} options */
export function createPlaygroundUrl(base, options) {
  return makeProjectLink(new URL(base), createPlaygroundProject(options))
}
