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
