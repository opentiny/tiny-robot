<script setup lang="ts">
import { History } from '@opentiny/tiny-robot'
import { ref } from 'vue'

const items = [{ id: 'target', title: 'Target' }]
const renames = ref<string[]>([])
</script>

<template>
  <History
    :data="items"
    show-rename-controls
    @item-title-change="(title, item) => renames.push(`${item.id}:${title}`)"
  />
  <output data-testid="renames">{{ JSON.stringify(renames) }}</output>
  <button>Outside</button>
</template>
