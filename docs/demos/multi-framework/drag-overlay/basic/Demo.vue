<script setup lang="ts">
import { shallowRef } from 'vue'
import { TrDragOverlay, vDropzone, type DropzoneBinding } from '@opentiny/tiny-robot'
import '@opentiny/tiny-robot-styles'

const target = shallowRef<HTMLElement | null>(null)
const accepted = shallowRef('')
const rejected = shallowRef('')
const binding: DropzoneBinding = {
  accept: '.txt',
  onDrop: (files) => (accepted.value = files.map((file) => file.name).join('、')),
  onError: ({ message }) => (rejected.value = message),
  onDraggingChange(dragging, element) {
    target.value = element
    if (dragging) {
      accepted.value = ''
      rejected.value = ''
    }
  },
}
</script>

<template>
  <div v-dropzone="binding" class="file-drop-target">将 .txt 文件拖到此处</div>
  <tr-drag-overlay :is-dragging="target !== null" :drag-target="target" overlay-title="松开以接收文件" />
  <div role="status">
    <div v-if="accepted">已接收 {{ accepted }}</div>
    <div v-if="rejected">{{ rejected }}</div>
  </div>
</template>

<style scoped>
/* @example-styles */
</style>
