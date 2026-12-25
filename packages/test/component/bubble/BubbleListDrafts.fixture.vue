<script setup lang="ts">
import { BubbleList } from '@opentiny/tiny-robot'
import { defineComponent, h, onMounted, ref } from 'vue'

const messages = ref(['North', 'South'].map((id) => ({ id, role: 'user', content: id })))

const Draft = defineComponent({
  props: { destination: { type: String, required: true } },
  setup(props) {
    const draft = ref(props.destination === 'North' ? 'London' : 'Oslo')
    onMounted(() => {
      if (props.destination === 'South') messages.value.reverse()
    })
    return () => h('input', { 'aria-label': props.destination, value: draft.value })
  },
})
</script>

<template>
  <BubbleList :messages="messages">
    <template #after="{ messages: group }">
      <Draft :destination="group[0].id!" />
    </template>
  </BubbleList>
</template>
