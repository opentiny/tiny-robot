import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

/**
 * @param {Record<string, string>} entryPoints
 * @param {string[]} external
 * @returns {Promise<[string, string][]>}
 */
export async function prepareRuntimes(entryPoints, external = []) {
  const { outputFiles } = await build({
    absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
    entryPoints,
    external,
    loader: { '.css': 'text', '.jpg': 'dataurl' },
    outdir: 'vendor',
    write: false,
    bundle: true,
    format: 'esm',
    minify: true,
    target: 'es2022',
    define: {
      'process.env.NODE_ENV': '"production"',
      __VUE_OPTIONS_API__: 'true',
      __VUE_PROD_DEVTOOLS__: 'false',
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
    },
  })
  return outputFiles.map(({ path, text }) => [`vendor/${basename(path)}`, text])
}
