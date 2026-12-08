<script setup lang="ts">
import { shallowRef, watchEffect } from 'vue'
import { VUE_SCENARIOS } from './scenarios'

const params = new URLSearchParams(window.location.search)
const initialTheme = params.get('theme') === 'dark' ? 'dark' : 'light'
const activeScenario = params.get('component')?.trim() || 'infrastructure'
const activeScenarioComponent = VUE_SCENARIOS[activeScenario] ?? null

const colorMode = shallowRef<'light' | 'dark'>(initialTheme)

watchEffect(() => {
  document.documentElement.dataset.trColorMode = colorMode.value
})

function toggleTheme() {
  colorMode.value = colorMode.value === 'light' ? 'dark' : 'light'
}
</script>

<template>
  <main class="demo-page" data-framework="vue" :data-scenario="activeScenario" :data-tr-color-mode="colorMode">
    <header class="demo-header">
      <h1>
        TinyRobot Multi-Framework Demo
        <span class="demo-badge" data-testid="framework-badge">Vue 3</span>
      </h1>
      <div class="demo-row">
        <span class="demo-output" data-testid="theme-status">{{ colorMode }}</span>
        <button type="button" data-testid="toggle-theme" @click="toggleTheme">Theme: {{ colorMode }}</button>
      </div>
    </header>

    <component :is="activeScenarioComponent" v-if="activeScenarioComponent" />

    <section v-else class="demo-card" data-testid="unknown-scenario">
      <h2>Unknown Scenario</h2>
      <p>No Vue harness registered for component "{{ activeScenario }}".</p>
    </section>
  </main>
</template>
