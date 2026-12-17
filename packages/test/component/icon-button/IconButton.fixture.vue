<script setup lang="ts">
import { h, ref } from 'vue'
import { TrIconButton } from '@opentiny/tiny-robot'
import { IconEditPen } from '@opentiny/tiny-robot-svgs'

const editClicks = ref(0)
const disabledClicks = ref(0)
const customIcon = h('svg', { role: 'img', 'aria-label': 'Diamond', viewBox: '0 0 24 24' }, [
  h('path', { d: 'M12 2 22 12 12 22 2 12Z' }),
])
</script>

<template>
  <main>
    <button type="button">Before icon buttons</button>
    <TrIconButton
      type="button"
      aria-label="Edit message"
      :icon="IconEditPen"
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

    <TrIconButton type="button" aria-label="Mark message" :icon="customIcon" size="2.5rem" svg-size="1.25rem" rounded />
    <output data-testid="edit-clicks">{{ editClicks }}</output>
    <output data-testid="disabled-clicks">{{ disabledClicks }}</output>
  </main>
</template>
