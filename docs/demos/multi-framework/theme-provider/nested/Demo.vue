<script setup lang="ts">
import { TrThemeProvider } from '@opentiny/tiny-robot'
import '@opentiny/tiny-robot-styles'
import ThemeComp from './parts/ThemeComp.vue'
</script>

<template>
  <section id="theme-provider-nested-one" class="theme-provider-demo" aria-label="外层主题">
    <tr-theme-provider target-element="#theme-provider-nested-one" theme="custom-theme">
      <ThemeComp />
      <section id="theme-provider-nested-two" class="theme-provider-demo" aria-label="内层主题">
        <tr-theme-provider target-element="#theme-provider-nested-two">
          <ThemeComp />
        </tr-theme-provider>
      </section>
    </tr-theme-provider>
  </section>
</template>

<style>
/* @example-styles */
</style>
