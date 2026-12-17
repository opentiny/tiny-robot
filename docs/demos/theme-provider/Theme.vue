<script setup lang="ts">
import { TrThemeProvider } from '@opentiny/tiny-robot'
import './theme-demo.css'
import ThemeComp from './ThemeComp.vue'
</script>

<template>
  <section id="theme-provider-theme" class="theme-provider-demo">
    <tr-theme-provider target-element="#theme-provider-theme" theme="custom-theme">
      <ThemeComp />
    </tr-theme-provider>
  </section>
</template>
