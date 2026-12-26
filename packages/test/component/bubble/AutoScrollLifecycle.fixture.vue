<script setup lang="ts">
import { defineComponent, ref } from 'vue'
import { useAutoScroll } from '@opentiny/tiny-robot'

const attached = ref(true)
const scrollRef = ref<HTMLElement | null>(null)
const contentRef = ref<HTMLElement | null>(null)

// The host keeps the same scroll viewport when it replaces its conversation.
const Following = defineComponent({
  setup() {
    useAutoScroll({ scrollRef, contentRef })
    return () => null
  },
})
</script>

<template>
  <section>
    <div ref="scrollRef" data-testid="viewport" style="height: 160px; overflow: auto">
      <div ref="contentRef" data-testid="transcript" style="height: 100px" />
    </div>
    <Following v-if="attached" />
    <button @click="attached = !attached">{{ attached ? 'Detach' : 'Attach' }}</button>
  </section>
</template>
