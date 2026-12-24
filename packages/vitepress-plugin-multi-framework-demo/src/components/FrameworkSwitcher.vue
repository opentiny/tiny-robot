<script setup lang="ts">
import { inBrowser, onContentUpdated } from 'vitepress'
import { onMounted, onUnmounted, shallowRef, useTemplateRef, watchPostEffect } from 'vue'
import { useSharedFramework, useStandaloneFramework } from '../framework-state'
import { frameworks, resolveFramework, type Framework } from '../frameworks'

const { variant = 'buttons' } = defineProps<{ variant?: 'buttons' | 'select' }>()

const { framework, selectFramework } = useSharedFramework() ?? useStandaloneFramework()

const picker = useTemplateRef<HTMLDivElement>('picker')
const frameworkIds = Object.keys(frameworks) as Framework[]

const codeTabs = shallowRef<{ input: HTMLInputElement; block: Element; id: Framework }[]>([])
let listeners: AbortController | undefined

function bindCodeGroups() {
  listeners?.abort()
  listeners = new AbortController()
  const { signal } = listeners
  const article = picker.value?.closest('.vp-doc')
  if (!article) return
  codeTabs.value = Array.from(article.querySelectorAll('.vp-code-group')).flatMap((group) => {
    if (group.closest('.example-source')) return []
    const inputs = Array.from(group.querySelectorAll<HTMLInputElement>(':scope > .tabs > input[type="radio"]'))
    const blocks = group.querySelector(':scope > .blocks')?.children
    if (!blocks || blocks.length !== frameworkIds.length || inputs.length !== frameworkIds.length) return []
    const tabs = inputs.flatMap((input, index) => {
      const label = input.nextElementSibling?.getAttribute('data-title')
      const id = frameworkIds.find((key) => frameworks[key] === label)
      return id ? [{ input, block: blocks[index], id }] : []
    })
    if (new Set(tabs.map(({ id }) => id)).size !== frameworkIds.length) return []
    for (const { input, id } of tabs) input.addEventListener('change', () => selectFramework(id), { signal })
    return tabs
  })
}

onMounted(bindCodeGroups)
if (inBrowser) onContentUpdated(bindCodeGroups)
onUnmounted(() => listeners?.abort())

// VitePress tracks the selected radio and visible block separately. Synthetic
// clicks would also scroll the page to each of the other code groups.
watchPostEffect(() => {
  for (const { input, block, id } of codeTabs.value) {
    input.checked = id === framework.value
    block.classList.toggle('active', input.checked)
  }
})

function selectFromDropdown(event: Event) {
  selectFramework(resolveFramework((event.currentTarget as HTMLSelectElement).value))
}
</script>

<template>
  <div v-if="variant === 'select'" ref="picker" class="framework-picker framework-picker--select">
    <select aria-label="示例框架" :value="framework" @change="selectFromDropdown">
      <option v-for="(label, id) in frameworks" :key="id" :value="id">{{ label }}</option>
    </select>
  </div>
  <div v-else ref="picker" class="framework-picker framework-picker--buttons" role="group" aria-label="示例框架">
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
  margin: 16px 0 4px;
  border: 1px solid var(--mf-demo-switcher-border, var(--vp-c-divider));
  border-radius: var(--mf-demo-switcher-radius, 10px);
  background: var(--mf-demo-switcher-bg, var(--vp-c-bg-soft));
  color: var(--mf-demo-switcher-text, var(--vp-c-text-2));
  font-size: 14px;
  font-weight: 600;
}

.framework-picker--buttons {
  gap: 3px;
  padding: 4px;
}

.framework-picker--select {
  position: relative;
}

.framework-picker--select::after {
  position: absolute;
  inset-block-start: 50%;
  inset-inline-end: 12px;
  inline-size: 7px;
  block-size: 7px;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: translateY(-70%) rotate(45deg);
  pointer-events: none;
  content: '';
}

.framework-picker button {
  min-width: 65px;
  min-height: 35px;
  padding: 4px 12px;
  border-radius: 6px;
  color: inherit;
  font: inherit;
}

.framework-picker select {
  appearance: none;
  min-inline-size: 120px;
  min-block-size: 43px;
  padding: 4px 12px;
  padding-inline-end: 32px;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: var(--mf-demo-switcher-selected-text, var(--vp-c-brand-1));
  font: inherit;
  cursor: pointer;
}

.framework-picker button:hover {
  color: var(--mf-demo-switcher-hover-text, var(--vp-c-text-1));
}

.framework-picker button[aria-pressed='true'] {
  color: var(--mf-demo-switcher-selected-text, var(--vp-c-brand-1));
  background: var(--mf-demo-switcher-selected-bg, var(--vp-c-bg));
  box-shadow: 0 0 0 1px var(--mf-demo-switcher-border, var(--vp-c-divider));
}

.framework-picker :is(button, select):focus-visible {
  outline: 2px solid var(--mf-demo-switcher-focus-ring, var(--vp-c-brand-1));
  outline-offset: 2px;
}
</style>
