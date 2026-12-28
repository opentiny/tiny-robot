<script setup lang="ts">
import { BubbleList } from '@opentiny/tiny-robot'
import { defineComponent, h, nextTick, onMounted, ref } from 'vue'

const props = defineProps<{ pending?: boolean; restoredDraft?: string }>()
const messages = ref(['North', 'South'].map((id) => ({ id, role: 'user', content: id })))
let restoreNorthDraft: (text: string) => void

const PendingReply = defineComponent({
  async setup() {
    await nextTick()
    // 模拟异步加载后只写入当前插槽的草稿，消息本身仍保留初始内容。
    if (props.restoredDraft) restoreNorthDraft(props.restoredDraft)
    messages.value.reverse()
    await nextTick()
    return () => null
  },
})

const Draft = defineComponent({
  props: { destination: { type: String, required: true } },
  setup(field) {
    const draft = ref(field.destination === 'North' ? 'London' : 'Oslo')
    if (field.destination === 'North') {
      restoreNorthDraft = (text) => {
        draft.value = text
      }
    }
    onMounted(() => {
      if (!props.pending && field.destination === 'South') messages.value.reverse()
    })
    return () =>
      h('input', {
        'aria-label': field.destination,
        value: draft.value,
        onInput: (event: Event) => {
          draft.value = (event.target as HTMLInputElement).value
        },
      })
  },
})
</script>

<template>
  <Suspense>
    <div>
      <BubbleList :messages="messages">
        <template #after="{ messages: group }">
          <Draft :destination="group[0].id!" />
        </template>
      </BubbleList>
      <PendingReply v-if="pending" />
      <button @click="messages.reverse()">Reverse</button>
    </div>
  </Suspense>
</template>
