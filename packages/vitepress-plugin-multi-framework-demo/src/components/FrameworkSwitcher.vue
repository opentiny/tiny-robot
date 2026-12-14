<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { frameworks, resolveFramework, type Framework } from '../frameworks'

const framework = ref<Framework>('vue')
const frameworkChange = 'multi-framework-demo:framework-change'

function restoreFramework() {
  framework.value = resolveFramework(new URLSearchParams(window.location.search).get('framework'))
}

function selectFramework(selection: Framework) {
  if (selection === framework.value) return
  const url = new URL(window.location.href)
  url.searchParams.set('framework', selection)
  window.history.pushState(window.history.state, '', url)
  window.dispatchEvent(new Event(frameworkChange))
}

onMounted(() => {
  restoreFramework()
  window.addEventListener('popstate', restoreFramework)
  window.addEventListener(frameworkChange, restoreFramework)
})

onUnmounted(() => {
  window.removeEventListener('popstate', restoreFramework)
  window.removeEventListener(frameworkChange, restoreFramework)
})
</script>

<template>
  <div class="framework-picker" role="group" aria-label="示例框架">
    <button
      v-for="(label, id) in frameworks"
      :key="id"
      type="button"
      :aria-pressed="framework === id"
      @click="selectFramework(id)"
    >
      {{ label }}
    </button>
  </div>

  <slot :framework="framework" />
</template>

<style scoped>
.framework-picker {
  display: inline-flex;
  gap: 3px;
  padding: 4px;
  margin: 16px 0 4px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
}

.framework-picker button {
  min-width: 65px;
  min-height: 35px;
  padding: 4px 12px;
  border-radius: 6px;
  color: var(--vp-c-text-2);
  font-size: 14px;
  font-weight: 600;
}

.framework-picker button:hover {
  color: var(--vp-c-text-1);
}

.framework-picker button[aria-pressed='true'] {
  color: var(--vp-c-brand-1);
  background: var(--vp-c-bg);
  box-shadow: 0 0 0 1px var(--vp-c-divider);
}

.framework-picker button:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}
</style>
