<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import AttachmentsRawImagesFixture from './AttachmentsRawImages.fixture.vue'

const host = ref<HTMLElement>()
const target = shallowRef<HTMLElement>()
onMounted(() => {
  const root = host.value!.attachShadow({ mode: 'open' })
  for (const style of document.querySelectorAll('style, link[rel="stylesheet"]')) {
    root.appendChild(style.cloneNode(true))
  }
  target.value = document.createElement('div')
  root.appendChild(target.value)
})
</script>

<template>
  <div ref="host" />
  <Teleport v-if="target" :to="target"><AttachmentsRawImagesFixture /></Teleport>
</template>
