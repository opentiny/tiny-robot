<script setup lang="ts">
import { shallowRef } from 'vue'
import { TrDragOverlay, vDropzone, type DropzoneBinding } from '@opentiny/tiny-robot'

defineProps<{ label: string }>()
const mountedTarget = shallowRef(true)
const alternate = shallowRef<HTMLElement | null>(null)
const target = shallowRef<HTMLElement | null>(null)
const dragging = shallowRef(false)
const calls = shallowRef<boolean[]>([])
const binding: DropzoneBinding = {
  onDraggingChange(value, element) {
    calls.value = [...calls.value, value]
    dragging.value = value
    target.value = element
  },
  onDrop() {},
  onError() {},
}

function removeAlternate() {
  mountedTarget.value = false
  target.value = null
}
</script>

<template>
  <section :aria-label="label">
    <button type="button" @click="target = alternate">Switch overlay target</button>
    <button type="button" @click="removeAlternate">Remove alternate target</button>
    <div style="width: 380px; height: 230px; overflow: auto" data-testid="scroll-host">
      <div style="height: 540px; padding-top: 48px">
        <div v-dropzone="binding" style="width: 290px; height: 144px" data-testid="primary">Drop files</div>
        <div
          v-if="mountedTarget"
          ref="alternate"
          style="margin-left: 32px; width: 250px; height: 128px"
          data-testid="alternate"
        >
          Alternate target
        </div>
      </div>
    </div>
    <TrDragOverlay :is-dragging="dragging" :drag-target="target" data-testid="overlay">
      <template #overlay="{ isDragging }">
        <span>{{ isDragging ? label + ' active' : 'Inactive' }}</span>
      </template>
    </TrDragOverlay>
    <output data-testid="calls">{{ JSON.stringify(calls) }}</output>
  </section>
</template>
