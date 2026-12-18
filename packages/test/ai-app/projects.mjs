import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const artifactsRoot = path.join(root, '.artifacts/ai-apps')
export const testProjectsRoot = path.join(artifactsRoot, 'projects')
export const appHosts = ['js', 'angular', 'react']

export function resolveDemoApps(checkout = process.env.TR_CHAT_DEMO_DIR || path.join(artifactsRoot, 'demo')) {
  return Object.fromEntries(
    appHosts.map((host) => {
      const directory = path.resolve(checkout, 'examples', `tr-chat-app-${host}`)
      const manifest = path.join(directory, 'package.json')
      if (!fs.statSync(manifest, { throwIfNoEntry: false })?.isFile()) {
        throw new Error(`找不到 ${manifest}。请将 TR_CHAT_DEMO_DIR 指向 demo/trchat-web-component-apps 的检出根目录。`)
      }
      return [host, directory]
    }),
  )
}

export function copyAppForTest(source, destination) {
  if (path.resolve(source) === path.resolve(destination)) throw new Error('测试副本必须与示例目录分开')
  fs.rmSync(destination, { recursive: true, force: true })
  fs.cpSync(source, destination, {
    recursive: true,
    filter(file) {
      const name = path.basename(file)
      if (['node_modules', 'dist', '.angular', 'out-tsc', 'vendor', '.git'].includes(name)) return false
      if (name === '.env' || (name.startsWith('.env.') && name !== '.env.example')) return false
      if (name.endsWith('.generated.ts')) return false
      return path.relative(source, file).split(path.sep).join('/') !== 'public/candidate.json'
    },
  })
}
