<script setup lang="ts">
import { TrThemeProvider } from '@opentiny/tiny-robot'
import '@opentiny/tiny-robot-styles'
import ColorModeComp from './parts/ColorModeComp.vue'
</script>

<template>
  <section id="theme-provider-color-mode" class="theme-provider-demo">
    <tr-theme-provider target-element="#theme-provider-color-mode">
      <ColorModeComp />
    </tr-theme-provider>
  </section>
</template>

<style>
/* @example-styles */
</style>
