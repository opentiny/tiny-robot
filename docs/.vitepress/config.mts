import { workspaceUpdates } from '../../packages/multi-framework-playground/scripts/workspace-updates.mjs'
import vueJsx from '@vitejs/plugin-vue-jsx'
import { fileURLToPath } from 'url'
import { normalizePath, type Plugin } from 'vite'
import { defineConfigWithTheme, type DefaultTheme } from 'vitepress'
import { multiFrameworkDemo } from '@opentiny/vitepress-plugin-multi-framework-demo'
import { docsDemoMarkdown } from './plugins/docs-demo'
import { createPlaygroundLinks, playgroundExamples, playgroundPath } from './plugins/demo-playground.mjs'
import { MarkdownBadgePlugin, SidebarBadgePlugin } from './plugins/badge'
import { themeConfig } from './themeConfig'
import { vanillaThemePlugin } from '../../packages/components/scripts/vanilla-theme.mjs'
import { resolveSourceLinks } from './source-links'

type DocsThemeConfig = DefaultTheme.Config & { sourceLinks: ReturnType<typeof resolveSourceLinks> }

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
// Production serves the legacy directory index from public assets. VitePress dev needs an explicit route.
const legacyPlaygroundPath = `${base.replace(/\/$/, '')}/playground`
const legacyPlaygroundRedirect: Plugin = {
  name: 'tiny-robot-legacy-playground-redirect',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const url = new URL(request.url ?? '/', 'http://localhost')
      if (url.pathname !== legacyPlaygroundPath && url.pathname !== `${legacyPlaygroundPath}/`) {
        return next()
      }

      response
        .writeHead(302, {
          Location: `${legacyPlaygroundPath}/index.html${url.search}`,
        })
        .end()
    })
  },
}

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
  previewPath: 'demos',
  vueExamplesDir: demoDirectory,
  previewSetup: fileURLToPath(new URL('../demos/multi-framework/preview-setup.ts', import.meta.url)),
  playground: {
    path: playgroundPath,
    examples: playgroundExamples,
    projectLinks: (sources) => createPlaygroundLinks(base, sources),
  },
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
export default defineConfigWithTheme<DocsThemeConfig>({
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
    define: { __PLAYGROUND_USE_WORKSPACE__: JSON.stringify(process.env.PLAYGROUND_USE_WORKSPACE === 'true') },
    plugins: [
      process.env.PLAYGROUND_USE_WORKSPACE === 'true' && workspaceUpdates({ docs: true }),
      demos.vitePlugin,
      vueJsx(),
      SidebarBadgePlugin(),
      vanillaThemePlugin(),
      legacyPlaygroundRedirect,
    ],
    server: {
      open: true,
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
    sourceLinks: resolveSourceLinks(),
    search: {
      provider: 'local',
    },
  },
})
