<script setup lang="ts">
import { TrThemeProvider } from '@opentiny/tiny-robot'
import ThemeControl from './ThemeControl.vue'
</script>

<template>
  <section id="theme-example" style="background: var(--tr-dropdown-menu-bg-color); padding: 12px">
    <TrThemeProvider target-element="#theme-example" color-mode="light">
      <ThemeControl />
    </TrThemeProvider>
  </section>
</template>
