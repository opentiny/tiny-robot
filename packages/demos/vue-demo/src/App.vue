<script setup lang="ts">
import { shallowRef, watchEffect } from 'vue'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs'

const colorMode = shallowRef<'light' | 'dark'>('light')

watchEffect(() => {
  document.documentElement.dataset.trColorMode = colorMode.value
})

function toggleTheme() {
  colorMode.value = colorMode.value === 'light' ? 'dark' : 'light'
}
</script>

<template>
  <main class="demo-page" data-framework="vue" :data-tr-color-mode="colorMode">
    <header class="demo-header">
      <h1>
        TinyRobot Multi-Framework Demo
        <span class="demo-badge" data-testid="framework-badge">Vue 3</span>
      </h1>
      <button type="button" data-testid="toggle-theme" @click="toggleTheme">Theme: {{ colorMode }}</button>
    </header>

    <section class="demo-card">
      <h2>Shared Styles &amp; Multi-Target SVG Icons</h2>
      <div class="demo-row">
        <IconDeepseek class="demo-icon" data-testid="svg-icon" />
        <span class="demo-output" data-testid="theme-status">{{ colorMode }}</span>
      </div>
    </section>
  </main>
</template>
