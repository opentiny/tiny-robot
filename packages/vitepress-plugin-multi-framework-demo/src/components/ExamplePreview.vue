<script setup lang="ts">
import { useData, withBase } from 'vitepress'
import { computed, onMounted, onUnmounted, ref, useId, useTemplateRef, watch } from 'vue'
import { useSharedFramework } from '../framework-state'
import type { Framework } from '../frameworks'

declare const __MULTI_FRAMEWORK_DEMO_PLAYGROUND__: { path: string; examples: readonly string[] } | null
declare const __MULTI_FRAMEWORK_DEMO_PREVIEW_PATH__: string

const props = defineProps<{
  example: string
  framework?: Framework
  title: string
  height?: number
}>()

const codeId = useId()
const codeOpen = ref(false)
const codeActionLabel = computed(() => (codeOpen.value ? '收起代码' : '查看代码'))
const initialHeight = 144
const nearViewport = ref(false)
const activeUrl = ref<string>()
const previewBox = useTemplateRef('previewBox')
const previewFrame = useTemplateRef('previewFrame')
let resizeObserver: ResizeObserver | undefined
let viewportObserver: IntersectionObserver | undefined

const { isDark } = useData()
const sharedFramework = useSharedFramework()
const framework = computed(() => props.framework ?? sharedFramework?.framework.value ?? 'vue')
const url = computed(() => {
  const query = new URLSearchParams({ example: props.example, framework: framework.value })
  return withBase(`${__MULTI_FRAMEWORK_DEMO_PREVIEW_PATH__}/index.html?${query}`)
})

const playgroundUrl = computed(() => {
  const playground = __MULTI_FRAMEWORK_DEMO_PLAYGROUND__
  if (!playground?.examples.includes(props.example)) return
  const query = new URLSearchParams({ example: props.example, framework: framework.value })
  return withBase(`${playground.path}?${query}`)
})

function stopObservingPreview() {
  resizeObserver?.disconnect()
}

function updateTheme() {
  const document = previewFrame.value?.contentDocument
  if (document) document.documentElement.dataset.theme = isDark.value ? 'dark' : 'light'
}

function observePreview() {
  stopObservingPreview()
  updateTheme()

  const frame = previewFrame.value
  const app = frame?.contentDocument?.getElementById('app')
  if (!frame || !app || props.height !== undefined) return

  let measuredAfterResize: number | undefined
  resizeObserver = new ResizeObserver(() => {
    if (!app.hasChildNodes()) return
    const height = Math.ceil(app.getBoundingClientRect().height)
    if (height === measuredAfterResize) return

    frame.height = String(height)
    // Flush the outer layout before measuring how the new viewport affected the example.
    void frame.offsetHeight
    measuredAfterResize = Math.ceil(app.getBoundingClientRect().height)
  })
  resizeObserver.observe(app, { box: 'border-box' })
}

onMounted(() => {
  if (!previewBox.value || typeof IntersectionObserver === 'undefined') {
    nearViewport.value = true
    return
  }
  viewportObserver = new IntersectionObserver(
    ([entry]) => {
      nearViewport.value = entry.isIntersecting
    },
    { rootMargin: '120px 0px' },
  )
  viewportObserver.observe(previewBox.value)
})

watch([url, nearViewport], ([nextUrl, visible]) => {
  if (visible) activeUrl.value = nextUrl
})
watch(activeUrl, stopObservingPreview)
watch(isDark, updateTheme)
watch(() => props.height, observePreview, { flush: 'post' })
onUnmounted(() => {
  viewportObserver?.disconnect()
  stopObservingPreview()
})
</script>

<template>
  <div class="example-preview">
    <div ref="previewBox">
      <ClientOnly>
        <iframe
          :key="activeUrl"
          ref="previewFrame"
          :src="activeUrl"
          :title="title"
          :height="height ?? initialHeight"
          @load="observePreview"
        />
      </ClientOnly>
    </div>

    <!-- Lucide icons. See the package LICENSE.lucide. -->
    <div class="example-actions">
      <button
        type="button"
        :aria-expanded="codeOpen"
        :aria-controls="codeId"
        :aria-label="codeActionLabel"
        :title="codeActionLabel"
        @click="codeOpen = !codeOpen"
      >
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="m18 16 4-4-4-4" />
          <path d="m6 8-4 4 4 4" />
          <path d="m14.5 4-5 16" />
        </svg>
      </button>
      <a v-if="playgroundUrl" :href="playgroundUrl" target="_self" aria-label="Playground" title="Playground">
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6" />
          <path d="m21 3-9 9" />
          <path d="M15 3h6v6" />
        </svg>
      </a>
    </div>

    <div v-show="codeOpen" :id="codeId" class="example-source">
      <slot :name="framework" />
    </div>
  </div>
</template>

<style scoped>
.example-preview {
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}

.example-preview iframe {
  display: block;
  width: 100%;
  border: 0;
}

.example-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 3px 8px;
  border-top: 1px solid var(--vp-c-divider);

  > :is(button, a) {
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 6px;
    color: var(--vp-c-text-2);

    &:hover {
      background: var(--vp-c-default-soft);
      color: var(--vp-c-text-1);
    }

    &:focus-visible {
      outline: 2px solid var(--vp-c-brand-1);
      outline-offset: -2px;
    }

    &[aria-expanded='true'] {
      background: var(--vp-c-default-soft);
      color: var(--vp-c-text-1);
    }
  }
}

.example-actions svg {
  width: 18px;
  height: 18px;
}

.example-source {
  border-top: 1px solid var(--vp-c-divider);
}

.example-preview .example-source :deep(.vp-code-group) {
  margin: 0;
}

.example-preview .example-source :deep(.vp-code-group .tabs) {
  margin: 0;
  border-radius: 0;
}

.example-preview .example-source :deep(div[class*='language-']) {
  margin: 0;
  border-radius: 0;
}

.example-preview .example-source :deep(div[class*='language-'] > pre) {
  padding-block: 12px;
}
</style>
