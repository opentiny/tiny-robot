<script setup lang="ts">
import { TrThemeProvider } from '@opentiny/tiny-robot'
import '@opentiny/tiny-robot-styles'
import StorageComp from './parts/StorageComp.vue'

import { ref } from 'vue'
import { storage, temporary } from './storage'

const visible = ref(true)
</script>

<template>
  <label v-if="temporary"><input type="checkbox" v-model="visible" />显示主题卡片</label>
  <section v-if="visible" id="theme-provider-storage" class="theme-provider-demo">
    <tr-theme-provider
      target-element="#theme-provider-storage"
      :storage="storage"
      storage-key="custom-theme-data-storage"
    >
      <StorageComp />
    </tr-theme-provider>
  </section>
</template>

<style>
/* @example-styles */
</style>
