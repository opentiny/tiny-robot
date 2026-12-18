<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import type { Framework } from './project-link.mjs'
import FilePathInput from './FilePathInput.vue'
import IconTooltip from './IconTooltip.vue'
import { importMapFile } from './import-map'
import { checkNewFile } from './project-files'

const props = defineProps<{
  files: string[]
  active: string
  entry: string
  framework: Framework
}>()
const emit = defineEmits<{
  select: [file: string]
  add: [file: string]
  rename: [from: string, to: string]
  remove: [file: string]
}>()
const row = shallowRef<HTMLElement>()
const measureTabs = shallowRef<HTMLElement>()
const measureAction = shallowRef<HTMLElement>()
const visibleFiles = shallowRef<string[]>([])
const fileList = shallowRef<HTMLElement>()
const fileListToggle = shallowRef<HTMLButtonElement>()
const showFiles = shallowRef(false)
const strip = shallowRef<HTMLElement>()
const addButton = shallowRef<HTMLButtonElement>()
const pathEdit = shallowRef<{ kind: 'add' } | { kind: 'rename'; file: string; width: number }>()
let observer: ResizeObserver | undefined

const fileTabs = computed(() => [...props.files.filter((file) => file !== importMapFile), importMapFile])
const tabs = computed(() => {
  const visible = new Set(visibleFiles.value)
  visible.add(props.active)
  visible.add(importMapFile)
  return fileTabs.value.filter((file) => visible.has(file))
})
const overflow = computed(() => {
  const visible = new Set(tabs.value)
  return props.files.filter((file) => !visible.has(file))
})
const groups = computed(() => {
  const grouped = new Map<string, string[]>()
  for (const path of overflow.value) {
    const directory = path.slice(0, Math.max(0, path.lastIndexOf('/')))
    const files = grouped.get(directory)
    if (files) files.push(path)
    else grouped.set(directory, [path])
  }
  return grouped
})

function basename(file: string) {
  return file.split('/').at(-1)
}

function activeTab() {
  return strip.value?.querySelector<HTMLButtonElement>('[aria-selected="true"]')
}

function fitTabs() {
  if (!row.value?.clientWidth || !measureTabs.value || !measureAction.value) return
  const widths = new Map(
    Array.from(
      measureTabs.value.children,
      (label, index) => [fileTabs.value[index], Math.ceil(label.getBoundingClientRect().width)] as const,
    ),
  )
  const actionWidth = measureAction.value.getBoundingClientRect().width
  const pathWidth = row.value.querySelector<HTMLElement>('.file-path-input')?.offsetWidth
  const renaming = pathEdit.value?.kind === 'rename' ? pathEdit.value : undefined
  if (renaming) widths.set(renaming.file, renaming.width)
  const addWidth = pathEdit.value?.kind === 'add' ? (pathWidth ?? actionWidth) : actionWidth
  let remaining = row.value.clientWidth - addWidth
  const totalWidth = [...widths.values()].reduce((total, width) => total + width, 0)
  if (totalWidth <= remaining) {
    visibleFiles.value = fileTabs.value
    showFiles.value = false
    return
  }

  remaining -= actionWidth
  // Keep the current file and the import map reachable when other tabs overflow.
  const fitted = new Set([props.active, importMapFile])
  if (renaming) fitted.add(renaming.file)
  for (const file of fitted) remaining -= widths.get(file) ?? 0
  for (const [file, width] of widths) {
    if (fitted.has(file) || width > remaining) continue
    fitted.add(file)
    remaining -= width
  }
  visibleFiles.value = [...fitted]
}

watch([() => fileTabs.value.join('\n'), () => props.active, pathEdit], fitTabs, { flush: 'post' })
onMounted(() => {
  if (!row.value || !measureTabs.value) return
  observer = new ResizeObserver(fitTabs)
  observer.observe(row.value)
  observer.observe(measureTabs.value)
  fitTabs()
})
onBeforeUnmount(() => observer?.disconnect())

async function selectFromList(file: string) {
  emit('select', file)
  showFiles.value = false
  await nextTick()
  activeTab()?.focus()
}

function closeList(event: FocusEvent) {
  if (fileList.value && !fileList.value.contains(event.relatedTarget as Node | null)) showFiles.value = false
}

function escapeList() {
  showFiles.value = false
  fileListToggle.value?.focus()
}

async function moveTab(event: KeyboardEvent, file: string) {
  if (event.key === 'F2') {
    startRename(file, event)
    return
  }
  const index = tabs.value.indexOf(props.active)
  const total = tabs.value.length
  const targets: Record<string, number> = {
    ArrowLeft: (index + total - 1) % total,
    ArrowRight: (index + 1) % total,
    Home: 0,
    End: total - 1,
  }
  if (!Object.hasOwn(targets, event.key)) return
  event.preventDefault()
  emit('select', tabs.value[targets[event.key]])
  await nextTick()
  activeTab()?.focus()
}

function canManageFile(file: string) {
  return file !== props.entry && file !== importMapFile && props.files.includes(file)
}

async function removeFile(file: string) {
  if (!canManageFile(file) || !window.confirm(`确定删除「${file}」吗？`)) return
  emit('remove', file)
  await nextTick()
  activeTab()?.focus()
}

function startAdd() {
  showFiles.value = false
  pathEdit.value = { kind: 'add' }
}

function startRename(file: string, event: MouseEvent | KeyboardEvent) {
  if (!canManageFile(file)) return
  const tab = (event.currentTarget as HTMLElement).parentElement
  if (!tab) return
  event.preventDefault()
  showFiles.value = false
  pathEdit.value = { kind: 'rename', file, width: tab.getBoundingClientRect().width }
}

async function cancelPathEdit() {
  const renaming = pathEdit.value?.kind === 'rename'
  pathEdit.value = undefined
  await nextTick()
  if (renaming) activeTab()?.focus()
  else addButton.value?.focus()
}

function validatePath(path: string) {
  const action = pathEdit.value
  const files = action?.kind === 'rename' ? props.files.filter((file) => file !== action.file) : props.files
  return checkNewFile(path, files, props.framework)
}

async function savePath(path: string, restoreFocus: boolean) {
  const action = pathEdit.value
  if (!action) return
  if (action.kind === 'add') emit('add', path)
  else if (path !== action.file) emit('rename', action.file, path)
  pathEdit.value = undefined
  if (restoreFocus) {
    await nextTick()
    activeTab()?.focus()
  }
}
</script>

<template>
  <!-- Lucide icons. See public/LICENSE.lucide. -->
  <div ref="row" class="editor-files workspace-toolbar">
    <div ref="strip" class="file-tabs" role="tablist" aria-label="源码文件">
      <div
        v-for="file in tabs"
        :key="file"
        class="file-tab-frame"
        :class="{
          active: active === file,
          'import-map-tab': file === importMapFile,
          'renaming-file': pathEdit?.kind === 'rename' && pathEdit.file === file,
        }"
        role="presentation"
      >
        <FilePathInput
          v-if="pathEdit?.kind === 'rename' && pathEdit.file === file"
          :id="'file-tab-' + encodeURIComponent(file)"
          :initial-path="file"
          :style="{ width: pathEdit.width + 'px' }"
          :validate="validatePath"
          @confirm="savePath"
          @cancel="cancelPathEdit"
        />
        <button
          v-else
          :id="'file-tab-' + encodeURIComponent(file)"
          :class="file === importMapFile ? 'file-action import-map-action' : 'file-tab'"
          type="button"
          role="tab"
          :title="file === importMapFile ? undefined : file"
          :aria-label="file"
          :aria-selected="active === file"
          :tabindex="active === file ? 0 : -1"
          aria-controls="source-file"
          @click="emit('select', file)"
          :aria-keyshortcuts="canManageFile(file) ? 'F2' : undefined"
          @dblclick="startRename(file, $event)"
          @keydown="moveTab($event, file)"
        >
          <template v-if="file === importMapFile">
            <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
              <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
              <path d="M14 2v4a2 2 0 0 0 2 2h4" />
              <path d="M10 12a1 1 0 0 0-1 1v1a1 1 0 0 1-1 1 1 1 0 0 1 1 1v1a1 1 0 0 0 1 1" />
              <path d="M14 18a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1 1 1 0 0 1-1-1v-1a1 1 0 0 0-1-1" />
            </svg>
            <IconTooltip text="编辑 Import Map" />
          </template>
          <span v-else class="file-tab-label">{{ basename(file) }}</span>
        </button>
        <button
          v-if="canManageFile(file) && !(pathEdit?.kind === 'rename' && pathEdit.file === file)"
          class="tab-delete"
          type="button"
          :aria-label="'删除 ' + file"
          :tabindex="active === file ? 0 : -1"
          @click="removeFile(file)"
        >
          <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
            <path d="m18 6-12 12" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>
    </div>
    <FilePathInput
      v-if="pathEdit?.kind === 'add'"
      :validate="validatePath"
      @confirm="savePath"
      @cancel="cancelPathEdit"
    />
    <button v-else ref="addButton" class="file-action" type="button" aria-label="添加文件" @click="startAdd">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
        <path d="M5 12h14" />
        <path d="M12 5v14" />
      </svg>
      <IconTooltip text="添加文件" />
    </button>
    <div v-if="overflow.length" ref="fileList" class="all-files" @focusout="closeList" @keydown.esc.stop="escapeList">
      <button
        ref="fileListToggle"
        class="file-action"
        type="button"
        aria-label="更多文件"
        :aria-expanded="showFiles"
        aria-controls="all-source-files"
        @click="showFiles = !showFiles"
      >
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
          <path d="m6 9 6 6 6-6" />
        </svg>
        <IconTooltip text="更多文件" />
      </button>
      <div v-show="showFiles" id="all-source-files" class="file-list">
        <section v-for="[directory, paths] in groups" :key="directory" class="file-group">
          <p v-if="directory">{{ directory }}/</p>
          <button v-for="path in paths" :key="path" type="button" :aria-label="path" @click="selectFromList(path)">
            {{ basename(path) }}
          </button>
        </section>
      </div>
    </div>
    <div class="file-measure" aria-hidden="true">
      <div ref="measureTabs" class="measure-tabs">
        <span v-for="file in fileTabs" :key="file" class="file-tab-frame">
          <span :class="file === importMapFile ? 'file-action' : 'file-tab'">
            {{ file === importMapFile ? '' : basename(file) }}
          </span>
          <span v-if="canManageFile(file)" class="tab-delete"></span>
        </span>
      </div>
      <span ref="measureAction" class="file-action"></span>
    </div>
  </div>
</template>

<style scoped>
.editor-files {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: stretch;
  min-width: 0;
  padding-inline-end: var(--workspace-toolbar-control-size);
  background: var(--canvas);
}
.file-tabs,
.measure-tabs {
  display: flex;
  min-width: 0;
}
.file-tabs {
  flex: 0 1 auto;
}
.measure-tabs {
  width: max-content;
}
.file-measure {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
  visibility: hidden;
  pointer-events: none;
}
.file-tab,
.file-action {
  flex: none;
  padding: 6px 10px;
  border: 0;
  background: none;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.file-tab {
  min-width: 48px;
  max-width: 176px;
  overflow: hidden;
  text-align: start;
  color: var(--muted);
  font-family: ui-monospace, 'SFMono-Regular', Consolas, monospace;
  font-weight: 600;
  touch-action: manipulation;
}
.file-tab-frame {
  position: relative;
  display: flex;
  flex: none;
  min-width: 0;
}
.file-tab-frame:is(.active, .renaming-file):not(.import-map-tab) {
  flex-shrink: 1;
}
.import-map-tab {
  position: absolute;
  inset-block: 0;
  inset-inline-end: 0;
}
.file-tab-frame .file-tab {
  flex: 1 1 auto;
  min-width: 0;
}
.file-tab-label {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
}
.file-tab-frame.active {
  box-shadow: inset 0 -2px var(--pg-tab-selected-indicator);
  background: var(--pg-tab-selected-bg);
}
:is(.file-tab, .import-map-action)[aria-selected='true'] {
  color: var(--pg-tab-selected-text);
}
.file-tab:focus-visible,
.file-action:focus-visible,
.tab-delete:focus-visible {
  outline-offset: -3px;
}
.tab-delete {
  display: grid;
  flex: none;
  inline-size: 24px;
  block-size: 24px;
  margin-block: auto;
  margin-inline-end: 4px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
}
.tab-delete:hover {
  color: var(--pg-tab-text);
  background: var(--pg-toolbar-button-hover-bg);
}
.file-action {
  position: relative;
  display: grid;
  align-self: center;
  inline-size: var(--workspace-toolbar-control-size);
  block-size: var(--workspace-toolbar-control-size);
  place-items: center;
  padding: 0;
  color: var(--pg-toolbar-button-text);
  isolation: isolate;
}
.file-action::before {
  position: absolute;
  z-index: -1;
  inset: 3px;
  border-radius: 6px;
  content: '';
}
.file-action:is(:hover, [aria-expanded='true'])::before {
  background: var(--pg-toolbar-button-hover-bg);
}
:is(.file-action, .tab-delete) svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.tab-delete svg {
  width: 12px;
  height: 12px;
}
.all-files {
  position: relative;
  flex: none;
}
.file-list {
  position: absolute;
  z-index: 2;
  inset-block-start: calc(100% + 4px);
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface);
  box-shadow: 0 6px 16px rgb(0 0 0 / 12%);
}
.file-list {
  inset-inline-end: 0;
  width: min(220px, 70vw);
  max-height: min(52dvh, 380px);
  padding: 6px;
}
.file-group p {
  padding: 4px 8px 2px;
  font-size: 12px;
  color: var(--muted);
}
.file-group button {
  display: block;
  width: 100%;
  border: 0;
  border-radius: 5px;
  padding: 6px 8px;
  background: none;
  color: var(--pg-option-text);
  font: inherit;
  text-align: start;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.file-group button:hover {
  background: var(--pg-option-hover-bg);
  color: var(--pg-option-hover-text);
}
</style>
