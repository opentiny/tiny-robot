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

const entries = discoverEntries()

export default defineConfig({
  entry: [...entries, 'src/sender/editor/index.ts'],
  format: ['esm', 'cjs'],
  dts: {
    entry: {
      ...Object.fromEntries(entries.map((entry) => [entry.slice(4, -3), entry])),
      'sender/editor/index': 'src/sender/editor/public.d.ts',
    },
  },
  clean: true,
})
