import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { packageManagerCommand } from '../../../scripts/package-manager-command.js'
import { workspaceImports, tinyRobotPackages } from './dependency-presets.mjs'
import { prepareRuntimes } from './prepare-assets.mjs'
import { runtimeModules } from './runtime-assets.mjs'

export const root = fileURLToPath(new URL('../../../', import.meta.url))

/** @param {string[]} [packages] */
export function buildWorkspace(packages) {
  const args = packages
    ? ['-r', ...packages.flatMap((name) => ['--filter', './packages/' + name]), 'build']
    : ['build:docs:deps']
  const [command, params, options] = packageManagerCommand('pnpm', args, { cwd: root, maxBuffer: 16 * 1024 * 1024 })
  return promisify(execFile)(command, params, options)
}

/** @returns {Promise<[string, string]>} */
async function prepareWorkspaceEntry([id, path]) {
  const css = path.endsWith('.css')
  const exports = id === '@opentiny/tiny-robot' ? 'export { default } from "' + id + '";' : ''
  const { outputFiles } = await build({
    absWorkingDir: root + 'docs',
    stdin: {
      contents: css ? `@import "${id}";` : `${exports}export * from "${id}"`,
      resolveDir: root + 'docs',
      loader: css ? 'css' : 'js',
    },
    external: ['vue', ...tinyRobotPackages.filter((pkg) => id !== pkg && !id.startsWith(pkg + '/'))],
    loader: { '.css': css ? 'css' : 'empty', '.jpg': 'dataurl', '.svg': 'dataurl', '.png': 'dataurl' },
    bundle: true,
    write: false,
    format: 'esm',
    minify: true,
    target: 'es2022',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  return [path.slice(2), outputFiles[0].text]
}

/** @returns {Promise<[string, string][]>} */
export async function prepareComponentAssets(workspace) {
  const assets = workspace ? await Promise.all(Object.entries(workspaceImports).map(prepareWorkspaceEntry)) : []
  const { componentPeers, docsEntries } = await import('../../../docs/.vitepress/playground/assets.mjs')
  const external = [...Object.values(runtimeModules).flat(), ...Object.values(componentPeers)]
  assets.push(...(await prepareRuntimes(docsEntries(workspace), external)))
  return assets
}
