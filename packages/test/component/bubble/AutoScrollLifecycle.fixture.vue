<script setup lang="ts">
import { defineComponent, effectScope, onMounted, ref } from 'vue'
import { useAutoScroll } from '@opentiny/tiny-robot'

const props = defineProps<{ manualOnMount?: boolean }>()
const attached = ref(true)
let stopFollowing: () => void
const scrollRef = ref<HTMLElement | null>(null)
const contentRef = ref<HTMLElement | null>(null)

// The host keeps the same scroll viewport when it replaces its conversation.
const Following = defineComponent({
  setup() {
    const scope = effectScope()
    stopFollowing = () => scope.stop()
    scope.run(() => {
      // The host can register a mount hook before setting up the composable.
      if (props.manualOnMount) onMounted(() => scrollToBottom())
      const { scrollToBottom } = useAutoScroll({ scrollRef, contentRef, enabled: !props.manualOnMount })
    })
    return () => null
  },
})
</script>

<template>
  <section>
    <div ref="scrollRef" data-testid="viewport" style="height: 160px; overflow: auto">
      <div ref="contentRef" data-testid="transcript" style="min-height: 100px">
        <div v-if="manualOnMount" style="height: 600px" />
      </div>
    </div>
    <Following v-if="attached" />
    <button @click="attached = !attached">{{ attached ? 'Detach' : 'Attach' }}</button>
    <button @click="stopFollowing()">Stop scope</button>
  </section>
</template>
