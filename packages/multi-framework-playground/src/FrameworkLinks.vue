<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef } from 'vue'
import type { Framework } from './project-link.mjs'
import { starterLinks } from './starter-links'

const props = defineProps<{
  current?: Framework
  frameworks: Record<Framework, { name: string; logo: string }>
}>()

const disclosure = shallowRef<HTMLElement>()
const open = shallowRef(false)
const trigger = shallowRef<HTMLButtonElement>()
const current = computed(() => props.current && props.frameworks[props.current])
const links = computed(() =>
  (Object.keys(props.frameworks) as Framework[])
    .filter((framework) => framework !== props.current)
    .map((framework) => ({ ...props.frameworks[framework], href: starterLinks[framework] })),
)

function close(restoreFocus = false) {
  if (!open.value) return
  if (restoreFocus) trigger.value?.focus()
  open.value = false
}

function closeOnOutside(target: EventTarget | null) {
  if (!(target instanceof Node) || !disclosure.value?.contains(target)) close()
}

function onPointerDown(event: PointerEvent) {
  closeOnOutside(event.target)
}

function onEscape(event: KeyboardEvent) {
  if (!open.value) return
  event.preventDefault()
  event.stopPropagation()
  close(true)
}

onMounted(() => document.addEventListener('pointerdown', onPointerDown))
onUnmounted(() => document.removeEventListener('pointerdown', onPointerDown))
</script>

<template>
  <div
    ref="disclosure"
    class="framework-links"
    @focusout="closeOnOutside($event.relatedTarget)"
    @keydown.esc="onEscape"
  >
    <button
      ref="trigger"
      class="framework-trigger"
      type="button"
      aria-controls="framework-playground-links"
      :aria-expanded="open"
      @click="open = !open"
      aria-label="打开其他框架的 Playground"
      title="打开其他框架的 Playground"
    >
      <img v-if="current" :src="current.logo" alt="" width="17" height="17" />
      <span>{{ current?.name ?? '框架' }}</span>
    </button>
    <ul v-show="open" id="framework-playground-links" class="framework-options">
      <li v-for="link in links" :key="link.name">
        <a
          :href="link.href"
          :aria-label="`在新标签页打开 ${link.name} Playground`"
          target="_blank"
          rel="noopener"
          @click="close(true)"
        >
          <img :src="link.logo" alt="" width="17" height="17" />
          <span>{{ link.name }}</span>
          <span class="new-tab" aria-hidden="true">↗</span>
        </a>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.framework-links {
  padding-inline-start: 5px;
  border-inline-start: 1px solid var(--line);
  font-size: 13px;
  white-space: nowrap;
}
.framework-trigger {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
  font: inherit;
  cursor: pointer;
}
.framework-trigger::after {
  content: '';
  margin: -3px 2px 0;
  width: 7px;
  height: 7px;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(45deg);
}
.framework-trigger[aria-expanded='true']::after {
  margin-block-start: 3px;
  transform: rotate(225deg);
}
.framework-trigger:is(:hover, :focus-visible),
.framework-trigger[aria-expanded='true'] {
  color: var(--pg-option-hover-text);
  background: var(--pg-option-hover-bg);
}
.framework-trigger:focus-visible {
  outline: 2px solid var(--pg-focus-ring);
  outline-offset: 2px;
}
.framework-options {
  position: absolute;
  z-index: 6;
  inset-block-start: calc(100% + 5px);
  inset-inline-end: 0;
  inline-size: 144px;
  margin: 0;
  padding: 4px;
  list-style: none;
  border: 1px solid var(--pg-field-border);
  border-radius: 8px;
  background: var(--pg-field-bg);
  box-shadow: 0 6px 16px rgb(0 0 0 / 12%);
}
.framework-options a {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 5px;
  color: var(--pg-option-text);
  text-decoration: none;
}
.framework-options a:is(:hover, :focus-visible) {
  color: var(--pg-option-hover-text);
  background: var(--pg-option-hover-bg);
}
.framework-links img {
  flex: none;
  object-fit: contain;
}
.new-tab {
  margin-inline-start: auto;
  color: var(--muted);
}
@media (pointer: coarse) {
  .framework-trigger,
  .framework-options a {
    min-block-size: 44px;
  }
}
</style>
