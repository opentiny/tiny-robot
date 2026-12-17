import vueJsx from '@vitejs/plugin-vue-jsx'
import { fileURLToPath } from 'url'
import { normalizePath } from 'vite'
import { defineConfig } from 'vitepress'
import { multiFrameworkDemo } from '@opentiny/vitepress-plugin-multi-framework-demo'
import { docsDemoMarkdown } from './plugins/docs-demo'
import { createPlaygroundLinks, playgroundPath } from './plugins/demo-playground.mjs'
import { MarkdownBadgePlugin, SidebarBadgePlugin } from './plugins/badge'
import { themeConfig } from './themeConfig'
import { vanillaThemePlugin } from '../../packages/components/scripts/vanilla-theme.mjs'

const devAlias = {
  '@opentiny/tiny-robot/vanilla/style.css': fileURLToPath(
    new URL('../../packages/components/src/vanilla/style.css', import.meta.url),
  ),
  '@opentiny/tiny-robot/vanilla': fileURLToPath(
    new URL('../../packages/components/src/vanilla/index.ts', import.meta.url),
  ),
  '@opentiny/tiny-robot': fileURLToPath(new URL('../../packages/components/src', import.meta.url)),
  '@opentiny/tiny-robot-kit': fileURLToPath(new URL('../../packages/kit/src', import.meta.url)),
  '@opentiny/tiny-robot-style': fileURLToPath(
    new URL('../../packages/components/src/styles/root.css', import.meta.url),
  ),
}

const prodAlias = {
  '@opentiny/tiny-robot-style': '@opentiny/tiny-robot/dist/style.css',
}

const base = process.env.VITEPRESS_BASE || '/'
const demoDirectory = normalizePath(fileURLToPath(new URL('../demos/', import.meta.url)))
const alias = [
  ...(process.env.VP_MODE === 'development'
    ? [
        {
          find: /^@opentiny\/tiny-robot\/dist\/style\.css$/,
          replacement: fileURLToPath(new URL('../../packages/components/src/styles/root.css', import.meta.url)),
        },
        {
          find: /^@opentiny\/tiny-robot-chat$/,
          replacement: fileURLToPath(new URL('../../packages/chat/src/index.ts', import.meta.url)),
        },
      ]
    : []),
  ...Object.entries(process.env.VP_MODE === 'development' ? devAlias : prodAlias).map(([find, replacement]) => ({
    find,
    replacement,
  })),
]

const demos = multiFrameworkDemo({
  examplesDir: fileURLToPath(new URL('../demos/multi-framework', import.meta.url)),
  registry: fileURLToPath(new URL('../demos/multi-framework/registry.ts', import.meta.url)),
  playground: { path: playgroundPath, projectLinks: await createPlaygroundLinks(base) },
  previewVite: {
    resolve: { alias },
    plugins: [
      vueJsx({ exclude: /\/\.generated\// }),
      {
        name: 'tiny-robot-docs-demo-base',
        enforce: 'pre',
        config: {
          order: 'post',
          handler() {
            return { esbuild: { include: /(?:\.[cm]?ts$|\/\.generated\/.*\.[jt]sx$)/ } }
          },
        },
        transform(source, id) {
          if (!id.startsWith(demoDirectory)) return
          if (!source.includes('import.meta.env.BASE_URL')) return
          // The iframe bundle has its own asset base. Demo API and public asset URLs use the docs base.
          return source.replaceAll('import.meta.env.BASE_URL', JSON.stringify(base))
        },
      },
    ],
  },
})

// https://vitepress.dev/reference/site-config
export default defineConfig({
  title: 'TinyRobot',
  description: 'TinyRobot',
  srcDir: 'src',
  outDir: 'dist',
  base,
  head: [
    [
      'link',
      {
        rel: 'icon',
        href: `${base.replace(/\/$/, '')}/logo-mini.svg`,
      },
    ],
  ],
  vite: {
    plugins: [demos.vitePlugin, vueJsx(), SidebarBadgePlugin(), vanillaThemePlugin()],
    server: {
      open: true,
      proxy: process.env.VP_MODE === 'development' ? { '/playground': 'http://localhost:5184' } : undefined,
    },
    resolve: {
      alias,
    },
  },
  markdown: {
    config: (md) => {
      md.use(docsDemoMarkdown)
      md.use(demos.markdownPlugin)
      // 添加 Markdown 内容中的版本标记支持
      md.use(MarkdownBadgePlugin)
    },
  },
  themeConfig: {
    // https://vitepress.dev/reference/default-theme-config
    logo: '/logo-mini.svg',
    siteTitle: 'TinyRobot',
    ...themeConfig,
    search: {
      provider: 'local',
    },
  },
})
