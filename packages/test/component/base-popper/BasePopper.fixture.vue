<script setup lang="ts">
import { ref } from 'vue'
import BasePopper from '../../../components/src/base-popper'

const show = ref(false)
const props = defineProps<{ appendTo?: string }>()
const updateCount = ref(0)
const ancestorOffset = ref(0)
const popper = ref<InstanceType<typeof BasePopper> | null>(null)

function updatePosition() {
  popper.value?.update()
  updateCount.value += 1
}
</script>

<template>
  <main>
    <button type="button" @click="updatePosition">Update position</button>
    <button type="button" @click="ancestorOffset = 40">Move ancestor</button>
    <output data-testid="update-count">{{ updateCount }}</output>
    <div class="scroll-host" data-testid="scroll-host" :style="{ transform: `translateY(${ancestorOffset}px)` }">
      <div class="spacer" aria-hidden="true"></div>
      <BasePopper
        ref="popper"
        :show="show"
        :append-to="props.appendTo"
        :prevent-overflow="true"
        placement="bottom-center"
      >
        <template #trigger>
          <button type="button" @click="show = !show">Open panel</button>
        </template>
        <template #content>
          <div role="dialog" aria-label="Floating panel" data-testid="floating-panel">Panel</div>
        </template>
      </BasePopper>
    </div>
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
