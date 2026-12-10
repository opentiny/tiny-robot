<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ names: string[]; focused: boolean }>()
const separator = ' · '

const viewport = ref<HTMLSpanElement>()
const label = ref<HTMLSpanElement>()
const hovered = ref(false)
const active = computed(() => hovered.value || props.focused)
const clipStart = ref(false)
const clipEnd = ref(false)

const pixelsPerSecond = 80
const repeatDelay = 2000
let animationFrame: number | undefined
let repeatTimer: number | undefined
let resizeObserver: ResizeObserver | undefined

function updateClipping() {
  const el = viewport.value
  if (!el) return

  clipStart.value = el.scrollLeft > 1
  clipEnd.value = el.scrollWidth - el.clientWidth - el.scrollLeft > 1
}

function stopScroll() {
  if (animationFrame !== undefined) cancelAnimationFrame(animationFrame)
  animationFrame = undefined
  cancelRepeat()
}

function cancelRepeat() {
  if (repeatTimer !== undefined) window.clearTimeout(repeatTimer)
  repeatTimer = undefined
}

function scheduleRepeat() {
  if (!hovered.value || repeatTimer !== undefined || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    return
  repeatTimer = window.setTimeout(() => {
    repeatTimer = undefined
    if (hovered.value) resetScroll()
  }, repeatDelay)
}

function refresh() {
  updateClipping()
  const el = viewport.value
  if (!el || !active.value || animationFrame !== undefined || repeatTimer !== undefined) return
  if (!clipEnd.value) {
    if (clipStart.value) scheduleRepeat()
    return
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.scrollLeft = el.scrollWidth
    updateClipping()
    return
  }

  const offset = el.scrollLeft
  let startTime: number | undefined
  const tick = (now: number) => {
    startTime ??= now
    el.scrollLeft = offset + ((now - startTime) * pixelsPerSecond) / 1000
    updateClipping()
    if (clipEnd.value) {
      animationFrame = requestAnimationFrame(tick)
    } else {
      animationFrame = undefined
      el.scrollLeft = el.scrollWidth
      scheduleRepeat()
    }
  }
  animationFrame = requestAnimationFrame(tick)
}

function resetScroll() {
  stopScroll()
  if (viewport.value) viewport.value.scrollLeft = 0
  refresh()
}

onMounted(() => {
  resizeObserver = new ResizeObserver(refresh)
  if (viewport.value) resizeObserver.observe(viewport.value)
  if (label.value) resizeObserver.observe(label.value)
  refresh()
})

watch([hovered, () => props.focused], ([isHovered]) => {
  if (!isHovered) cancelRepeat()
  if (active.value) refresh()
  else resetScroll()
})
watch(() => props.names.join(separator), resetScroll, { flush: 'post' })

onBeforeUnmount(() => {
  stopScroll()
  resizeObserver?.disconnect()
})
</script>

<template>
  <span class="title" @pointerenter="hovered = $event.pointerType !== 'touch'" @pointerleave="hovered = false">
    <span class="title-prefix">Skill</span>
    <span
      ref="viewport"
      class="title-viewport"
      dir="ltr"
      :class="{ 'clip-start': clipStart, 'clip-end': clipEnd }"
      @scroll.passive="updateClipping"
    >
      <span ref="label" class="title-label">
        <template v-for="(name, index) in names" :key="name">
          <span v-if="index > 0" class="title-separator">{{ separator }}</span
          >{{ name }}
        </template>
      </span>
    </span>
  </span>
</template>

<style scoped>
.title {
  display: flex;
  gap: 4px;
  white-space: nowrap;
  font-weight: 600;
}

.title-prefix {
  flex: none;
}

.title-viewport {
  --fade-start: #000;
  --fade-end: #000;

  flex: 1 1 auto;
  min-width: 0;
  overflow: auto hidden;
  scrollbar-width: none;
  mask-image: linear-gradient(
    to right,
    var(--fade-start),
    #000 min(14px, 50%),
    #000 max(50%, 100% - 14px),
    var(--fade-end)
  );
}

.title-viewport::-webkit-scrollbar {
  display: none;
}

.title-viewport.clip-start {
  --fade-start: transparent;
}

.title-viewport.clip-end {
  --fade-end: transparent;
}

.title-label {
  display: inline-block;
}

.title-separator {
  color: var(--tr-bubble-skill-secondary-color, var(--tr-text-secondary));
}
</style>
