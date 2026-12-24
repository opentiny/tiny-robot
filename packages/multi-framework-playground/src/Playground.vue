<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, shallowRef, watch, watchEffect } from 'vue'
import angularLogo from './brand/angular.png'
import reactLogo from './brand/react.svg'
import tinyRobotLogo from './brand/tinyrobot.svg'
import vueLogo from './brand/vue.svg'
import EditorFiles from './EditorFiles.vue'
import FrameworkLinks from './FrameworkLinks.vue'
import { emptyImportMapSource, importMapFile, readImportMapEntries } from './import-map'
import PlaygroundActions from './PlaygroundActions.vue'
import PreviewProblems from './PreviewProblems.vue'
import type { Problem } from './problems'
import { checkNewFile } from './project-files'
import { bundledRuntimeLabel, changeRuntime, currentRuntime, loadRuntimeVersions } from './runtime-versions'
import { isBundledModule } from './runtime-presets'
import StatusToast from './StatusToast.vue'
import {
  changeTinyRobotVersion,
  localTinyRobot,
  workspaceAvailable,
  currentTinyRobotVersion,
  loadTinyRobotLatestVersion,
  loadTinyRobotVersions,
} from './tinyrobot-versions'
import { useProjectPreview, type Draft } from './useProjectPreview'
import VersionPicker from './VersionPicker.vue'
import WorkspaceSplit from './WorkspaceSplit.vue'

const SourceEditor = defineAsyncComponent(() => import('./SourceEditor.vue'))
const frameworks = {
  vue: { name: 'Vue', logo: vueLogo },
  react: { name: 'React', logo: reactLogo },
  angular: { name: 'Angular', logo: angularLogo },
} as const
const {
  draft,
  frame,
  previewFrame,
  problems,
  error,
  loading,
  validation,
  saveError: shareError,
  scheduleCompile: compileDraft,
  saveCurrent,
} = useProjectPreview(clearShareFeedback)
const filePaths = computed(() => Object.keys(draft.value?.files ?? {}))
const framework = computed(() => draft.value && frameworks[draft.value.framework])
const frameworkName = computed(() => framework.value?.name)
const heading = computed(() => 'TinyRobot Playground' + (frameworkName.value ? ' · ' + frameworkName.value : ''))
const tinyRobotLatestVersion = shallowRef<string>()
const latestTinyRobotVersion = computed(() => ({
  id: 'latest',
  label: tinyRobotLatestVersion.value ? 'latest (' + tinyRobotLatestVersion.value + ')' : 'latest',
}))
const tinyRobotChoices = computed(() =>
  workspaceAvailable ? [localTinyRobot, latestTinyRobotVersion.value] : [latestTinyRobotVersion.value],
)
const versionPicker = computed(() => {
  const project = draft.value
  if (!project) return
  try {
    const imports = readImportMapEntries(project.files[importMapFile])
    const adapter = imports['@opentiny/tiny-robot-' + project.framework]
    return {
      imports,
      current: currentRuntime(project.framework, imports, location.href),
      tinyRobot:
        project.framework === 'vue'
          ? currentTinyRobotVersion(imports, latestTinyRobotVersion.value)
          : isBundledModule(adapter)
            ? localTinyRobot
            : undefined,
    }
  } catch {
    return { current: { id: 'invalid', label: '修复 import map' } }
  }
})
watchEffect(() => {
  document.title = heading.value
})
watch(
  () => versionPicker.value?.tinyRobot?.id === 'latest',
  (usesLatest) => {
    if (usesLatest) void refreshTinyRobotLatestVersion()
  },
  { immediate: true },
)

const sourceEditor = shallowRef<InstanceType<typeof SourceEditor>>()
const workspace = shallowRef<InstanceType<typeof WorkspaceSplit>>()
const statusToast = shallowRef<InstanceType<typeof StatusToast>>()
const manualLink = shallowRef('')
const shareInput = shallowRef<HTMLInputElement>()
const sharing = shallowRef(false)

function selectFile(file: string) {
  const edited = draft.value
  if (!edited || (file !== importMapFile && !Object.hasOwn(edited.files, file))) return false
  edited.file = file
  return true
}

function edit(file: string, source: string) {
  const edited = draft.value
  if (!edited || edited.file !== file) return
  edited.files[file] = source
  scheduleCompile(edited)
}

function selectVersion(id: string) {
  const edited = draft.value
  const imports = versionPicker.value?.imports
  if (!edited || !imports) return
  const source = changeRuntime(edited.framework, imports, id, location.href)
  if (!source) return
  edited.files[importMapFile] = source
  scheduleCompile(edited)
}

async function refreshTinyRobotLatestVersion() {
  try {
    tinyRobotLatestVersion.value = await loadTinyRobotLatestVersion()
  } catch {
    // The latest tag is still selectable when its version metadata is unavailable.
  }
}

function loadTinyRobotVersionOptions() {
  void refreshTinyRobotLatestVersion()
  return loadTinyRobotVersions()
}

function selectTinyRobotVersion(id: string) {
  const edited = draft.value
  const imports = versionPicker.value?.imports
  if (!edited || !imports) return
  const files = changeTinyRobotVersion(imports, edited.files, id)
  if (!files) return
  edited.files = files
  scheduleCompile(edited)
}

function addFile(file: string) {
  const edited = draft.value
  if (!edited || Object.hasOwn(edited.files, file)) return
  if (file === importMapFile) {
    selectFile(file)
    return
  }
  edited.files[file] = ''
  edited.file = file
  scheduleCompile(edited)
}

function renameFile(from: string, to: string) {
  const edited = draft.value
  if (!edited || from === edited.entry || from === importMapFile || !Object.hasOwn(edited.files, from) || from === to)
    return
  const otherFiles = Object.keys(edited.files).filter((file) => file !== from)
  if (checkNewFile(to, otherFiles, edited.framework)) return

  edited.files = Object.fromEntries(
    Object.entries(edited.files).map(([file, source]) => [file === from ? to : file, source]),
  )
  if (edited.stylesheet === from) {
    if (to.endsWith('.css')) edited.stylesheet = to
    else delete edited.stylesheet
  }
  if (edited.file === from) edited.file = to
  scheduleCompile(edited)
}

function removeFile(file: string) {
  const edited = draft.value
  if (!edited || file === edited.entry || file === importMapFile || !Object.hasOwn(edited.files, file)) return
  delete edited.files[file]
  if (edited.stylesheet === file) delete edited.stylesheet
  if (edited.file === file) edited.file = edited.entry
  scheduleCompile(edited)
}

async function locateProblem(problem: Problem) {
  if (!problem.file || !problem.line || !selectFile(problem.file)) return
  workspace.value?.showSource()
  await nextTick()
  if (draft.value?.file === problem.file) sourceEditor.value?.reveal(problem.line, problem.column ?? 0)
}

function scheduleCompile(edited: Draft) {
  clearShareFeedback()
  compileDraft(edited)
}

function clearShareFeedback() {
  statusToast.value?.dismiss()
  shareError.value = ''
  manualLink.value = ''
}

async function share() {
  if (!draft.value || sharing.value) return
  clearShareFeedback()
  if (validation.value === 'failed') {
    shareError.value = '请修复预览问题后再分享。'
    return
  }
  sharing.value = true
  try {
    const saved = await saveCurrent()
    if (!saved?.isCurrent()) return
    try {
      await navigator.clipboard.writeText(saved.link)
      if (saved.isCurrent()) statusToast.value?.show('链接已复制')
    } catch {
      if (!saved.isCurrent()) return
      manualLink.value = saved.link
      await nextTick()
      shareInput.value?.focus()
      shareInput.value?.select()
    }
  } finally {
    sharing.value = false
  }
}
</script>

<template>
  <div class="playground">
    <main class="main">
      <header class="context">
        <div class="context-row">
          <div class="context-title">
            <h1 :aria-label="heading">
              <span class="context-brand">
                <img :src="tinyRobotLogo" alt="" width="24" height="24" />
                <span>TinyRobot Playground</span>
              </span>
            </h1>
            <FrameworkLinks :current="draft?.framework" :frameworks="frameworks" />
          </div>
          <PlaygroundActions v-if="draft" :sharing="sharing || validation === 'pending'" @share="share">
            <VersionPicker
              v-if="versionPicker && frameworkName"
              :key="draft.framework"
              :choices="[{ id: 'bundled', label: bundledRuntimeLabel(draft.framework) }]"
              :load-versions="() => loadRuntimeVersions(draft!.framework)"
              :label="frameworkName"
              :current="versionPicker.current"
              :disabled="!versionPicker.imports"
              @select="selectVersion"
            />
            <VersionPicker
              v-if="versionPicker?.tinyRobot"
              :key="'tinyrobot-' + draft.framework"
              label="TinyRobot"
              :choices="draft.framework === 'vue' ? tinyRobotChoices : [localTinyRobot]"
              :load-versions="loadTinyRobotVersionOptions"
              :current="versionPicker.tinyRobot"
              :disabled="draft.framework !== 'vue'"
              @select="selectTinyRobotVersion"
            />
          </PlaygroundActions>
        </div>
        <p v-if="shareError" class="share-feedback" role="alert">{{ shareError }}</p>
        <label v-if="manualLink" class="share-feedback">
          手动复制分享链接
          <input ref="shareInput" readonly :value="manualLink" />
        </label>
      </header>
      <p v-if="loading" class="notice" role="status">正在加载项目…</p>
      <p v-else-if="!draft && error" class="notice" role="alert">{{ error }}</p>
      <WorkspaceSplit v-show="draft" ref="workspace">
        <template #source>
          <section v-if="draft" id="playground-editor" class="editor" aria-label="源码">
            <EditorFiles
              :files="filePaths"
              :active="draft.file"
              :entry="draft.entry"
              :framework="draft.framework"
              @select="selectFile"
              @add="addFile"
              @rename="renameFile"
              @remove="removeFile"
            />
            <div
              id="source-file"
              class="editor-body"
              role="tabpanel"
              :aria-labelledby="'file-tab-' + encodeURIComponent(draft.file)"
            >
              <SourceEditor
                ref="sourceEditor"
                :file="draft.file"
                :source="draft.files[draft.file] ?? emptyImportMapSource"
                :framework="draft.framework"
                @edit="edit"
              />
            </div>
          </section>
        </template>
        <template #preview>
          <section v-if="draft" class="preview" aria-labelledby="playground-preview">
            <header class="preview-toolbar workspace-toolbar">
              <h2 id="playground-preview">实时预览</h2>
            </header>
            <div class="preview-canvas">
              <iframe
                v-if="frame"
                :key="frame.revision"
                ref="previewFrame"
                title="Playground 预览"
                sandbox="allow-scripts"
                :srcdoc="frame.document"
              />
              <p v-else-if="validation === 'pending'" class="notice" role="status">正在编译…</p>
            </div>
            <PreviewProblems :problems="problems" :files="filePaths" @locate="locateProblem" />
          </section>
        </template>
      </WorkspaceSplit>
    </main>
  </div>
  <StatusToast ref="statusToast" />
</template>
