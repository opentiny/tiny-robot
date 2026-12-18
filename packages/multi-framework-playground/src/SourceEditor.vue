<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import type { Framework } from './project-link.mjs'
import { basicSetup } from 'codemirror'
import { indentLess, insertTab } from '@codemirror/commands'
import { syntaxHighlighting } from '@codemirror/language'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { editorHighlight, editorLanguage } from './editor-languages'

const props = defineProps<{ file: string; source: string; framework: Framework }>()
const emit = defineEmits<{ edit: [file: string, source: string] }>()
const host = shallowRef<HTMLElement>()
const states = new Map<string, { state: EditorState; top: number; left: number }>()
let active = ''
let view: EditorView | undefined

function editorState() {
  return EditorState.create({
    doc: props.source,
    extensions: [
      basicSetup,
      keymap.of([{ key: 'Tab', run: insertTab, shift: indentLess }]),
      EditorState.tabSize.of(2),
      editorLanguage(props.file, props.framework),
      syntaxHighlighting(editorHighlight),
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({
        'aria-label': '源码',
        'aria-description': '先按 Escape，再按 Tab 可以移出编辑器。',
        spellcheck: 'false',
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) emit('edit', active, update.state.doc.toString())
      }),
    ],
  })
}

function showFile() {
  if (!view) return
  if (active === props.file && view.state.doc.toString() === props.source) return

  if (active !== props.file) {
    states.set(active, { state: view.state, top: view.scrollDOM.scrollTop, left: view.scrollDOM.scrollLeft })
  }
  active = props.file
  const saved = states.get(active)
  const reuse = saved?.state.doc.toString() === props.source ? saved : undefined
  view.setState(reuse?.state ?? editorState())
  view.scrollDOM.scrollTop = reuse?.top ?? 0
  view.scrollDOM.scrollLeft = reuse?.left ?? 0
}

function reveal(line: number, column: number) {
  if (!view) return
  const row = view.state.doc.line(Math.min(Math.max(1, line), view.state.doc.lines))
  const anchor = Math.min(row.from + Math.max(0, column), row.to)
  view.dispatch({ selection: { anchor }, effects: EditorView.scrollIntoView(anchor, { y: 'center' }) })
  view.focus()
}

onMounted(() => {
  active = props.file
  view = new EditorView({ state: editorState(), parent: host.value })
})

watch(() => [props.file, props.source], showFile)
onBeforeUnmount(() => view?.destroy())
defineExpose({ reveal })
</script>

<template>
  <div ref="host" class="source-editor" />
</template>

<style scoped>
.source-editor {
  flex: 1;
  min-width: 0;
  min-height: 0;
  background: var(--surface);
}
.source-editor :deep(.cm-editor) {
  height: 100%;
  color: var(--ink);
  font-size: 13px;
}
.source-editor :deep(.cm-editor.cm-focused) {
  outline: none;
}
.source-editor :deep(.cm-scroller) {
  overflow: auto;
  line-height: 1.65;
  font-family: ui-monospace, 'SFMono-Regular', Consolas, monospace;
}
.source-editor :deep(.cm-content) {
  padding-block: 10px;
}
.source-editor :deep(.cm-gutters) {
  border-inline-end: 1px solid var(--line);
  background: var(--canvas);
  color: var(--muted);
}
.source-editor :deep(.cm-activeLine),
.source-editor :deep(.cm-activeLineGutter) {
  background: var(--canvas);
}
.source-editor :deep(.cm-selectionBackground),
.source-editor :deep(.cm-focused .cm-selectionBackground) {
  background: var(--selection);
}
.source-editor :deep(.cm-cursor) {
  border-inline-start-color: var(--ink);
}
.source-editor :deep(.cm-panels) {
  background: var(--canvas);
  color: var(--ink);
}
@media (pointer: coarse) {
  .source-editor :deep(.cm-editor) {
    font-size: 16px;
  }
}
</style>
