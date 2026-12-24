import { existsSync, readdirSync, statSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkgDir = resolve(__dirname, '..')
const srcDir = resolve(pkgDir, 'src')
const distBundle = resolve(pkgDir, 'dist/fesm2022/opentiny-tiny-robot-angular.mjs')

function collectSourceMtimes(dir, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = resolve(dir, entry.name)
    if (entry.isDirectory()) {
      collectSourceMtimes(fullPath, acc)
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.html')) {
      acc.push({ file: relative(pkgDir, fullPath), mtimeMs: statSync(fullPath).mtimeMs })
    }
  }
  return acc
}

if (!existsSync(distBundle)) {
  console.error(
    '[tiny-robot-angular] Missing APF build output (dist/fesm2022/opentiny-tiny-robot-angular.mjs). Run `pnpm -F @opentiny/tiny-robot-angular build` before running Angular tests.',
  )
  process.exit(1)
}

const distMtimeMs = statSync(distBundle).mtimeMs
const staleFiles = collectSourceMtimes(srcDir).filter((item) => item.mtimeMs > distMtimeMs)

if (staleFiles.length > 0) {
  console.error(
    `[tiny-robot-angular] APF dist bundle is older than ${staleFiles.length} source file(s): ${staleFiles
      .map((item) => item.file)
      .join(', ')}.`,
  )
  console.error('Run `pnpm -F @opentiny/tiny-robot-angular build` before running Angular tests.')
  process.exit(1)
}
