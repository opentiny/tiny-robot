import { cpSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { mergeConfig, searchForWorkspaceRoot, type InlineConfig, type Plugin } from 'vite'

export type PreviewViteOptions = Pick<InlineConfig, 'define' | 'resolve' | 'plugins'>

type DemoPreviewOptions = {
  directory: string
  registry: string
  setup?: string
  outDir?: string
  port: number
  devBase?: string
  plugins?: Plugin[]
  vite?: PreviewViteOptions
}

export function createDemoPreviewConfig(
  command: 'serve' | 'build',
  { directory, registry, setup, outDir, port, devBase, plugins = [], vite = {} }: DemoPreviewOptions,
): InlineConfig {
  const root = join(directory, 'preview')
  const source = fileURLToPath(new URL('../preview', import.meta.url))
  cpSync(source, root, { recursive: true })

  return mergeConfig(vite, {
    configFile: false,
    root,
    publicDir: join(directory, 'public'),
    cacheDir: join(directory, '.vite'),
    base: command === 'serve' ? devBase : './',
    plugins: [vue(), ...plugins],
    resolve: {
      alias: {
        '@multi-framework-demo/registry': registry,
        '@multi-framework-demo/setup': setup ?? join(root, 'default-setup.ts'),
        '@multi-framework-demo/frameworks': fileURLToPath(new URL('../frameworks.js', import.meta.url)),
      },
      dedupe: [
        'vue',
        'react',
        'react-dom',
        '@angular/common',
        '@angular/compiler',
        '@angular/core',
        '@angular/platform-browser',
        'rxjs',
      ],
    },
    esbuild: { jsx: 'automatic' },
    // Vite's scan uses jsx-runtime, while the dev transform also imports jsx-dev-runtime.
    optimizeDeps: { include: ['react/jsx-dev-runtime'] },
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      fs: {
        allow: [searchForWorkspaceRoot(root), fileURLToPath(new URL('..', import.meta.url))],
      },
    },
    build: { target: 'es2022', outDir, emptyOutDir: false },
  } satisfies InlineConfig)
}
