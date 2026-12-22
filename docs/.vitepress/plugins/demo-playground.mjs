import { tinyRobotImports } from '@opentiny/tiny-robot-multi-framework-playground/dependency-presets'
import { runtimeAssets } from '@opentiny/tiny-robot-multi-framework-playground/demo-project'
import { createPlaygroundUrl } from '@opentiny/tiny-robot-multi-framework-playground/project-url'
import { componentImports } from '../playground/assets.mjs'

export const playgroundExamples = [
  'counter-basic',
  'anchor-basic',
  'anchor-search',
  'model-selector-basic',
  'model-selector-search-and-group',
  'model-selector-reasoning-effort',
  'model-selector-variants',
  'model-selector-trigger-text',
  'model-selector-icon-trigger',
  'model-selector-slots',
  'model-selector-controlled',
]
export const playgroundPath = '/demo-playground/index.html'

function componentProject(framework) {
  if (framework === 'vue' && process.env.PLAYGROUND_USE_WORKSPACE !== 'true') {
    const version = 'latest'
    const style = tinyRobotImports(version)['@opentiny/tiny-robot/dist/style.css']
    return { tinyRobotVersion: version, importMap: { imports: { '@opentiny/tiny-robot-styles': style } } }
  }
  return { importMap: { imports: componentImports(framework, runtimeAssets[framework]) } }
}

export async function createPlaygroundLinks(base, sources) {
  const url = new URL(base.replace(/\/$/, '') + playgroundPath, 'https://docs.opentiny.design')
  const links = {}
  for (const [id, examples] of sources) {
    const counter = id === 'counter-basic'
    const angularExport = counter ? 'Counter' : 'Demo'
    links[id] = {}
    for (const [framework, { entry, files }] of Object.entries(examples)) {
      const link = await createPlaygroundUrl(url, {
        framework,
        entry,
        componentExport: framework === 'angular' ? angularExport : 'default',
        ...(counter ? { title: '计数器' } : componentProject(framework)),
        files,
      })
      links[id][framework] = new URL(link).hash
    }
  }
  return links
}
