<script setup lang="ts">
import { TrIconButton } from '@opentiny/tiny-robot'
import { IconEditPen } from '@opentiny/tiny-robot-svgs'
import { h, ref } from 'vue'

const editClicks = ref(0)
const disabledClicks = ref(0)
const editIcon = h(IconEditPen, { 'data-testid': 'icon-button-edit-icon' })
const customIcon = h(
  'svg',
  {
    role: 'img',
    style: { width: '12px', height: '14px', fontSize: '10px' },
    'aria-label': 'Diamond',
    viewBox: '0 0 24 24',
  },
  [h('path', { d: 'M12 2 22 12 12 22 2 12Z' })],
)
</script>

<template>
  <section class="demo-card">
    <h2>Icon buttons</h2>
    <div class="demo-row">
      <button type="button">Before icon buttons</button>
      <TrIconButton
        type="button"
        aria-label="Edit message"
        :icon="editIcon"
        :size="36"
        :svg-size="18"
        @click="editClicks++"
      />
      <TrIconButton
        type="button"
        aria-label="Edit locked message"
        :icon="IconEditPen"
        disabled
        @click="disabledClicks++"
      />
      <button type="button">After icon buttons</button>
      <TrIconButton
        type="button"
        aria-label="Mark message"
        :icon="customIcon"
        size="2.5rem"
        svg-size="1.25rem"
        rounded
      />
    </div>
    <div class="demo-row">
      <span
        >Edit activations <output data-testid="icon-button-edit-clicks">{{ editClicks }}</output></span
      >
      <span
        >Locked edit activations <output data-testid="icon-button-disabled-clicks">{{ disabledClicks }}</output></span
      >
    </div>
  </section>
</template>
