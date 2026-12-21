<script setup lang="ts">
import { onUnmounted, shallowRef } from 'vue'

const message = shallowRef('')
let timer: ReturnType<typeof setTimeout> | undefined

function show(text: string) {
  clearTimeout(timer)
  message.value = text
  timer = setTimeout(dismiss, 2500)
}

function dismiss() {
  clearTimeout(timer)
  message.value = ''
}

onUnmounted(dismiss)
defineExpose({ show, dismiss })
</script>

<template>
  <Teleport to="body">
    <div class="status-toast" role="status">
      <span v-if="message">{{ message }}</span>
    </div>
  </Teleport>
</template>

<style scoped>
.status-toast {
  position: fixed;
  z-index: 2;
  top: calc(16px + env(safe-area-inset-top, 0px));
  left: 50%;
  width: max-content;
  max-width: calc(100% - 32px);
  transform: translateX(-50%);
  pointer-events: none;
}

.status-toast span {
  display: block;
  padding: 8px 14px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface);
  color: var(--ink);
  box-shadow: 0 3px 12px rgb(0 0 0 / 12%);
  font-size: 13px;
  text-align: center;
  overflow-wrap: anywhere;
}
</style>
