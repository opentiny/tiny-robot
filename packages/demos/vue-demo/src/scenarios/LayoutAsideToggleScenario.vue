<script setup lang="ts">
import { ref } from 'vue'
import { Layout, LayoutAsideToggle } from '@opentiny/tiny-robot'

const calls = ref<unknown[]>([])
const submitCount = ref(0)
</script>

<template>
  <form aria-label="Aside toggle contract" style="height: 360px" @submit.prevent="submitCount += 1">
    <button type="button">Before toggles</button>
    <Layout
      mode="normal"
      :left-aside="{ defaultOpen: false }"
      :right-aside="{ defaultOpen: true }"
      @aside-open-change="calls.push($event)"
    >
      <template #header>
        <LayoutAsideToggle side="left" />
        <Layout.AsideToggle side="right" />
        <LayoutAsideToggle side="left" disabled>Disabled navigation toggle</LayoutAsideToggle>
        <button type="button">After toggles</button>
      </template>
      <template #left-aside><div data-testid="toggle-left-content">Navigation content</div></template>
      <template #main>
        <Layout.AsideToggle side="left" tabindex="-1"
          ><template #default="{ isOpen }"
            ><span data-testid="toggle-slot-state">{{ isOpen ? 'open' : 'closed' }}</span></template
          ></Layout.AsideToggle
        >
      </template>
      <template #right-aside><div data-testid="toggle-right-content">Side panel content</div></template>
    </Layout>
    <output data-testid="toggle-calls">{{ JSON.stringify(calls) }}</output>
    <output data-testid="toggle-submit-count">{{ submitCount }}</output>
  </form>
</template>
