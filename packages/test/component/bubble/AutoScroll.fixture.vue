<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useAutoScroll } from '@opentiny/tiny-robot'

const props = defineProps<{ initiallyHidden?: boolean }>()
const scrollRef = ref<HTMLElement | null>(null)
const contentRef = ref<HTMLElement | null>(null)
const enabled = ref(true)
const blockHeight = ref(520)

const { pause, scrollToBottom, arrivedState } = useAutoScroll({
  scrollRef,
  contentRef,
  enabled,
  bottomThreshold: 20,
})

const legacyScrollRef = Object.assign(ref<HTMLElement | null>(null), {
  scrollRef: 'legacy target marker',
})
const legacySignal = ref(0)
const legacyBlockHeight = ref(520)

useAutoScroll(legacyScrollRef, legacySignal)

const noMountScrollRef = ref<HTMLElement | null>(null)
const noMountContentRef = ref<HTMLElement | null>(null)
const visible = ref(!props.initiallyHidden)

useAutoScroll({
  scrollRef: noMountScrollRef,
  contentRef: noMountContentRef,
  scrollOnMount: false,
})
onMounted(() => {
  visible.value = true
})

const delayedScrollRef = ref<HTMLElement | null>(null)
const delayedContentRef = ref<HTMLElement | null>(null)
const showDelayedContent = ref(false)

useAutoScroll({
  scrollRef: delayedScrollRef,
  contentRef: delayedContentRef,
  scrollOnMount: false,
})

const growObservedContent = () => {
  blockHeight.value += 320
}

const growLegacyContent = () => {
  legacyBlockHeight.value += 320
  legacySignal.value += 1
}
</script>

<template>
  <section>
    <button type="button" @click="growObservedContent">Grow observed content</button>
    <button type="button" @click="enabled = !enabled">Toggle auto scroll</button>
    <button type="button" @click="pause">Pause auto scroll</button>
    <button type="button" @click="scrollToBottom('smooth')">Smooth scroll to bottom</button>
    <output data-testid="scroll-edges">{{ JSON.stringify(arrivedState) }}</output>
    <div ref="scrollRef" data-testid="observed-scroll" class="scroll-host">
      <div ref="contentRef" :style="{ height: `${blockHeight}px` }" />
    </div>

    <button type="button" @click="growLegacyContent">Grow legacy content</button>
    <div ref="legacyScrollRef" data-testid="legacy-scroll" class="scroll-host">
      <div :style="{ height: `${legacyBlockHeight}px` }" />
    </div>

    <div v-show="visible" ref="noMountScrollRef" data-testid="no-mount-scroll" class="scroll-host">
      <div ref="noMountContentRef" :style="{ height: `${blockHeight}px` }" />
    </div>

    <button type="button" @click="showDelayedContent = true">Mount delayed content</button>
    <div ref="delayedScrollRef" data-testid="delayed-scroll" class="scroll-host">
      <div v-if="showDelayedContent" ref="delayedContentRef" data-testid="delayed-content" style="height: 520px" />
    </div>
  </section>
</template>

<style scoped>
.scroll-host {
  width: 320px;
  height: 220px;
  overflow-y: auto;
}
</style>
