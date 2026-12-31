import fs from 'node:fs'
import path from 'node:path'
import { digest } from './candidate.mjs'
import { demoCheckout, hostProjectsRoot } from './projects.mjs'

function isDemoSource(source, file) {
  const name = path.basename(file)
  if (['node_modules', 'dist', '.angular', 'out-tsc', 'vendor', '.git', '.DS_Store', '.wc-sources.json'].includes(name))
    return false
  if (name === '.env' || (name.startsWith('.env.') && name !== '.env.example')) return false
  if (name.endsWith('.generated.ts')) return false
  return path.relative(source, file).split(path.sep).join('/') !== 'public/candidate.json'
}

function assertSeparateDirectory(source, destination) {
  if (path.resolve(source) === path.resolve(destination)) throw new Error('测试副本必须与示例目录分开')
}

export function copyAppForTest(source, destination) {
  assertSeparateDirectory(source, destination)
  fs.rmSync(destination, { recursive: true, force: true })
  fs.cpSync(source, destination, { recursive: true, filter: (file) => isDemoSource(source, file) })
}

function syncDemoProject(source, destination) {
  assertSeparateDirectory(source, destination)
  const marker = path.join(destination, '.wc-sources.json')
  const recorded = fs.existsSync(marker) ? fs.readFileSync(marker, 'utf8') : '[]'
  const previous = new Map(JSON.parse(recorded))
  const current = new Map()
  fs.cpSync(source, destination, {
    recursive: true,
    filter(file, target) {
      if (!isDemoSource(source, file)) return false
      const stat = fs.lstatSync(file)
      if (stat.isDirectory()) return true
      if (!stat.isFile()) throw new Error(`示例目录只支持普通文件：${file}`)
      const relative = path.relative(source, file)
      const fingerprint = digest(fs.readFileSync(file))
      current.set(relative, fingerprint)
      return previous.get(relative) !== fingerprint || !fs.existsSync(target)
    },
  })
  for (const relative of previous.keys()) {
    const target = path.resolve(destination, relative)
    if (!current.has(relative) && target.startsWith(path.resolve(destination) + path.sep))
      fs.rmSync(target, { force: true })
  }
  // Unchanged manifests and lockfiles in the copy may already point to the current candidate.
  const contents = JSON.stringify([...current])
  if (contents !== recorded) fs.writeFileSync(marker, contents)
}

export function syncHostSources(selected, { checkout = demoCheckout(), destination = hostProjectsRoot } = {}) {
  const shared = 'examples/web-component-shared'
  const directories = [shared, ...selected.map((host) => host.directory)]
  for (const directory of directories) {
    const entry = path.join(checkout, directory, directory === shared ? 'shell.js' : 'package.json')
    if (!fs.statSync(entry, { throwIfNoEntry: false })?.isFile())
      throw new Error(`找不到 ${entry}。请将 TR_CHAT_DEMO_DIR 指向 demo/trchat-web-component-apps 的检出根目录。`)
  }
  for (const directory of directories)
    syncDemoProject(path.join(checkout, directory), path.join(destination, directory))
}
