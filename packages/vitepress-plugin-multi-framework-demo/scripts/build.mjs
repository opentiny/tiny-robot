import { execFileSync } from 'node:child_process'
import { cp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')

await rm(dist, { recursive: true, force: true })
execFileSync(
  process.execPath,
  [fileURLToPath(import.meta.resolve('typescript/bin/tsc')), '-p', 'tsconfig.build.json'],
  {
    cwd: root,
    stdio: 'inherit',
  },
)

// Components are copied as Vue sources. Keep their ambient types reachable inside the published dist directory.
const clientTypes = join(dist, 'client.d.ts')
const declaration = await readFile(clientTypes, 'utf8')
await writeFile(
  clientTypes,
  `/// <reference path="./playground.d.ts" />
${declaration}`,
)

const assets = ['components', 'preview', 'build/tsconfig.angular.json', 'playground.d.ts']
await Promise.all(assets.map((asset) => cp(join(root, 'src', asset), join(dist, asset), { recursive: true })))
