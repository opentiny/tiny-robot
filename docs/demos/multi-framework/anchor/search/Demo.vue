<script setup lang="ts">
import { ref } from 'vue'
import { TrAnchor } from '@opentiny/tiny-robot'
import '@opentiny/tiny-robot-styles'
import { items, options } from './chapters'

const container = ref<HTMLElement | null>(null)
const query = ref('')
</script>

<template>
  <button type="button" @click="query = ''">清空搜索</button>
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
      v-model:search-query="query"
      :search-options="options"
      empty-text="未找到章节"
    />
  </div>
</template>

<style scoped>
/* @example-styles */
</style>
