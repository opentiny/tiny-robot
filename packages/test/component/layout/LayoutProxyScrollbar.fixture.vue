<script setup lang="ts">
import { computed, ref } from 'vue'
import { LayoutProxyScrollbar } from '@opentiny/tiny-robot'

const targetA = ref<HTMLElement | null>(null)
const targetB = ref<HTMLElement | null>(null)
const active = ref<'A' | 'B'>('A')
const mounted = ref(true)
const target = computed(() => (active.value === 'A' ? targetA.value : targetB.value))
</script>

<template>
  <section aria-label="Proxy scrollbar contract">
    <button type="button" data-testid="scrollbar-switch" @click="active = 'B'">Use scroll area B</button>
    <button type="button" data-testid="scrollbar-unmount" @click="mounted = !mounted">Toggle scrollbar mount</button>
    <output data-testid="scrollbar-active">{{ active }}</output>
    <div style="display: flex; gap: 24px">
      <div
        style="
          position: relative;
          width: 240px;
          height: 240px;
          --scrollbar-block-inset: 0px;
          --scrollbar-inline-end: 4px;
          --scrollbar-thumb-inset: 0px;
          --tr-layout-main-scrollbar-width: 8px;
          --tr-layout-main-scrollbar-thumb-bg: #888;
        "
      >
        <div
          ref="targetA"
          data-testid="scroll-area-a"
          tabindex="0"
          aria-label="Scroll area A"
          style="height: 100%; overflow: auto"
        >
          <div v-for="index in 40" :key="index" style="height: 32px">Area A row {{ index }}</div>
        </div>
        <LayoutProxyScrollbar v-if="mounted" :scroll-target="target" />
      </div>
      <div
        ref="targetB"
        data-testid="scroll-area-b"
        tabindex="0"
        aria-label="Scroll area B"
        style="width: 240px; height: 240px; overflow: auto"
      >
        <div v-for="index in 60" :key="index" style="height: 32px">Area B row {{ index }}</div>
      </div>
    </div>
    <p data-testid="scrollbar-selectable">Selectable content after scrollbar cleanup</p>
  </section>
</template>
