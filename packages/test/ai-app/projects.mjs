import fs from 'node:fs'
import path from 'node:path'
import { demoCheckout, root } from '../../../scripts/web-component/projects.mjs'
export { copyAppForTest } from '../../../scripts/web-component/demo-sources.mjs'

const artifactsRoot = path.join(root, '.artifacts/ai-apps')
export const testProjectsRoot = path.join(artifactsRoot, 'projects')
export const appHosts = ['js', 'angular', 'react']

export function resolveDemoApps(checkout = demoCheckout()) {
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
