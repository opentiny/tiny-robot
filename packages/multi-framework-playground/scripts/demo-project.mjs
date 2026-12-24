import { makeProjectLink } from '../src/project-link.mjs'
import { createPlaygroundProject } from './project-url.mjs'

export { bundledRuntimes, runtimeAssets, runtimeModules } from './runtime-assets.mjs'

export function createDemoProject(framework, { entry, files }, title, namedExport) {
  return createPlaygroundProject({
    framework,
    entry,
    componentExport: namedExport,
    ...(title === undefined ? {} : { title }),
    files,
  })
}

/**
 * @param {URL | string} base
 * @param {{ framework: import('../src/project-link.mjs').Framework, entry: string, files: Record<string, string>, title?: string, componentExport?: string }} options
 */
export function createDemoUrl(base, { framework, entry, files, title, componentExport }) {
  return makeProjectLink(new URL(base), createDemoProject(framework, { entry, files }, title, componentExport))
}
