import { componentEntry } from '../src/component-entry.mjs'
import { availablePath } from './file-path.mjs'
import { createPlaygroundUrl } from './project-url.mjs'
import { bundledRuntimes } from './runtime-assets.mjs'

export { bundledRuntimes, runtimeAssets, runtimeModules } from './runtime-assets.mjs'

export function createDemoProject(framework, { entry, files }, title, namedExport) {
  const { imports } = bundledRuntimes[framework]
  return {
    framework,
    entry,
    componentExport: namedExport ?? 'default',
    ...(title === undefined ? {} : { title }),
    files: {
      ...files,
      'import-map.json': JSON.stringify({ imports }, null, 2) + '\n',
    },
  }
}

/**
 * @param {URL | string} base
 * @param {{ framework: import('../src/project-link.mjs').Framework, entry: string, files: Record<string, string>, title?: string, componentExport?: string }} options
 */
export function createDemoUrl(base, { framework, entry, files, title, componentExport = 'default' }) {
  const startup = availablePath(files, framework === 'react' ? 'main.tsx' : 'main.ts')
  return createPlaygroundUrl(base, {
    framework,
    entry: startup,
    openFile: entry,
    ...(title === undefined ? {} : { title }),
    files: { ...files, [startup]: componentEntry(framework, entry, componentExport) },
  })
}
