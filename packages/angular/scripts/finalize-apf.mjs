import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pkgDir = path.resolve(__dirname, '..')
const distPkgPath = path.join(pkgDir, 'dist/package.json')
const rootPackagesDir = path.resolve(pkgDir, '..')

const distPkg = JSON.parse(fs.readFileSync(distPkgPath, 'utf8'))
const versionByName = new Map()

for (const entry of fs.readdirSync(rootPackagesDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue
  const candidate = path.join(rootPackagesDir, entry.name, 'package.json')
  if (!fs.existsSync(candidate)) continue
  const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8'))
  if (parsed.name && parsed.version) {
    versionByName.set(parsed.name, parsed.version)
  }
}

for (const section of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
  const deps = distPkg[section]
  if (!deps) continue
  for (const [depName, depVersion] of Object.entries(deps)) {
    if (typeof depVersion === 'string' && depVersion.startsWith('workspace:')) {
      const resolved = versionByName.get(depName)
      if (!resolved) {
        throw new Error(`Unable to resolve workspace dependency ${depName} in Angular APF dist/package.json`)
      }
      deps[depName] = `^${resolved}`
    }
  }
}

delete distPkg.files
fs.writeFileSync(distPkgPath, `${JSON.stringify(distPkg, null, 2)}\n`, 'utf8')
console.log('[tiny-robot-angular] Resolved workspace:* ranges in dist/package.json for APF publishing')
