<script setup lang="ts">
import { ref } from 'vue'
import BasePopper from '../../../components/src/base-popper'

const show = ref(false)
const appendTo = ref<string | HTMLElement | undefined>()
const updateCount = ref(0)
const popper = ref<InstanceType<typeof BasePopper> | null>(null)

function updatePosition() {
  popper.value?.update()
  updateCount.value += 1
}
</script>

<template>
  <main>
    <div class="scroll-host" data-testid="scroll-host">
      <div class="spacer" aria-hidden="true"></div>
      <BasePopper ref="popper" :show="show" :append-to="appendTo" :prevent-overflow="true" placement="bottom-center">
        <template #trigger>
          <button type="button" @click="show = !show">Open panel</button>
        </template>
        <template #content>
          <div role="dialog" aria-label="Floating panel" data-testid="floating-panel">Panel</div>
        </template>
      </BasePopper>
    </div>
    <button type="button" @click="appendTo = '#missing-panel-host'">Use missing target</button>
    <button type="button" @click="updatePosition">Update position</button>
    <output data-testid="update-count">{{ updateCount }}</output>
  </main>
</template>

<style scoped>
.scroll-host {
  height: 140px;
  overflow: auto;
  padding: 12px;
}

.spacer {
  height: 240px;
}
</style>
