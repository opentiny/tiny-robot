<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef } from 'vue'

const props = defineProps<{ initialPath?: string; validate: (path: string) => string | undefined }>()
const emit = defineEmits<{ confirm: [path: string, restoreFocus: boolean]; cancel: [] }>()
const form = shallowRef<HTMLFormElement>()
const input = shallowRef<HTMLInputElement>()
const path = shallowRef(props.initialPath ?? '')
const error = shallowRef('')

function confirm(restoreFocus: boolean) {
  const value = path.value.trim()
  error.value = props.validate(value) ?? ''
  if (!error.value) emit('confirm', value, restoreFocus)
}

function confirmOnOutsideClick(event: MouseEvent) {
  if (event.target instanceof Node && !form.value?.contains(event.target)) confirm(false)
}

function confirmOnFrameFocus() {
  window.setTimeout(() => {
    if (form.value?.isConnected && document.activeElement instanceof HTMLIFrameElement) confirm(false)
  }, 0)
}

function handleEscape(event: KeyboardEvent) {
  if (event.isComposing) return
  event.preventDefault()
  event.stopPropagation()
  emit('cancel')
}

onMounted(() => {
  document.addEventListener('click', confirmOnOutsideClick, true)
  window.addEventListener('blur', confirmOnFrameFocus)
  input.value?.focus()
  if (props.initialPath !== undefined) input.value?.select()
})
onBeforeUnmount(() => {
  document.removeEventListener('click', confirmOnOutsideClick, true)
  window.removeEventListener('blur', confirmOnFrameFocus)
})
</script>

<template>
  <form ref="form" class="file-path-input" :class="{ 'invalid-path': error }" @submit.prevent="confirm(true)">
    <input
      ref="input"
      v-model="path"
      aria-label="文件路径"
      :aria-invalid="!!error"
      :aria-describedby="error ? 'file-path-error' : undefined"
      autocomplete="off"
      autocapitalize="off"
      enterkeyhint="done"
      spellcheck="false"
      placeholder="文件名"
      @input="error = ''"
      @keydown.esc="handleEscape"
    />
    <p v-if="error" id="file-path-error" role="alert">{{ error }}</p>
  </form>
</template>

<style scoped>
.file-path-input {
  position: relative;
  display: flex;
  width: min(156px, 42vw);
  min-width: 0;
  align-items: center;
  padding-inline: 10px;
  background: var(--pg-tab-edit-bg);
  box-shadow: inset 0 -2px var(--pg-tab-selected-indicator);
}
.file-path-input.invalid-path {
  box-shadow: inset 0 -2px var(--pg-field-invalid-border);
}
.file-path-input input {
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--pg-field-text);
  font: inherit;
  font-size: 12px;
}
.file-path-input p {
  position: absolute;
  z-index: 2;
  inset-block-start: calc(100% + 4px);
  inset-inline: 0;
  padding: 6px 8px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface);
  box-shadow: 0 6px 16px rgb(0 0 0 / 12%);
  color: var(--error);
  font-size: 12px;
}
@media (pointer: coarse) {
  .file-path-input input {
    font-size: 16px;
  }
}
</style>
