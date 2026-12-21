<script setup lang="ts">
import { ref } from 'vue'
import { TrDropdownMenu, type DropdownMenuItem } from '@opentiny/tiny-robot'

const show = ref(false)
const selected = ref('')
const items: DropdownMenuItem[] = [
  { id: 'reasoning', text: 'Reasoning model' },
  { id: 'fast', text: 'Fast model' },
]
</script>

<template>
  <section class="demo-card" data-testid="dropdown-menu-scenario">
    <h2>DropdownMenu</h2>
    <TrDropdownMenu v-model:show="show" :items="items" @item-click="selected = $event.id">
      <template #trigger>
        <button type="button" data-testid="dropdown-trigger">Choose model</button>
      </template>
    </TrDropdownMenu>
    <button type="button" data-testid="dropdown-outside">Outside control</button>
    <output data-testid="selected-item">{{ selected }}</output>
  </section>
</template>
