import { existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'tsup'

function discoverEntries(): string[] {
  const srcDir = resolve(process.cwd(), 'src')
  const entries = ['src/index.ts']
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const subpathIndex = resolve(srcDir, entry.name, 'index.ts')
    if (existsSync(subpathIndex)) {
      entries.push(`src/${entry.name}/index.ts`)
    }
  }
  return entries.sort()
}

export default defineConfig({
  entry: [...discoverEntries(), 'src/sender/editor/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
})
