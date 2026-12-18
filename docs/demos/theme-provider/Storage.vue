<script setup lang="ts">
import { TrThemeProvider } from '@opentiny/tiny-robot'
import './theme-demo.css'
import StorageComp from './StorageComp.vue'

const storage = localStorage
</script>

<template>
  <section id="theme-provider-storage" class="theme-provider-demo">
    <tr-theme-provider
      target-element="#theme-provider-storage"
      :storage="storage"
      storage-key="custom-theme-data-storage"
    >
      <StorageComp />
    </tr-theme-provider>
  </section>
</template>
