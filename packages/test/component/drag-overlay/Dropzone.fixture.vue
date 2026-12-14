<script setup lang="ts">
import { computed, ref } from 'vue'
import { vDropzone } from '../../../components/src/drag-overlay/directives/vDropzone'
import type { DropzoneBinding } from '../../../components/src/drag-overlay/index.type'

const props = withDefaults(defineProps<{ initiallyDisabled?: boolean }>(), { initiallyDisabled: false })
const disabled = ref(props.initiallyDisabled)
const dragging = ref(false)
const dropped = ref<string[]>([])
const errors = ref<string[]>([])

const binding = computed<DropzoneBinding>(() => ({
  disabled: disabled.value,
  onDrop: (files) => dropped.value.push(...files.map((file) => file.name)),
  onError: (rejection) => errors.value.push(rejection.code),
  onDraggingChange: (value) => {
    dragging.value = value
  },
}))
</script>

<template>
  <main>
    <button data-testid="toggle-disabled" @click="disabled = !disabled">Toggle disabled</button>
    <output data-testid="disabled-state">{{ disabled }}</output>
    <output data-testid="dragging-state">{{ dragging }}</output>
    <output data-testid="dropped">{{ dropped.join(',') }}</output>
    <output data-testid="errors">{{ errors.join(',') }}</output>
    <div data-testid="dropzone" v-dropzone="binding" style="width: 320px; height: 160px">Drop files here</div>
  </main>
</template>
