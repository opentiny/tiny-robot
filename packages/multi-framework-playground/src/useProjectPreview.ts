import { computed, onMounted, onUnmounted, reactive, shallowRef, watch } from 'vue'
import type { compileExample } from './compile'
import { importMapFile } from './import-map'
import { makeProjectLink, projectHashPrefix, readProjectSnapshot, type PlaygroundProject } from './project-link.mjs'
import { previewDocument, previewErrorType, previewReadyType } from './preview'
import { compilationProblems, type Problem } from './problems'
import { bundledModuleURLs, bundledRuntimeAssets } from './runtime-presets'
import { starterLinks } from './starter-links'
import { resolvePreviewImports } from './preview-dependencies'
import { preparePreviewModuleGraph } from './preview-module-graph'
import { restorePreviewStyles, discoverPreviewStyles, loadWorkspaceStyles } from './preview-styles'

declare const __PLAYGROUND_WATCH__: boolean

export type Draft = PlaygroundProject & { file: string }
type PreviewOutput = Awaited<ReturnType<typeof compileExample>>
type PreviewModuleLookup = {
  key: string
  graph: ReturnType<typeof preparePreviewModuleGraph>
  abort: AbortController
  started: boolean
}

function sameProjectContent(left: PlaygroundProject, right: PlaygroundProject) {
  const files = Object.keys(left.files)
  return (
    left.entry === right.entry &&
    left.stylesheet === right.stylesheet &&
    files.length === Object.keys(right.files).length &&
    files.every((name) => Object.hasOwn(right.files, name) && left.files[name] === right.files[name])
  )
}

function samePreview(previous: PreviewOutput, next: PreviewOutput) {
  return (
    previous.js === next.js &&
    previous.css === next.css &&
    Object.keys(previous.imports).length === Object.keys(next.imports).length &&
    Object.entries(next.imports).every(([name, url]) => previous.imports[name] === url)
  )
}

function workspacePaths(output: PreviewOutput, bundled: Set<string>) {
  // Use the same resolved URLs as the script and stylesheet loaders, including same-origin HTTPS mappings.
  const base = new URL('.', location.href).href
  const paths = [...Object.values(output.imports), ...output.stylesheets].flatMap((url) => {
    if (!bundled.has(url)) return []
    const path = url.slice(base.length)
    return Object.hasOwn(bundledRuntimeAssets, path) ? [] : [path]
  })
  return [...new Set(paths)].sort().join('\n')
}

type WorkspaceVersion = ReadonlyMap<string, string>

// Short checks leave HTTP connections available when many demo tabs share the dev server.
function watchWorkspaceAssets(paths: string[], observe: (version: WorkspaceVersion) => void) {
  const controller = new AbortController()
  const assets = paths.map((path) => ({ path, url: new URL(path, location.href).href }))
  let current: WorkspaceVersion | undefined
  let timer: number
  async function checkUpdates() {
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(4_000)])
      const response = await fetch('./workspace-updates', { signal })
      if (!response.ok) return
      const versions: Record<string, string> = await response.json()
      if (signal.aborted) return
      // Keep the same identity across polls until a watched asset changes.
      if (!current || assets.some(({ path, url }) => current?.get(url) !== versions[path])) {
        current = new Map(assets.map(({ path, url }) => [url, versions[path]]))
      }
      observe(current)
    } catch {
      // The dev server may be restarting. Compare with the last successful check.
    } finally {
      if (!controller.signal.aborted) timer = window.setTimeout(checkUpdates, 1200)
    }
  }
  void checkUpdates()
  return () => {
    controller.abort()
    clearTimeout(timer)
  }
}

export function useProjectPreview(onOpenProject: () => void) {
  const bundled = bundledModuleURLs(location.href)
  const remoteStyles = (output: PreviewOutput) => output.stylesheets.filter((url) => !bundled.has(url))
  const saved = shallowRef<PlaygroundProject>()
  const draft = shallowRef<Draft>()
  const dirty = computed(() => !!draft.value && (!saved.value || !sameProjectContent(draft.value, saved.value)))
  const frame = shallowRef<{
    document: string
    revision: number
    output: PreviewOutput
    statusKey: string
    workspaceVersion?: WorkspaceVersion
  }>()
  const previewFrame = shallowRef<HTMLIFrameElement>()
  const buildProblems = shallowRef<Problem[]>([])
  const runtimeProblem = shallowRef<Problem>()
  const problems = computed(() =>
    runtimeProblem.value ? [...buildProblems.value, runtimeProblem.value] : buildProblems.value,
  )
  const error = shallowRef('')
  const loading = shallowRef(true)
  const saveError = shallowRef('')
  let abort = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  let saveTimer: ReturnType<typeof setTimeout> | undefined
  let revision = 0
  let compiledRevision = -1
  let frameReady = false
  const watchedPaths = shallowRef('')
  let workspaceVersion: WorkspaceVersion | undefined
  let failedWorkspaceVersion: WorkspaceVersion | undefined
  let moduleRevision = -1
  let moduleRetry: { after: number; nextDelay: number } | undefined
  const validation = shallowRef<'pending' | 'ready' | 'failed'>('pending')

  let activeHash: string | undefined
  let checkpoint: { statusKey: string; project?: PlaygroundProject; url: string } | undefined
  let previewModuleLookup: PreviewModuleLookup | undefined

  function lookupPreviewModules({ dependencies, imports }: PreviewOutput) {
    const entries = dependencies.map(({ name, url }) => [name, url])
    const key = JSON.stringify([
      entries,
      Object.keys(imports)
        .sort()
        .map((name) => [name, imports[name]]),
    ])
    if (previewModuleLookup?.key === key) return previewModuleLookup

    previewModuleLookup?.abort.abort()
    previewModuleLookup = {
      key,
      graph: preparePreviewModuleGraph(dependencies, imports, location.href),
      abort: new AbortController(),
      started: false,
    }
    return previewModuleLookup
  }

  function discoverPreviewModules() {
    if (!previewModuleLookup || previewModuleLookup.started) return
    previewModuleLookup.started = true
    void previewModuleLookup.graph.discover(previewModuleLookup.abort.signal)
  }

  async function compile(current: number, project: Draft) {
    let fetchingModules = false
    try {
      const { compileExample } = await import('./compile')
      if (current !== revision) return
      const result = await compileExample({ ...project, files: { ...project.files } }, location.href)
      if (current !== revision) return
      buildProblems.value = []
      if (__PLAYGROUND_WATCH__) watchedPaths.value = workspacePaths(result, bundled)
      // A poll can finish while modules are loading. Keep the pre-fetch version with this frame.
      const version = workspaceVersion
      moduleRevision = current
      if (frame.value && frame.value.workspaceVersion === version && samePreview(frame.value.output, result)) {
        compiledRevision = current
        updatePreviewValidation()
        return
      }
      fetchingModules = true
      const { signal } = abort
      async function loadBundle(url: string) {
        if (!__PLAYGROUND_WATCH__) return fetch(url, { signal })
        const response = await fetch(url, { signal, redirect: 'error' })
        // A rebuild can finish and revert between two polls. Verify each file against the same snapshot.
        if (response.ok && version?.has(url) && response.headers.get('ETag') !== `"${version.get(url)}"`) {
          throw new Error('工作区构建已切换，正在重新加载预览。')
        }
        return response
      }
      const localStyles = __PLAYGROUND_WATCH__ ? result.stylesheets.filter((url) => bundled.has(url)) : []
      const [runtime, css] = await Promise.all([
        resolvePreviewImports(result, location.href, loadBundle),
        localStyles.length ? loadWorkspaceStyles(result.css, localStyles, loadBundle) : result.css,
      ])
      fetchingModules = false
      if (current !== revision) return
      moduleRetry = undefined
      const lookup = lookupPreviewModules(result)
      const [imports, styles] = await Promise.all([
        lookup.graph.restore(runtime, abort.signal),
        restorePreviewStyles(css, remoteStyles(result)),
      ])
      if (current !== revision) return
      compiledRevision = current
      frameReady = false
      const statusKey = crypto.getRandomValues(new Uint32Array(4)).join('-')
      frame.value = {
        statusKey,
        document: previewDocument(
          project.framework,
          imports,
          { ...result, css: styles.css },
          location.origin,
          statusKey,
          lookup.graph.paths,
          styles.restored || localStyles.length > 0,
        ),
        revision: current,
        output: result,
        workspaceVersion: version,
      }
      runtimeProblem.value = undefined
    } catch (cause) {
      if (current === revision) {
        buildProblems.value = compilationProblems(cause, project.files)
        runtimeProblem.value = undefined
        if (__PLAYGROUND_WATCH__ && fetchingModules) {
          // Retry once on the next poll, then back off while the same build is unavailable.
          const delay = moduleRetry?.nextDelay ?? 0
          moduleRetry = { after: performance.now() + delay, nextDelay: delay ? Math.min(delay * 2, 30_000) : 2_000 }
        }
        failPreview(fetchingModules ? undefined : workspaceVersion)
      }
    }
  }

  function failPreview(version: WorkspaceVersion | undefined) {
    failedWorkspaceVersion = version
    validation.value = 'failed'
    frameReady = false
    frame.value = undefined
  }

  function updatePreviewValidation() {
    if (compiledRevision !== revision) return
    if (runtimeProblem.value) {
      failPreview(frame.value?.workspaceVersion)
    } else if (frameReady) {
      validation.value = 'ready'
      autosave()
    }
  }

  function receivePreviewStatus(event: MessageEvent) {
    if (event.origin !== 'null' || event.source !== previewFrame.value?.contentWindow) return
    const data = event.data
    const active = frame.value
    if (!active || data?.key !== active.statusKey) return
    if (data.type === previewReadyType) {
      frameReady = true
      updatePreviewValidation()
      discoverPreviewModules()
      if (frame.value?.output.stylesheets.length) {
        void discoverPreviewStyles(remoteStyles(frame.value.output), abort.signal)
      }
      return
    }
    if (data?.type !== previewErrorType || typeof data.text !== 'string' || !data.text.trim()) return
    discoverPreviewModules()
    const text = data.text.slice(0, 10000)
    const files = draft.value?.files
    const file = data.dependency === true && files && Object.hasOwn(files, importMapFile) ? importMapFile : undefined
    const previous = runtimeProblem.value
    if (previous && previous.text === text && previous.file === file) return

    runtimeProblem.value = file ? { kind: '运行错误', text, file, line: 1, column: 0 } : { kind: '运行错误', text }
    if (checkpoint?.statusKey === active.statusKey && location.hash === activeHash) {
      history.replaceState(history.state, '', checkpoint.url)
      activeHash = location.hash
      saved.value = checkpoint.project
      checkpoint = undefined
      notifyPlaygroundHost(location.href)
    }
    updatePreviewValidation()
  }

  async function openProject() {
    const hash = location.hash
    if (hash === activeHash) return
    activeHash = hash
    checkpoint = undefined
    watchedPaths.value = ''
    moduleRetry = undefined
    previewModuleLookup?.abort.abort()
    previewModuleLookup = undefined
    abort.abort()
    abort = new AbortController()
    const current = ++revision
    clearTimeout(timer)
    clearTimeout(saveTimer)
    saveTimer = undefined
    validation.value = 'pending'
    frameReady = false
    frame.value = undefined
    error.value = ''
    buildProblems.value = []
    runtimeProblem.value = undefined
    saved.value = undefined
    draft.value = undefined
    onOpenProject()
    loading.value = true
    try {
      const legacy = hash && !hash.startsWith(projectHashPrefix)
      const project = legacy
        ? await (await import('./legacy-vue-link.mjs')).readLegacyVueLink(hash)
        : await readProjectSnapshot(hash || starterLinks.vue)
      if (current !== revision) return
      if (hash && !legacy) saved.value = project
      const next = reactive({
        ...project,
        files: { ...project.files },
        file: project.openFile ?? project.entry,
      })
      draft.value = next
      void compile(current, next)
    } catch (cause) {
      if (current === revision) error.value = cause instanceof Error ? cause.message : '无法打开项目。'
    } finally {
      if (current === revision) loading.value = false
    }
  }

  function scheduleCompile(edited: Draft) {
    abort.abort()
    abort = new AbortController()
    const current = ++revision
    validation.value = 'pending'
    clearTimeout(timer)
    timer = setTimeout(() => void compile(current, edited), 160)
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      saveTimer = undefined
      autosave()
    }, 750)
  }

  function autosave() {
    if (saveTimer === undefined && validation.value === 'ready' && dirty.value && draft.value) {
      void persistProject(draft.value, revision)
    }
  }

  function canPersist(edited: Draft, current: number) {
    return (
      edited === draft.value && current === revision && activeHash === location.hash && validation.value === 'ready'
    )
  }

  async function persistProject(edited: Draft, current: number) {
    if (!canPersist(edited, current)) return
    if (!dirty.value) return location.href
    const { framework, entry, componentExport, stylesheet, title, openFile, files } = edited
    const project: PlaygroundProject = {
      framework,
      entry,
      files: { ...files },
      ...(componentExport === undefined ? {} : { componentExport }),
      ...(stylesheet === undefined ? {} : { stylesheet }),
      ...(title === undefined ? {} : { title }),
      ...(openFile && Object.hasOwn(files, openFile) ? { openFile } : {}),
    }
    const url = new URL(location.href)
    url.search = ''
    try {
      const link = await makeProjectLink(url, project)
      const active = frame.value
      if (!active || !canPersist(edited, current)) return
      if (checkpoint?.statusKey !== active.statusKey) {
        checkpoint = { statusKey: active.statusKey, url: location.href, project: saved.value }
      }
      history.replaceState(history.state, '', link)
      activeHash = location.hash
      saved.value = project
      notifyPlaygroundHost(link)
      return link
    } catch (cause) {
      if (edited === draft.value && current === revision) {
        saveError.value = cause instanceof Error ? cause.message : '无法保存项目。'
      }
    }
  }

  async function saveCurrent() {
    const edited = draft.value
    if (!edited) return
    while (edited === draft.value && validation.value === 'ready') {
      clearTimeout(saveTimer)
      saveTimer = undefined
      const current = revision
      const link = await persistProject(edited, current)
      if (current !== revision) continue
      if (link) return { link, isCurrent: () => canPersist(edited, current) }
      return
    }
  }

  if (__PLAYGROUND_WATCH__) {
    function observeWorkspace(version: WorkspaceVersion) {
      const previous = workspaceVersion
      workspaceVersion = version
      if (previous !== version) moduleRetry = undefined
      if (!draft.value) return
      if (validation.value === 'pending') {
        // Once loading has started, even the first known version can supersede an unversioned attempt.
        if (moduleRevision === revision && previous !== version) scheduleCompile(draft.value)
        return
      }
      const current = validation.value === 'ready' ? frame.value?.workspaceVersion : failedWorkspaceVersion
      if (current !== version && (!moduleRetry || performance.now() >= moduleRetry.after)) scheduleCompile(draft.value)
    }

    watch(
      watchedPaths,
      (paths, _, cleanup) => {
        workspaceVersion = undefined
        moduleRetry = undefined
        if (paths) cleanup(watchWorkspaceAssets(paths.split('\n'), observeWorkspace))
      },
      // Invalidate the old snapshot before compile starts loading a different set of assets.
      { flush: 'sync' },
    )
  }

  onMounted(() => {
    window.addEventListener('popstate', openProject)
    window.addEventListener('hashchange', openProject)
    window.addEventListener('message', receivePreviewStatus)
    void openProject()
  })

  onUnmounted(() => {
    window.removeEventListener('popstate', openProject)
    window.removeEventListener('hashchange', openProject)
    window.removeEventListener('message', receivePreviewStatus)
    previewModuleLookup?.abort.abort()
    abort.abort()
    clearTimeout(timer)
    clearTimeout(saveTimer)
    revision++
  })

  return { draft, frame, previewFrame, problems, error, loading, validation, saveError, scheduleCompile, saveCurrent }
}

function notifyPlaygroundHost(link: string) {
  if (window.parent === window || !URL.canParse(document.referrer)) return
  const host = new URL(document.referrer)
  if (host.origin !== 'https://playground.opentiny.design' && !['localhost', '127.0.0.1'].includes(host.hostname))
    return
  window.parent.postMessage({ type: 'playground-hash-change', url: link, hash: location.hash }, host.origin)
}
