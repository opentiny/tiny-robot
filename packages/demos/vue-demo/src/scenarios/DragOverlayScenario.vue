<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { TrDragOverlay, vDropzone, type DropzoneBinding } from '@opentiny/tiny-robot'

const initialDisabled = new URLSearchParams(location.search).get('disabled') === 'true'
const disabled = shallowRef(initialDisabled)
const instance = shallowRef(1)
const bound = shallowRef(true)
const alternate = shallowRef<HTMLElement | null>(null)
const showAlternate = shallowRef(true)
const target = shallowRef<HTMLElement | null>(null)
const dragging = shallowRef(false)
const calls = shallowRef<unknown[][]>([])

function record(...args: unknown[]) {
  calls.value = [...calls.value, args]
}

const binding = computed<DropzoneBinding>(() => {
  const owner = instance.value
  return {
    accept: '.txt',
    maxSize: 4,
    maxFiles: 3,
    multiple: true,
    disabled: disabled.value,
    onDraggingChange(value, element) {
      record(owner, 'dragging', value, element?.dataset.testid ?? null)
      dragging.value = value
      target.value = element
    },
    onError: ({ code, files }) =>
      record(
        owner,
        'error',
        code,
        files.map(({ name }) => name),
      ),
    onDrop: (files) =>
      record(
        owner,
        'drop',
        files.map(({ name }) => name),
      ),
  }
})

function removeAlternate() {
  showAlternate.value = false
  target.value = null
}

function mountNext() {
  instance.value += 1
  bound.value = true
}
</script>

<template>
  <section aria-label="File drag and drop" class="demo-card">
    <div class="demo-row">
      <button type="button" :aria-pressed="disabled" @click="disabled = !disabled">Disable dropzone</button>
      <button type="button" @click="target = alternate">Switch overlay target</button>
      <button type="button" @click="removeAlternate">Remove alternate target</button>
      <button v-if="bound" type="button" @click="bound = false">Unmount dropzone</button>
      <button v-else type="button" @click="mountNext">Mount next dropzone</button>
    </div>
    <div v-if="bound" :key="instance" data-testid="dropzone-instance">
      <div class="scroll-host" data-testid="drop-scroll-host">
        <div class="scroll-content">
          <div v-dropzone="binding" class="drop-target" data-testid="dropzone">
            <span data-testid="drop-child">Drop files here</span>
          </div>
          <div v-if="showAlternate" ref="alternate" class="drop-target alternate" data-testid="alternate-target">
            Alternate target
          </div>
        </div>
      </div>
      <TrDragOverlay :is-dragging="dragging" :drag-target="target" data-testid="drop-overlay">
        <template #overlay>
          <span>Drop files in zone {{ instance }}</span>
        </template>
      </TrDragOverlay>
    </div>
    <output data-testid="drop-calls">{{ JSON.stringify(calls) }}</output>
  </section>
</template>

<style scoped>
.scroll-host {
  width: 380px;
  height: 230px;
  overflow: auto;
}

.scroll-content {
  height: 540px;
  padding-top: 48px;
}

.drop-target {
  width: 290px;
  height: 144px;
  outline: 1px dashed currentColor;
}

.alternate {
  margin-left: 32px;
  width: 250px;
  height: 128px;
}
</style>
