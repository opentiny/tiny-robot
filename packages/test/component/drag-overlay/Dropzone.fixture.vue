<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { TrDragOverlay, vDropzone, type DropzoneBinding } from '@opentiny/tiny-robot'

const props = withDefaults(defineProps<{ disabled?: boolean; revised?: boolean; bound?: boolean }>(), { bound: true })
const zone = shallowRef<HTMLElement | null>(null)
const dragging = shallowRef(false)
const dragTarget = shallowRef<HTMLElement | null>(null)
const calls = ref<unknown[][]>([])

const describeFiles = (files: File[]) => files.map(({ name, size, type }) => ({ name, size, type }))

const binding = computed<DropzoneBinding>(() => {
  const source = props.revised ? 'updated' : 'initial'
  return {
    disabled: props.disabled,
    accept: props.revised ? '.csv' : '.txt',
    maxSize: props.revised ? 2 : 8,
    maxFiles: props.revised ? 2 : 3,
    onDrop: (files) => calls.value.push([source, 'drop', describeFiles(files)]),
    onError: ({ files, code, message }) =>
      calls.value.push([source, 'error', { files: describeFiles(files), code, message }]),
    onDraggingChange: (value, target) => {
      calls.value.push([source, 'dragging', value, target === null ? null : target === zone.value ? 'zone' : 'other'])
      dragging.value = value
      dragTarget.value = target
    },
  }
})
</script>

<template>
  <main>
    <div v-if="bound" ref="zone" v-dropzone="binding" data-testid="zone">
      <span data-testid="child">Drop files here</span>
    </div>
    <TrDragOverlay :is-dragging="dragging" :drag-target="dragTarget" data-testid="overlay" />
    <output data-testid="calls">{{ JSON.stringify(calls) }}</output>
  </main>
</template>
