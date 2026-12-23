<script setup lang="ts">
import { useData, withBase } from 'vitepress'
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useSharedFramework } from '../framework-state'
import { frameworks, type Framework } from '../frameworks'
import { previewPagePath } from '../preview-page'
import { demoPreviewLoadQueue } from '../preview-load-queue'
import { previewStatusMessage } from '../preview/status'
import playground from 'virtual:multi-framework-demo-playground'

declare const __MULTI_FRAMEWORK_DEMO_PREVIEW_PATH__: string
declare const __MULTI_FRAMEWORK_DEMO_CUSTOM_REGISTRY__: boolean

const props = defineProps<{
  example: string
  framework?: Framework
  title: string
  src?: string
  description?: string
  height?: number
  minHeight?: number
}>()

interface Preview {
  id: number
  url: string
  framework: Framework
}

const initialHeight = 144
const loadTimeoutMs = 15_000
const transitionMs = 180
const codeId = useId()
const codeOpen = ref(false)
const codeActionLabel = computed(() => (codeOpen.value ? '收起代码' : '查看代码'))
const nearViewport = ref(false)
const inViewport = ref(false)
const waitingInQueue = ref(false)
const previewBox = useTemplateRef('previewBox')
const previewMask = useTemplateRef('previewMask')
const loadingLabel = ref('')
const currentPreview = shallowRef<Preview>()
const displayedFramework = shallowRef<Framework>()
const pendingPreview = shallowRef<Preview>()
const outgoingPreview = shallowRef<Preview>()
const failedPreview = shallowRef<Preview>()
const isLoading = computed(() => Boolean(pendingPreview.value || (waitingInQueue.value && inViewport.value)))
const previews = computed(() =>
  [outgoingPreview.value, currentPreview.value, pendingPreview.value].filter((preview) => preview !== undefined),
)
let previewId = 0
let loadTimer: number | undefined
let animations: Animation[] = []
let resizeObserver: ResizeObserver | undefined
let observedApp: HTMLElement | undefined
let viewportObserver: IntersectionObserver | undefined
let visibilityObserver: IntersectionObserver | undefined
let queuedPreview: ReturnType<typeof demoPreviewLoadQueue.enqueue> | undefined
let queuedUrl: string | undefined
let releaseLoad: (() => void) | undefined
let preloadMargin = 0

const { isDark } = useData()
const sharedFramework = useSharedFramework()
const framework = computed(() => props.framework ?? sharedFramework?.framework.value ?? 'vue')
const sourceFramework = computed(() => displayedFramework.value ?? framework.value)
const url = computed(() => {
  if (props.src) return props.src
  const page = !__MULTI_FRAMEWORK_DEMO_CUSTOM_REGISTRY__ && previewPagePath(props.example)
  const query = new URLSearchParams({ framework: framework.value })
  if (!page) query.set('example', props.example)
  if (props.framework) query.set('strict', 'true')
  else if (page) query.set('strict', 'false')
  return withBase(`${__MULTI_FRAMEWORK_DEMO_PREVIEW_PATH__}/${page || 'index.html'}?${query}`)
})

const previewLabel = computed(() => (props.src ? 'HTML' : frameworks[framework.value]))

const playgroundUrl = computed(() => {
  if (!playground || props.src) return
  if (playground.projectLinks) {
    const actualFramework = displayedFramework.value
    const hash = actualFramework && playground.projectLinks[props.example]?.[actualFramework]
    return hash?.startsWith('#code=v2.') ? withBase(playground.path) + hash : undefined
  }
  if (!playground.examples?.includes(props.example)) return
  const query = new URLSearchParams({ example: props.example, framework: sourceFramework.value })
  return withBase(`${playground.path}?${query}`)
})

function findFrame(preview?: Preview) {
  return preview && previewBox.value?.querySelector<HTMLIFrameElement>(`iframe[data-preview-id="${preview.id}"]`)
}

function updateTheme(frame?: HTMLIFrameElement | null) {
  const document = frame?.contentDocument
  if (document) {
    document.documentElement.dataset.theme = isDark.value ? 'dark' : 'light'
    if (!props.src) document.documentElement.classList.toggle('dark', isDark.value)
  }
}

function stopObservingPreview() {
  resizeObserver?.disconnect()
  resizeObserver = undefined
  observedApp = undefined
}

function observePreview() {
  const frame = findFrame(currentPreview.value)
  const frameDocument = frame?.contentDocument
  const app = props.src ? frameDocument?.body : frameDocument?.getElementById('app')
  if (pendingPreview.value || !frame || !app || props.height !== undefined) {
    stopObservingPreview()
    return
  }
  if (app === observedApp) return
  stopObservingPreview()

  let measuredAfterResize: number | undefined
  function measure() {
    if (!frame || !app?.hasChildNodes()) return
    const height = Math.ceil(Math.max(app.getBoundingClientRect().height, props.minHeight ?? 0))
    if (height === measuredAfterResize) return

    frame.height = String(height)
    // Flush the outer layout before measuring how the new viewport affected the example.
    void frame.offsetHeight
    measuredAfterResize = Math.ceil(Math.max(app.getBoundingClientRect().height, props.minHeight ?? 0))
  }
  measure()
  resizeObserver = new ResizeObserver(measure)
  resizeObserver.observe(app, { box: 'border-box' })
  observedApp = app
}

function clearPendingPreview() {
  window.clearTimeout(loadTimer)
  pendingPreview.value = undefined
  releaseLoad?.()
  releaseLoad = undefined
}

function finishTransition() {
  for (const animation of animations) animation.cancel()
  animations = []
  outgoingPreview.value = undefined
}

function failPreview(preview: Preview) {
  if (preview !== pendingPreview.value) return
  clearPendingPreview()
  currentPreview.value = undefined
  displayedFramework.value = undefined
  failedPreview.value = preview
}

function startPreview(release?: () => void) {
  finishTransition()
  clearPendingPreview()
  stopObservingPreview()
  failedPreview.value = undefined
  const preview = { id: ++previewId, url: url.value, framework: framework.value }
  loadingLabel.value = `${currentPreview.value ? '正在切换到' : '正在加载'} ${previewLabel.value}…`
  pendingPreview.value = preview
  releaseLoad = release
  loadTimer = window.setTimeout(() => failPreview(preview), loadTimeoutMs)
}

function cancelQueuedPreview() {
  queuedPreview?.cancel()
  queuedPreview = undefined
  queuedUrl = undefined
  waitingInQueue.value = false
}

function requestPreview() {
  if (queuedUrl === url.value) {
    queuedPreview?.setVisible(inViewport.value)
    return
  }
  cancelQueuedPreview()
  failedPreview.value = undefined
  loadingLabel.value = `${currentPreview.value ? '正在切换到' : '正在加载'} ${previewLabel.value}…`
  waitingInQueue.value = true
  queuedUrl = url.value
  queuedPreview = demoPreviewLoadQueue.enqueue((release) => {
    queuedPreview = undefined
    queuedUrl = undefined
    waitingInQueue.value = false
    startPreview(release)
  }, inViewport.value)
}

async function showPreview(preview: Preview, frame: HTMLIFrameElement, effectiveFramework = preview.framework) {
  const fadeIn = currentPreview.value && previewMask.value?.getAnimations()[0]
  if (fadeIn) {
    window.clearTimeout(loadTimer)
    await Promise.allSettled([fadeIn.finished])
    if (preview !== pendingPreview.value) return
  }

  const previous = currentPreview.value
  const box = previewBox.value
  const fromHeight = previous && box?.getBoundingClientRect().height

  clearPendingPreview()
  currentPreview.value = preview
  displayedFramework.value = effectiveFramework
  updateTheme(frame)
  observePreview()
  if (!previous || !box || fromHeight === undefined || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    return

  outgoingPreview.value = previous
  await nextTick()
  if (outgoingPreview.value !== previous || currentPreview.value !== preview) return

  const timing = { duration: transitionMs, easing: 'ease-out' }
  animations = [frame.animate([{ opacity: 0 }, { opacity: 1 }], timing)]
  const toHeight = box.getBoundingClientRect().height
  if (fromHeight !== toHeight) {
    animations.push(box.animate([{ height: `${fromHeight}px` }, { height: `${toHeight}px` }], timing))
  }
  await Promise.allSettled(animations.map((animation) => animation.finished))
  if (outgoingPreview.value === previous) finishTransition()
}

function onPreviewStatus(event: MessageEvent) {
  const preview = pendingPreview.value
  if (!preview || event.origin !== window.location.origin || event.data?.type !== previewStatusMessage) return

  const frame = findFrame(preview)
  if (!frame || event.source !== frame.contentWindow) return
  if (event.data.status === 'ready') {
    const effectiveFramework = event.data.framework
    if (typeof effectiveFramework === 'string' && Object.hasOwn(frameworks, effectiveFramework)) {
      void showPreview(preview, frame, effectiveFramework as Framework)
    }
  }
  if (event.data.status === 'failed') failPreview(preview)
}

function onFrameLoad(event: Event, preview: Preview) {
  const frame = event.currentTarget as HTMLIFrameElement
  updateTheme(frame)
  if (!frame.contentDocument) {
    failPreview(preview)
  } else if (props.src && preview === pendingPreview.value) {
    void showPreview(preview, frame)
  } else if (preview === currentPreview.value) {
    observePreview()
  }
}

function observeViewport(margin: number) {
  if (!previewBox.value) return
  viewportObserver?.disconnect()
  viewportObserver = new IntersectionObserver(
    ([entry]) => {
      nearViewport.value = entry.isIntersecting
    },
    { rootMargin: `${margin}px 0px` },
  )
  viewportObserver.observe(previewBox.value)
}

function updatePreloadMargin() {
  const margin = Math.round(window.innerHeight / 2)
  if (margin === preloadMargin) return
  preloadMargin = margin
  observeViewport(margin)
}

onMounted(() => {
  window.addEventListener('message', onPreviewStatus)
  if (!previewBox.value || typeof IntersectionObserver === 'undefined') {
    inViewport.value = true
    nearViewport.value = true
    return
  }
  visibilityObserver = new IntersectionObserver(([entry]) => {
    inViewport.value = entry.isIntersecting
  })
  visibilityObserver.observe(previewBox.value)
  updatePreloadMargin()
  window.addEventListener('resize', updatePreloadMargin)
})

watch([url, nearViewport, inViewport], ([nextUrl, nearby]) => {
  if (!nearby || queuedUrl !== nextUrl) cancelQueuedPreview()
  if (pendingPreview.value?.url === nextUrl || failedPreview.value?.url === nextUrl) return
  failedPreview.value = undefined
  if (pendingPreview.value) {
    clearPendingPreview()
    observePreview()
  }
  if (nearby && currentPreview.value?.url !== nextUrl) requestPreview()
})
watch(isDark, () => {
  for (const preview of previews.value) updateTheme(findFrame(preview))
})
watch(
  () => [props.height, props.minHeight],
  () => {
    stopObservingPreview()
    observePreview()
  },
  { flush: 'post' },
)
onUnmounted(() => {
  window.removeEventListener('message', onPreviewStatus)
  window.removeEventListener('resize', updatePreloadMargin)
  cancelQueuedPreview()
  clearPendingPreview()
  finishTransition()
  viewportObserver?.disconnect()
  visibilityObserver?.disconnect()
  stopObservingPreview()
})
</script>

<template>
  <div class="example-preview">
    <div
      ref="previewBox"
      class="preview-viewport"
      :style="{ minHeight: currentPreview ? undefined : `${height ?? minHeight ?? initialHeight}px` }"
    >
      <ClientOnly>
        <iframe
          v-for="preview in previews"
          :key="preview.id"
          :class="{
            'preview-frame--pending': preview === pendingPreview,
            'preview-frame--outgoing': preview === outgoingPreview,
          }"
          :data-preview-id="preview.id"
          :src="preview.url"
          :title="title"
          :height="height ?? minHeight ?? initialHeight"
          :aria-hidden="preview !== currentPreview || isLoading"
          :inert="preview !== currentPreview || isLoading"
          @load="onFrameLoad($event, preview)"
        />
        <div
          ref="previewMask"
          class="preview-overlay"
          :class="{ 'preview-overlay--visible': isLoading, 'preview-overlay--failed': failedPreview }"
          :aria-hidden="!isLoading"
          role="status"
        >
          <span class="preview-pulse" aria-hidden="true"></span>
          <span class="preview-status">{{ loadingLabel }}</span>
        </div>
        <div v-if="failedPreview" class="preview-error">
          <p role="alert">{{ previewLabel }} 示例加载失败</p>
          <button type="button" @click="requestPreview">重新加载</button>
        </div>
      </ClientOnly>
    </div>

    <slot name="details">
      <p v-if="description" class="example-description">{{ description }}</p>
    </slot>

    <!-- Lucide icons. See the package LICENSE.lucide. -->
    <div class="example-actions">
      <button
        type="button"
        class="example-action"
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
      <slot name="actions" />
      <a
        v-if="playgroundUrl"
        class="example-action"
        :href="playgroundUrl"
        target="_blank"
        rel="noopener"
        aria-label="在新标签页打开 Playground"
        title="在新标签页打开 Playground"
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
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="m9 8 7 4-7 4Z" />
        </svg>
      </a>
    </div>

    <div v-show="codeOpen" :id="codeId" class="example-source">
      <slot :name="sourceFramework" />
    </div>
  </div>
</template>

<style scoped>
.example-preview {
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--demo-preview-background, var(--vp-c-bg-soft));
}

.example-description {
  margin: 0;
  padding: 12px 16px;
  border-top: 1px solid var(--vp-c-divider);
  font-size: 14px;
}

.preview-viewport {
  position: relative;
  overflow: hidden;
  isolation: isolate;
}

.preview-viewport iframe {
  position: relative;
  display: block;
  width: 100%;
  border: 0;
  background: var(--demo-preview-background, var(--vp-c-bg-soft));
}

.preview-viewport :is(.preview-frame--pending, .preview-frame--outgoing) {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: -1;
}

.preview-frame--pending {
  visibility: hidden;
}

.preview-error {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--vp-c-text-1);
  font-size: 14px;
}

.preview-overlay {
  position: absolute;
  inset: 0;
  background: var(--demo-preview-background, var(--vp-c-bg-soft));
  opacity: 0;
  pointer-events: none;
  transition: opacity 180ms ease-out;
}

.preview-overlay--visible {
  opacity: 1;
  pointer-events: auto;
  transition-duration: 120ms;
}

.preview-overlay--failed {
  transition: none;
}

.preview-pulse {
  position: absolute;
  inset: 0;
  background: var(--vp-c-default-soft);
  opacity: 0.7;
}

@media (prefers-reduced-motion: no-preference) {
  .preview-overlay--visible .preview-pulse {
    animation: preview-pulse 1.6s ease-in-out infinite;
  }
}

@keyframes preview-pulse {
  50% {
    opacity: 0.25;
  }
}

.preview-status {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

@media (prefers-reduced-motion: reduce) {
  .preview-overlay {
    transition: none;
  }
}

.preview-error {
  box-sizing: border-box;
  min-height: inherit;
  padding: 12px;
  flex-direction: column;
}

.preview-error p {
  margin: 0;
}

.preview-error button {
  padding: 4px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  color: var(--vp-c-brand-1);
}

.preview-error button:hover {
  background: var(--vp-c-default-soft);
}

.preview-error button:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.example-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 3px 8px;
  border-top: 1px solid var(--vp-c-divider);

  > .example-action,
  > :deep(:is(button, a)) {
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 6px;
    color: var(--vp-c-text-2);
    text-decoration: none;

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
