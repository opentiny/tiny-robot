<script setup lang="ts">
import { ref } from 'vue'
import { TrAnchor } from '@opentiny/tiny-robot'
import '@opentiny/tiny-robot-styles'
import { items } from './chapters'

const container = ref<HTMLElement | null>(null)
const selected = ref('')
</script>

<template>
  <output>最近选择：{{ selected || '暂无' }}</output>
  <div class="chapter-frame">
    <div ref="container" class="chapters">
      <section v-for="item in items" :key="item.id" :data-anchor-id="item.id">
        <strong>{{ item.label }}</strong>
        <p>{{ item.text }}</p>
      </section>
    </div>
    <tr-anchor
      :items="items"
      :scroll-container="container"
      :active-offset="0"
      expand-trigger="manual"
      expanded
      @select="selected = $event.label"
    />
  </div>
</template>

<style scoped>
/* @example-styles */
</style>
