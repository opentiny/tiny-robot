<script setup lang="ts">
import { TrThemeProvider } from '@opentiny/tiny-robot'
import '@opentiny/tiny-robot-styles'
import ThemeComp from './parts/ThemeComp.vue'
</script>

<template>
  <section id="theme-provider-theme" class="theme-provider-demo">
    <tr-theme-provider target-element="#theme-provider-theme" theme="custom-theme">
      <ThemeComp />
    </tr-theme-provider>
  </section>
</template>

<style>
/* @example-styles */
</style>
