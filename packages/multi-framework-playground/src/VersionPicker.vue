<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, shallowRef, useId } from 'vue'

const props = defineProps<{
  choices: { id: string; label: string }[]
  loadVersions: () => Promise<string[]>
  label: string
  current: { id: string; label: string }
  disabled: boolean
}>()
const emit = defineEmits<{ select: [id: string] }>()

const id = useId()
const labelId = id + '-label'
const valueId = id + '-value'
const optionsId = id + '-options'
const field = shallowRef<HTMLElement>()
const trigger = shallowRef<HTMLButtonElement>()
const list = shallowRef<HTMLElement>()
const search = shallowRef<HTMLInputElement>()
const query = shallowRef('')
const open = shallowRef(false)
const loading = shallowRef(false)
const failed = shallowRef(false)
const versions = shallowRef<string[]>()
const term = computed(() => query.value.trim().toLowerCase())
const matchingChoices = computed(() => props.choices.filter(({ label }) => label.toLowerCase().includes(term.value)))
const matchingVersions = computed(() =>
  (versions.value ?? []).filter((version) => version.toLowerCase().includes(term.value)),
)

async function ensureVersions() {
  if (loading.value || versions.value) return
  loading.value = true
  failed.value = false
  try {
    versions.value = await props.loadVersions()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

function retry() {
  search.value?.focus()
  void ensureVersions()
}

async function toggle(focusSearch = false) {
  if (open.value) {
    close(true)
    return
  }
  open.value = true
  void ensureVersions()
  await nextTick()
  list.value?.scrollTo(0, 0)
  if (focusSearch && !matchMedia('(pointer: coarse)').matches) search.value?.focus()
}

function close(restoreFocus: boolean) {
  if (!open.value) return
  open.value = false
  query.value = ''
  if (restoreFocus) trigger.value?.focus()
}

function closeOnOutside(event: Event) {
  const target = event instanceof FocusEvent ? event.relatedTarget : event.target
  if (target instanceof Node && !field.value?.contains(target)) close(false)
}

async function step(direction: number) {
  if (props.disabled) return
  if (!open.value) await toggle()
  const items = Array.from(list.value?.querySelectorAll('button') ?? [])
  const active = items.findIndex((item) => item === document.activeElement)
  const next = active < 0 ? (direction > 0 ? 0 : items.length - 1) : active + direction
  if (next === -1) search.value?.focus()
  else items[next]?.focus()
}

function handleKeys(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    event.stopPropagation()
    close(true)
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    void step(event.key === 'ArrowDown' ? 1 : -1)
  }
}

function select(id: string) {
  if (id !== props.current.id) emit('select', id)
  close(true)
}

onMounted(() => document.addEventListener('pointerdown', closeOnOutside))
onUnmounted(() => document.removeEventListener('pointerdown', closeOnOutside))
</script>

<template>
  <div ref="field" class="runtime-field" @focusout="closeOnOutside" @keydown="handleKeys">
    <span :id="labelId">{{ label }} 版本</span>
    <div class="runtime-control">
      <button
        ref="trigger"
        type="button"
        class="runtime-trigger"
        :aria-labelledby="labelId"
        :aria-describedby="valueId"
        :aria-controls="optionsId"
        :aria-expanded="open"
        :disabled="disabled"
        @click="toggle(true)"
      >
        <span :id="valueId">{{ current.label }}</span>
        <!-- Lucide ChevronDown. See public/LICENSE.lucide. -->
        <svg v-if="!disabled" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div v-show="open" :id="optionsId" class="runtime-options" role="group" :aria-labelledby="labelId">
        <input
          ref="search"
          v-model="query"
          class="runtime-search"
          type="search"
          aria-label="搜索版本"
          placeholder="搜索版本"
          autocomplete="off"
          spellcheck="false"
          @input="list?.scrollTo(0, 0)"
        />
        <div ref="list" class="runtime-list">
          <button
            v-for="choice in matchingChoices"
            :key="choice.id"
            type="button"
            :aria-current="current.id === choice.id ? 'true' : undefined"
            @click="select(choice.id)"
          >
            {{ choice.label }}
          </button>
          <p v-if="loading" role="status">正在加载版本…</p>
          <div v-else-if="failed" class="runtime-retry">
            <p role="status">无法加载版本</p>
            <button type="button" @click="retry">重试</button>
          </div>
          <p v-else-if="!matchingChoices.length && !matchingVersions.length" role="status">无匹配版本</p>
          <p v-else-if="!versions?.length" role="status">暂无可用版本</p>
          <button
            v-for="version in matchingVersions"
            :key="version"
            type="button"
            :aria-current="current.id === version ? 'true' : undefined"
            @click="select(version)"
          >
            {{ version }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.runtime-field {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
  font-size: 13px;
  white-space: nowrap;
}
.runtime-control {
  position: relative;
}
.runtime-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-inline-size: 84px;
  max-inline-size: 154px;
  min-block-size: 32px;
  padding-inline: 10px;
  border: 1px solid var(--pg-field-border);
  border-radius: 7px;
  color: var(--pg-field-text);
  background: var(--pg-field-bg);
  font: inherit;
  cursor: pointer;
}
.runtime-trigger:disabled {
  cursor: default;
  color: var(--muted);
  background: var(--sidebar);
}
.runtime-trigger span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.runtime-trigger svg {
  inline-size: 14px;
  block-size: 14px;
  flex: none;
  color: var(--muted);
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.runtime-options {
  position: absolute;
  z-index: 5;
  inset-block-start: calc(100% + 5px);
  inset-inline-end: 0;
  display: flex;
  flex-direction: column;
  inline-size: 168px;
  max-block-size: min(320px, 60dvh);
  border: 1px solid var(--pg-field-border);
  border-radius: 8px;
  background: var(--pg-field-bg);
  box-shadow: 0 6px 16px rgb(0 0 0 / 12%);
}
.runtime-search {
  flex: none;
  min-inline-size: 0;
  min-block-size: 32px;
  margin: 4px;
  padding: 4px 7px;
  border: 1px solid var(--pg-field-border);
  border-radius: 5px;
  background: var(--pg-field-bg);
  color: var(--pg-field-text);
  font: inherit;
}
.runtime-search:focus-visible {
  outline-offset: -1px;
}
.runtime-list {
  display: grid;
  min-block-size: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 0 4px 4px;
}
.runtime-options button {
  min-block-size: 30px;
  padding: 4px 8px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--pg-option-text);
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.runtime-options button:is(:hover, :focus-visible, [aria-current]) {
  outline-offset: -2px;
  background: var(--pg-option-hover-bg);
  color: var(--pg-option-hover-text);
}
.runtime-options button[aria-current] {
  font-weight: 650;
}
.runtime-options p {
  padding: 6px 8px;
}
.runtime-retry {
  display: flex;
  align-items: center;
}
.runtime-retry button {
  color: var(--selection-text);
}
@media (max-width: 540px) {
  .runtime-field {
    justify-content: space-between;
  }
  .runtime-trigger {
    inline-size: clamp(112px, 39vw, 150px);
    gap: 4px;
    padding-inline: 6px;
  }
}
@media (pointer: coarse) {
  .runtime-search {
    min-block-size: 38px;
    font-size: 16px;
  }
  .runtime-trigger,
  .runtime-options button {
    min-block-size: 44px;
  }
}
</style>
