<script setup lang="ts">
import { ref } from 'vue'
import { TrDropdownMenu, type DropdownMenuItem } from '@opentiny/tiny-robot'

const show = ref(false)
const mounted = ref(true)
const selected = ref('')
const appendTo = new URLSearchParams(window.location.search).has('missing-target') ? '#missing-panel-host' : undefined
const items: DropdownMenuItem[] = [
  { id: 'first', text: 'First item' },
  { id: 'second', text: 'Second item' },
]
</script>

<template>
  <section class="demo-card" data-testid="base-popper-scenario">
    <h2>BasePopper through DropdownMenu</h2>
    <div class="demo-floating-surface" data-testid="floating-scroll-host">
      <div class="demo-floating-spacer" aria-hidden="true"></div>
      <TrDropdownMenu
        v-if="mounted"
        v-model:show="show"
        :append-to="appendTo"
        :items="items"
        @item-click="selected = $event.id"
      >
        <template #trigger>
          <button type="button" data-testid="base-popper-trigger">Open floating menu</button>
        </template>
      </TrDropdownMenu>
    </div>
    <button type="button" data-testid="base-popper-unmount" @click="mounted = false">Unmount menu</button>
    <button v-if="!mounted" type="button" data-testid="base-popper-remount" @click="mounted = true">
      Remount menu
    </button>
    <output data-testid="selected-item">{{ selected }}</output>
  </section>
</template>

<style scoped>
.demo-floating-surface {
  height: 140px;
  overflow: auto;
}

.demo-floating-spacer {
  height: 220px;
}
</style>
