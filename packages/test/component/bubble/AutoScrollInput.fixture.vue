<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useAutoScroll } from '@opentiny/tiny-robot'

const {
  historyHeight = 800,
  nestedHeight = 400,
  scrollThrottle = 0,
} = defineProps<{ historyHeight?: number; nestedHeight?: number; scrollThrottle?: number }>()

const scrollRef = ref<HTMLElement | null>(null)
const contentRef = ref<HTMLElement | null>(null)
const otherScrollRef = ref<HTMLElement | null>(null)
const otherContentRef = ref<HTMLElement | null>(null)
const grown = ref(0)
let frame = 0

// 与 Chat 使用相同的阈值
const { scrollToBottom } = useAutoScroll({ scrollRef, contentRef, bottomThreshold: 50, scrollThrottle })
useAutoScroll({ scrollRef: otherScrollRef, contentRef: otherContentRef, bottomThreshold: 50 })

const stream = () => {
  grown.value += 3
  frame = requestAnimationFrame(stream)
}

onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <section>
    <button type="button" @click="stream">Start streaming</button>
    <button type="button" @click="grown += 100">Grow content</button>
    <button type="button" @click="scrollToBottom('smooth')">Smooth scroll to bottom</button>
    <div ref="scrollRef" data-testid="scroller" class="scroller">
      <div ref="contentRef">
        <div :style="{ height: `${historyHeight}px` }" />
        <div data-testid="nested" class="nested"><div :style="{ height: `${nestedHeight}px` }">Nested</div></div>
        <p data-testid="message" class="message">Message</p>
        <div :style="{ height: `${grown}px` }" />
      </div>
    </div>
    <div ref="otherScrollRef" data-testid="other-scroller" class="scroller">
      <div ref="otherContentRef" :style="{ height: `${800 + grown}px` }" />
    </div>
  </section>
</template>

<style scoped>
.scroller {
  width: 320px;
  height: 250px;
  overflow-y: auto;
}
.nested {
  height: 80px;
  overflow-y: auto;
}
.message {
  height: 140px;
  margin: 0;
}
</style>
