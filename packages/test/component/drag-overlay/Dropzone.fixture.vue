<script setup lang="ts">
import { computed, reactive, ref, shallowRef } from 'vue'
import { TrDragOverlay, vDropzone, type DropzoneBinding } from '@opentiny/tiny-robot'

const props = withDefaults(
  defineProps<{
    disabled?: boolean
    revised?: boolean
    bound?: boolean
    reactiveOptions?: boolean
    maxSize?: number
    maxFiles?: number
    multiple?: boolean
    accept?: string
    verifyFiles?: boolean
  }>(),
  { bound: true },
)
const zone = shallowRef<HTMLElement | null>(null)
const dragging = shallowRef(false)
const dragTarget = shallowRef<HTMLElement | null>(null)
const calls = ref<unknown[][]>([])
const directBinding = reactive<DropzoneBinding>({
  accept: '.txt',
  onDrop: (files) => calls.value.push(['direct', 'drop', describeFiles(files)]),
  onError: ({ files, code }) => calls.value.push(['direct', 'error', describeFiles(files), code]),
  onDraggingChange: (value, target) => {
    calls.value.push(['direct', 'dragging', value, target === null ? null : 'zone'])
    dragging.value = value
    dragTarget.value = target
  },
})
const replacementBinding = reactive<DropzoneBinding>({
  accept: '.csv',
  onDrop: (files) => calls.value.push(['replacement', 'drop', describeFiles(files)]),
  onError: ({ files, code }) => calls.value.push(['replacement', 'error', describeFiles(files), code]),
  onDraggingChange: (value, target) => {
    calls.value.push(['replacement', 'dragging', value, target === null ? null : 'zone'])
    dragging.value = value
    dragTarget.value = target
  },
})
const activeDirectBinding = shallowRef(directBinding)

const describeFiles = (files: File[], includeNativeFile = false) =>
  files.map((file) => ({
    name: file.name,
    size: file.size,
    type: file.type,
    ...(includeNativeFile ? { nativeFile: file instanceof File } : {}),
  }))

const binding = computed<DropzoneBinding>(() => {
  const source = props.revised ? 'updated' : 'initial'
  return {
    disabled: props.disabled,
    accept: props.revised ? '.csv' : (props.accept ?? '.txt'),
    maxSize: props.revised ? 2 : (props.maxSize ?? 8),
    maxFiles: props.revised ? 2 : (props.maxFiles ?? 3),
    multiple: props.multiple,
    onDrop: async (files) => {
      if (props.verifyFiles) {
        const details = await Promise.all(
          files.map(async (file) => ({ ...describeFiles([file], true)[0], text: await file.text() })),
        )
        calls.value.push([source, 'drop', details])
        return
      }
      calls.value.push([source, 'drop', describeFiles(files)])
    },
    onError: ({ files, code, message }) =>
      calls.value.push([source, 'error', { files: describeFiles(files, props.verifyFiles), code, message }]),
    onDraggingChange: (value, target) => {
      calls.value.push([source, 'dragging', value, target === null ? null : target === zone.value ? 'zone' : 'other'])
      dragging.value = value
      dragTarget.value = target
    },
  }
})

function toggleDirectBinding() {
  directBinding.disabled = !directBinding.disabled
}
</script>

<template>
  <main>
    <div v-if="bound && reactiveOptions" ref="zone" v-dropzone="activeDirectBinding" data-testid="zone">
      <span data-testid="child">Drop files here</span>
    </div>
    <div v-else-if="bound" ref="zone" v-dropzone="binding" data-testid="zone">
      <span data-testid="child">Drop files here</span>
    </div>
    <button v-if="reactiveOptions" data-testid="toggle-reactive-binding" @click="toggleDirectBinding">
      Toggle dropzone
    </button>
    <button v-if="reactiveOptions" type="button" @click="activeDirectBinding = replacementBinding">
      Replace reactive binding
    </button>
    <button v-if="reactiveOptions" type="button" @click="replacementBinding.disabled = !replacementBinding.disabled">
      Toggle replacement binding
    </button>
    <TrDragOverlay :is-dragging="dragging" :drag-target="dragTarget" data-testid="overlay" />
    <output data-testid="calls">{{ JSON.stringify(calls) }}</output>
  </main>
</template>
