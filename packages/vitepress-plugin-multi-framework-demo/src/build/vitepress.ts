import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { build, createServer, normalizePath, type Plugin } from 'vite'
import type { SiteConfig, UserConfig } from 'vitepress'
import type { DemoSnippet } from './dependencies.js'
import type { Framework } from '../frameworks.js'
import { demoRegistryPath, type PlaygroundExample } from './prepare.js'
import { createDemoSnapshot, publishDevSnapshot } from './snapshot.js'
import { createPreviewPages, previewPageMiddleware, writePreviewPages } from './preview-pages.js'
import { collectVueDemos, vueDemoRegistry } from './vue-demos.js'
import { createDemoPreviewConfig, type PreviewViteOptions } from './vite.config.js'

type ProjectLinks = Readonly<Record<string, Partial<Record<Framework, string>>>>
type PlaygroundSources = ReadonlyMap<string, Partial<Record<Framework, PlaygroundExample>>>

export type DemoOptions = {
  examplesDir: string
  registry?: string
  vueExamplesDir?: string
  previewSetup?: string
  previewPort?: number
  previewPath?: string
  previewVite?: PreviewViteOptions
  playground?: {
    path: string
    examples?: readonly string[]
    projectLinks?: ProjectLinks | ((sources: PlaygroundSources) => ProjectLinks | Promise<ProjectLinks>)
  }
}

export type DemoVitePlugin = NonNullable<NonNullable<UserConfig['vite']>['plugins']>[number]

const packageName = '@opentiny/vitepress-plugin-multi-framework-demo'
const playgroundModule = 'virtual:multi-framework-demo-playground'
const resolvedPlaygroundModule = '\0' + playgroundModule

export function createDemoVitePlugin(
  options: DemoOptions,
  onPrepared: (snippets: ReadonlyMap<string, DemoSnippet>) => void,
): DemoVitePlugin {
  const examplesDir = resolve(options.examplesDir)
  const customRegistry = options.registry && resolve(options.registry)
  const vueExamplesDir = options.vueExamplesDir && resolve(options.vueExamplesDir)
  const setup = options.previewSetup && resolve(options.previewSetup)
  const vueDemos = () =>
    vueExamplesDir
      ? collectVueDemos(vueExamplesDir, customRegistry ? undefined : examplesDir)
      : new Map<string, string>()
  const port = options.previewPort ?? 4318
  const previewDir = (options.previewPath ?? '_examples').replace(/^\/|\/$/g, '')
  if (!/^[a-z0-9_-]+$/i.test(previewDir)) throw new Error('previewPath 必须是单个目录名')
  const previewPath = '/' + previewDir
  const playground = options.playground
  if (playground && !/^\/(?:[\w-]+\/)*[\w-]+\.html$/.test(playground.path)) {
    throw new Error('playground.path 必须是站点内以 / 开头的 HTML 页面路径')
  }

  let cacheRoot: string
  let isClientBuild = false
  let isServerBuild = false
  let buildSnapshot: Promise<Awaited<ReturnType<typeof createDemoSnapshot>>> | undefined
  let closePreview: (() => Promise<void>) | undefined

  const usesLinkFactory = typeof playground?.projectLinks === 'function'
  const newSnapshot = () =>
    createDemoSnapshot(examplesDir, !customRegistry, cacheRoot, playground?.examples, !usesLinkFactory)
  let playgroundConfig = 'null'

  async function serializePlayground(sources: PlaygroundSources) {
    if (!playground) return 'null'
    const { path, examples, projectLinks } = playground
    return JSON.stringify({
      path,
      examples,
      projectLinks: typeof projectLinks === 'function' ? await projectLinks(sources) : projectLinks,
    })
  }

  function getDevBase(base = '/') {
    return base.replace(/\/$/, '') + previewPath + '/'
  }

  function claimsPreviewPath(path: string) {
    const normalized = normalizePath(path).replace(/^\/|\/$/g, '')
    return normalized === previewDir || normalized.startsWith(previewDir + '/')
  }

  function rejectConflict(path: string): never {
    throw new Error(`多框架 Demo 的 previewPath「${previewDir}」与站点资源冲突：${path}。请设置其他 previewPath。`)
  }

  function useSnippets(directory: string, snippets: ReadonlyMap<string, DemoSnippet>) {
    const output = join(directory, '.generated')
    onPrepared(
      new Map(
        [...snippets].map(([source, snippet]) => [
          source,
          {
            ...snippet,
            file: join(output, snippet.file),
            files: snippet.files.map((dependency) => ({ ...dependency, file: join(output, dependency.file) })),
          },
        ]),
      ),
    )
  }

  function registryPlugins(directory: string): Plugin[] {
    if (!customRegistry) return []
    // Legacy registry imports still refer to generated paths relative to examplesDir.
    return [
      {
        name: 'multi-framework-demo:registry-snapshot',
        enforce: 'pre',
        resolveId(source, importer) {
          if (!importer || (!source.startsWith('.') && !isAbsolute(source))) return
          const [file, query] = source.split('?', 2)
          const path = relative(examplesDir, resolve(dirname(importer.split('?')[0]), file))
          const [outputDir] = path.split(sep)
          if (outputDir !== '.generated' && outputDir !== '.angular') return
          const target = join(directory, path) + (query ? `?${query}` : '')
          return this.resolve(target, importer, { skipSelf: true })
        },
      },
    ]
  }

  async function closeBuildSnapshot() {
    const pending = buildSnapshot
    buildSnapshot = undefined
    if (pending)
      await pending.then(
        (snapshot) => snapshot.dispose(),
        () => {},
      )
  }

  return {
    name: 'multi-framework-demo',
    resolveId(id) {
      if (id === playgroundModule) return resolvedPlaygroundModule
    },
    load(id) {
      if (id === resolvedPlaygroundModule) return 'export default ' + playgroundConfig
    },
    config(viteConfig, { command }) {
      const define = {
        __MULTI_FRAMEWORK_DEMO_PREVIEW_PATH__: JSON.stringify(previewPath),
        __MULTI_FRAMEWORK_DEMO_CUSTOM_REGISTRY__: JSON.stringify(Boolean(customRegistry)),
      }
      // The theme entry imports a Vue SFC, so both rendering and dependency
      // optimization must leave that import to Vite's Vue plugin.
      const ssr = { noExternal: [packageName] }
      if (command !== 'serve') return { define, ssr }

      return {
        define,
        ssr,
        optimizeDeps: { exclude: [`${packageName}/client`] },
        server: {
          proxy: { [getDevBase(viteConfig.base)]: { target: `http://127.0.0.1:${port}`, ws: true } },
        },
      }
    },
    configResolved(config) {
      const site = (config as typeof config & { vitepress?: SiteConfig }).vitepress
      if (site?.mpa) throw new Error('多框架 Demo 需要 VitePress 的 SPA 模式')
      if (site?.assetsDir && claimsPreviewPath(site.assetsDir)) rejectConflict(site.assetsDir)
      if (claimsPreviewPath(config.build.assetsDir)) rejectConflict(config.build.assetsDir)
      const page = site?.pages?.find((path) => claimsPreviewPath(site.rewrites?.map[path] ?? path))
      if (page) rejectConflict(page)
      if (config.publicDir && existsSync(join(config.publicDir, previewDir))) {
        rejectConflict(join(config.publicDir, previewDir))
      }
      cacheRoot = join(site?.root ?? config.root, '.vitepress', '.multi-framework-demo')
      isClientBuild = config.command === 'build' && !config.build.ssr
      isServerBuild = config.command === 'build' && Boolean(config.build.ssr)
    },
    async buildStart() {
      if (!isClientBuild && !isServerBuild) return
      const snapshot = await (buildSnapshot ??= newSnapshot())
      playgroundConfig = await serializePlayground(snapshot.playground)
      useSnippets(snapshot.directory, snapshot.snippets)
    },
    async buildEnd(error) {
      if (error) await closeBuildSnapshot()
    },
    async configureServer(server) {
      mkdirSync(cacheRoot, { recursive: true })
      const directory = mkdtempSync(join(cacheRoot, 'dev-'))
      const dispose = () => {
        process.off('exit', dispose)
        rmSync(directory, { recursive: true, force: true })
      }
      process.once('exit', dispose)

      let ids: readonly string[] = []
      const rebuild = async () => {
        const snapshot = await newSnapshot()
        try {
          const nextPlaygroundConfig = await serializePlayground(snapshot.playground)
          publishDevSnapshot(directory, snapshot)
          ids = snapshot.exampleIds
          useSnippets(directory, snapshot.snippets)
          if (nextPlaygroundConfig === playgroundConfig) return false

          playgroundConfig = nextPlaygroundConfig
          const module = server.moduleGraph.getModuleById(resolvedPlaygroundModule)
          if (module) server.moduleGraph.invalidateModule(module)
          return true
        } finally {
          snapshot.dispose()
        }
      }

      const startPreview = async () => {
        await rebuild()
        const preview = await createServer(
          createDemoPreviewConfig('serve', {
            directory,
            registry: customRegistry || demoRegistryPath(directory),
            setup,
            port,
            devBase: getDevBase(server.config.base),
            vite: options.previewVite,
            plugins: [
              ...registryPlugins(directory),
              vueDemoRegistry(vueDemos, vueExamplesDir),
              previewPageMiddleware((page) => createPreviewPages(ids, vueDemos().keys(), page)),
            ],
          }),
        )
        try {
          await preview.listen()
          return preview
        } catch (error) {
          await preview.close()
          throw error
        }
      }
      const preview = await startPreview().catch((error) => {
        dispose()
        throw error
      })

      let revision = Promise.resolve()
      let failed = false
      let timer: ReturnType<typeof setTimeout> | undefined
      const scheduleRebuild = (event: string, file: string) => {
        if (event !== 'add' && event !== 'change' && event !== 'unlink') return

        const path = relative(examplesDir, file)
        if (isAbsolute(path) || path.split(sep).some((part) => part.startsWith('.') || part === 'node_modules')) return
        if (path.split(sep).length < 3) return

        clearTimeout(timer)
        timer = setTimeout(() => {
          revision = revision
            .then(async () => {
              const playgroundChanged = await rebuild()
              if (failed || playgroundChanged) server.ws.send({ type: 'full-reload', path: '*' })
              failed = false
            })
            .catch((error: Error) => {
              failed = true
              server.config.logger.error(error.message)
              server.ws.send({ type: 'error', err: { message: error.message, stack: error.stack ?? '' } })
            })
        }, 40)
      }

      preview.watcher.add(directory)
      server.watcher.add([examplesDir, directory]).on('all', scheduleRebuild)
      closePreview = async () => {
        clearTimeout(timer)
        server.watcher.off('all', scheduleRebuild)
        await server.watcher.unwatch(directory)
        try {
          await revision
          await preview.close()
        } finally {
          dispose()
        }
      }
    },
    async closeBundle() {
      await closePreview?.()
      closePreview = undefined
      if (isServerBuild) await closeBuildSnapshot()
    },
    async writeBundle({ dir }, bundle) {
      if (!isClientBuild || !dir || !buildSnapshot) return

      try {
        const snapshot = await buildSnapshot
        const outDir = resolve(dir, previewDir)
        const conflict = Object.keys(bundle).find(claimsPreviewPath)
        if (conflict || existsSync(outDir)) rejectConflict(conflict ?? outDir)
        const entries = vueDemos()
        const pages = createPreviewPages(snapshot.exampleIds, entries.keys())
        await build(
          createDemoPreviewConfig('build', {
            directory: snapshot.directory,
            registry: customRegistry || demoRegistryPath(snapshot.directory),
            setup,
            port,
            outDir,
            vite: options.previewVite,
            plugins: [...registryPlugins(snapshot.directory), vueDemoRegistry(() => entries)],
          }),
        )
        writePreviewPages(outDir, pages)
      } catch (error) {
        await closeBuildSnapshot()
        throw error
      }
    },
  }
}
